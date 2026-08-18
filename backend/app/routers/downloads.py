import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User, UserRole
from app.models.download import DownloadTask, DownloadStatus
from app.models.setting import SystemSetting
from app.schemas.download import (
    DownloadCreate,
    DownloadResponse,
    VideoInfoResponse,
    VideoFormatInfo
)
from app.services.auth_service import get_current_user
from app.services.queue_service import queue_manager
from app.services.ytdlp_service import extract_media_info
from app.utils.security import validate_media_url

router = APIRouter(prefix="/downloads", tags=["downloads"], dependencies=[Depends(get_current_user)])


@router.post("/", response_model=DownloadResponse, status_code=status.HTTP_201_CREATED)
async def create_download(
    item: DownloadCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    url = validate_media_url(item.url)

    task_id = str(uuid.uuid4())
    new_task = DownloadTask(
        id=task_id,
        user_id=current_user.id,
        url=url,
        title="Queued for download...",
        format_type=item.format_type,
        status=DownloadStatus.QUEUED,
        progress=0.0
    )
    db.add(new_task)
    await db.commit()
    await db.refresh(new_task)

    # Add to async worker queue
    await queue_manager.add_to_queue(task_id)

    return new_task


@router.get("/", response_model=List[DownloadResponse])
async def list_downloads(
    status_filter: Optional[DownloadStatus] = None,
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    stmt = select(DownloadTask).order_by(desc(DownloadTask.created_at)).limit(limit)
    
    # If not admin, only show own downloads
    if current_user.role != UserRole.ADMIN:
        stmt = stmt.where(DownloadTask.user_id == current_user.id)
        
    if status_filter:
        stmt = stmt.where(DownloadTask.status == status_filter)

    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("/info", response_model=VideoInfoResponse)
async def get_url_info(
    item: DownloadCreate,
    db: AsyncSession = Depends(get_db)
):
    url = validate_media_url(item.url)
    stmt = select(SystemSetting).where(SystemSetting.id == 1)
    result = await db.execute(stmt)
    system_setting = result.scalar_one_or_none()

    try:
        info = await extract_media_info(url, system_setting)
        
        # Parse formats
        formats_list = []
        for f in info.get("formats", []):
            if f.get("vcodec") != "none" or f.get("acodec") != "none":
                formats_list.append(VideoFormatInfo(
                    format_id=str(f.get("format_id")),
                    ext=str(f.get("ext", "mp4")),
                    resolution=f.get("resolution") or (f"{f.get('height')}p" if f.get('height') else None),
                    filesize_approx=f.get("filesize") or f.get("filesize_approx"),
                    note=f.get("format_note"),
                    vcodec=f.get("vcodec"),
                    acodec=f.get("acodec")
                ))

        return VideoInfoResponse(
            id=str(info.get("id", "")),
            title=info.get("title", "Unknown Title"),
            thumbnail=info.get("thumbnail"),
            uploader=info.get("uploader") or info.get("channel"),
            duration=info.get("duration"),
            description=info.get("description"),
            formats=formats_list[:20]  # top 20 relevant formats
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to fetch video info: {str(e)}")


@router.post("/{task_id}/retry", response_model=DownloadResponse)
async def retry_download(
    task_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    stmt = select(DownloadTask).where(DownloadTask.id == task_id)
    if current_user.role != UserRole.ADMIN:
        stmt = stmt.where(DownloadTask.user_id == current_user.id)
    result = await db.execute(stmt)
    task = result.scalar_one_or_none()

    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    task.status = DownloadStatus.QUEUED
    task.progress = 0.0
    task.error_msg = None
    task.speed = "0 KB/s"
    task.eta = "--:--"
    await db.commit()
    await db.refresh(task)

    await queue_manager.add_to_queue(task_id)
    return task


@router.post("/{task_id}/cancel")
async def cancel_download(
    task_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    stmt = select(DownloadTask).where(DownloadTask.id == task_id)
    if current_user.role != UserRole.ADMIN:
        stmt = stmt.where(DownloadTask.user_id == current_user.id)
    result = await db.execute(stmt)
    task = result.scalar_one_or_none()

    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    queue_manager.cancel_task(task_id)
    task.status = DownloadStatus.CANCELLED
    await db.commit()
    return {"message": "Download task cancelled"}


@router.delete("/{task_id}")
async def delete_download(
    task_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    stmt = select(DownloadTask).where(DownloadTask.id == task_id)
    if current_user.role != UserRole.ADMIN:
        stmt = stmt.where(DownloadTask.user_id == current_user.id)
    result = await db.execute(stmt)
    task = result.scalar_one_or_none()

    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    if task.status in [DownloadStatus.DOWNLOADING, DownloadStatus.QUEUED]:
        queue_manager.cancel_task(task_id)

    await db.delete(task)
    await db.commit()
    return {"message": "Download task record deleted"}
