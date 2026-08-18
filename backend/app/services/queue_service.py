import asyncio
import json
import logging
from typing import Dict, Set, Optional, Any
from datetime import datetime, timezone
from fastapi import WebSocket
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import AsyncSessionLocal
from app.models.download import DownloadTask, DownloadStatus
from app.models.setting import SystemSetting
from app.services.ytdlp_service import execute_ytdlp_download, extract_media_info

logger = logging.getLogger("egtube.queue")


class ConnectionManager:
    """Manages active WebSocket connections for realtime download updates."""
    def __init__(self):
        self.active_connections: Set[WebSocket] = set()

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.add(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.discard(websocket)

    async def broadcast(self, message: Dict[str, Any]):
        if not self.active_connections:
            return
        dead_connections = set()
        for conn in self.active_connections:
            try:
                await conn.send_json(message)
            except Exception:
                dead_connections.add(conn)
        for dead in dead_connections:
            self.active_connections.discard(dead)


ws_manager = ConnectionManager()


class DownloadQueueManager:
    """Manages background download worker pool and queue."""
    def __init__(self):
        self.queue: asyncio.Queue[str] = asyncio.Queue()
        self.running_tasks: Dict[str, asyncio.Task] = {}
        self.cancelled_tasks: Set[str] = set()
        self.worker_loop_task: Optional[asyncio.Task] = None
        self.semaphore: asyncio.Semaphore = asyncio.Semaphore(3)

    def start_worker(self):
        if self.worker_loop_task is None or self.worker_loop_task.done():
            self.worker_loop_task = asyncio.create_task(self._queue_worker_loop())

    async def add_to_queue(self, task_id: str):
        await self.queue.put(task_id)
        await self.notify_task_update(task_id, {"status": DownloadStatus.QUEUED.value})

    def cancel_task(self, task_id: str):
        self.cancelled_tasks.add(task_id)
        if task_id in self.running_tasks:
            self.running_tasks[task_id].cancel()

    async def _queue_worker_loop(self):
        logger.info("Download queue worker loop started.")
        while True:
            try:
                task_id = await self.queue.get()
                if task_id in self.cancelled_tasks:
                    self.cancelled_tasks.discard(task_id)
                    self.queue.task_done()
                    continue

                # Fetch settings for concurrency
                async with AsyncSessionLocal() as session:
                    setting_res = await session.execute(select(SystemSetting).where(SystemSetting.id == 1))
                    setting = setting_res.scalar_one_or_none()
                    limit = setting.max_concurrent_downloads if setting else 3
                    if self.semaphore._value != limit:
                        self.semaphore = asyncio.Semaphore(limit)

                # Spawn download task under semaphore
                task = asyncio.create_task(self._process_download_task(task_id))
                self.running_tasks[task_id] = task
                self.queue.task_done()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Error in queue worker loop: {e}")
                await asyncio.sleep(1)

    async def _process_download_task(self, task_id: str):
        main_loop = asyncio.get_running_loop()
        async with self.semaphore:
            if task_id in self.cancelled_tasks:
                self.cancelled_tasks.discard(task_id)
                await self._update_task_status(task_id, DownloadStatus.CANCELLED)
                return

            try:
                async with AsyncSessionLocal() as session:
                    # Get Task
                    stmt = select(DownloadTask).where(DownloadTask.id == task_id)
                    result = await session.execute(stmt)
                    task_item = result.scalar_one_or_none()
                    if not task_item:
                        return

                    # Get Settings
                    setting_res = await session.execute(select(SystemSetting).where(SystemSetting.id == 1))
                    system_setting = setting_res.scalar_one_or_none()

                    url = task_item.url
                    format_type = task_item.format_type
                    user_id = task_item.user_id

                # User-specific output directory
                user_output_dir = settings.DOWNLOADS_DIR / f"user_{user_id}" if user_id else settings.DOWNLOADS_DIR
                user_output_dir.mkdir(parents=True, exist_ok=True)

                # Update to DOWNLOADING
                await self._update_task_status(task_id, DownloadStatus.DOWNLOADING)

                # Progress Hook Callback
                last_reported_progress = -1
                is_download_done = False

                def progress_hook(d: Dict[str, Any]):
                    nonlocal last_reported_progress, is_download_done
                    if task_id in self.cancelled_tasks or is_download_done:
                        return

                    status = d.get("status")
                    if status == "downloading":
                        downloaded = d.get("downloaded_bytes", 0)
                        total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
                        percent = (downloaded / total * 100.0) if total > 0 else 0.0
                        speed = d.get("_speed_str", "0 KB/s")
                        eta = d.get("_eta_str", "--:--")
                        size = d.get("_total_bytes_str") or d.get("_total_bytes_estimate_str") or "0 MB"

                        if abs(percent - last_reported_progress) >= 1.0 or percent >= 99.9:
                            last_reported_progress = percent
                            asyncio.run_coroutine_threadsafe(
                                self._update_task_progress(
                                    task_id=task_id,
                                    progress=round(percent, 1),
                                    speed=str(speed),
                                    eta=str(eta),
                                    file_size=str(size),
                                    status=DownloadStatus.DOWNLOADING
                                ),
                                main_loop
                            )
                    elif status == "finished" and not is_download_done:
                        asyncio.run_coroutine_threadsafe(
                            self._update_task_status(task_id, DownloadStatus.PROCESSING),
                            main_loop
                        )

                # Execute Download with 403 Fallback & User Output Dir
                result_data = await execute_ytdlp_download(
                    url=url,
                    format_type=format_type,
                    system_setting=system_setting,
                    progress_callback=progress_hook,
                    output_dir=user_output_dir
                )
                is_download_done = True

                info = result_data.get("info", {})
                title = info.get("title") or "Unknown Title"
                thumbnail = info.get("thumbnail")
                uploader = info.get("uploader") or info.get("channel")
                duration = info.get("duration")
                file_path = result_data.get("file_path")
                filename = result_data.get("filename")

                # Mark as FINISHED
                async with AsyncSessionLocal() as session:
                    await session.execute(
                        update(DownloadTask)
                        .where(DownloadTask.id == task_id)
                        .values(
                            status=DownloadStatus.FINISHED,
                            progress=100.0,
                            title=title,
                            thumbnail=thumbnail,
                            uploader=uploader,
                            duration=duration,
                            file_path=file_path,
                            filename=filename,
                            speed="0 KB/s",
                            eta="Done",
                            updated_at=datetime.now(timezone.utc)
                        )
                    )
                    await session.commit()

                await self.notify_task_update(task_id, {
                    "status": DownloadStatus.FINISHED.value,
                    "progress": 100.0,
                    "title": title,
                    "filename": filename,
                    "eta": "Done"
                })

            except asyncio.CancelledError:
                await self._update_task_status(task_id, DownloadStatus.CANCELLED)
            except Exception as e:
                logger.error(f"Download task {task_id} failed: {e}")
                err_msg = str(e)
                async with AsyncSessionLocal() as session:
                    await session.execute(
                        update(DownloadTask)
                        .where(DownloadTask.id == task_id)
                        .values(
                            status=DownloadStatus.ERROR,
                            error_msg=err_msg,
                            updated_at=datetime.now(timezone.utc)
                        )
                    )
                    await session.commit()
                await self.notify_task_update(task_id, {
                    "status": DownloadStatus.ERROR.value,
                    "error_msg": err_msg
                })
            finally:
                self.running_tasks.pop(task_id, None)

    async def _update_task_status(self, task_id: str, status: DownloadStatus):
        async with AsyncSessionLocal() as session:
            # Only update to DOWNLOADING/PROCESSING if not already in a terminal state (FINISHED, ERROR, CANCELLED)
            stmt = update(DownloadTask).where(DownloadTask.id == task_id)
            if status in [DownloadStatus.DOWNLOADING, DownloadStatus.PROCESSING]:
                stmt = stmt.where(DownloadTask.status.in_([DownloadStatus.QUEUED, DownloadStatus.DOWNLOADING, DownloadStatus.PROCESSING]))
            
            result = await session.execute(
                stmt.values(status=status, updated_at=datetime.now(timezone.utc))
            )
            if result.rowcount > 0:
                await session.commit()
                await self.notify_task_update(task_id, {"status": status.value})

    async def _update_task_progress(
        self,
        task_id: str,
        progress: float,
        speed: str,
        eta: str,
        file_size: str,
        status: DownloadStatus
    ):
        async with AsyncSessionLocal() as session:
            result = await session.execute(
                update(DownloadTask)
                .where(DownloadTask.id == task_id)
                .where(DownloadTask.status.in_([DownloadStatus.QUEUED, DownloadStatus.DOWNLOADING, DownloadStatus.PROCESSING]))
                .values(
                    progress=progress,
                    speed=speed,
                    eta=eta,
                    file_size=file_size,
                    status=status,
                    updated_at=datetime.now(timezone.utc)
                )
            )
            if result.rowcount > 0:
                await session.commit()
                await self.notify_task_update(task_id, {
                    "status": status.value,
                    "progress": progress,
                    "speed": speed,
                    "eta": eta,
                    "file_size": file_size
                })

    async def notify_task_update(self, task_id: str, data: Dict[str, Any]):
        payload = {"event": "task_update", "task_id": task_id, "data": data}
        await ws_manager.broadcast(payload)


queue_manager = DownloadQueueManager()
