import os
import mimetypes
from pathlib import Path
from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel

from app.config import settings
from app.models.user import User, UserRole
from app.services.auth_service import get_current_user
from app.utils.security import sanitize_filename

router = APIRouter(prefix="/library", tags=["library"], dependencies=[Depends(get_current_user)])


class MediaFileItem(BaseModel):
    filename: str
    size_bytes: int
    size_human: str
    extension: str
    media_type: str  # video, audio, image, other
    modified_at: datetime


def format_bytes(size: int) -> str:
    for unit in ['B', 'KB', 'MB', 'GB', 'TB']:
        if size < 1024.0:
            return f"{size:.2f} {unit}"
        size /= 1024.0
    return f"{size:.2f} PB"


def get_media_category(ext: str) -> str:
    ext = ext.lower().lstrip(".")
    if ext in ["mp4", "mkv", "webm", "avi", "mov", "flv", "ts"]:
        return "video"
    elif ext in ["mp3", "m4a", "flac", "wav", "aac", "ogg", "opus"]:
        return "audio"
    elif ext in ["jpg", "jpeg", "png", "webp"]:
        return "image"
    return "other"


def get_user_file_path(filename: str, current_user: User) -> Path:
    """Safely resolve file path belonging to the current user."""
    clean_name = sanitize_filename(filename)
    user_dir = settings.DOWNLOADS_DIR / f"user_{current_user.id}"
    user_file = user_dir / clean_name

    if user_file.exists() and user_file.is_file():
        return user_file

    # Admin fallback to root downloads directory (for legacy/system files)
    if current_user.role == UserRole.ADMIN:
        root_file = settings.DOWNLOADS_DIR / clean_name
        if root_file.exists() and root_file.is_file():
            return root_file

    raise HTTPException(status_code=404, detail="File not found or access denied")


ALLOWED_MEDIA_EXTENSIONS = {
    ".mp4", ".mkv", ".webm", ".avi", ".mov", ".flv", ".ts",
    ".mp3", ".m4a", ".flac", ".wav", ".aac", ".ogg", ".opus"
}

@router.get("/", response_model=List[MediaFileItem])
async def list_media_files(current_user: User = Depends(get_current_user)):
    """List only the media files (video/audio) belonging to the current logged-in user."""
    items = []
    user_dir = settings.DOWNLOADS_DIR / f"user_{current_user.id}"

    scan_dirs = []
    if user_dir.exists() and user_dir.is_dir():
        scan_dirs.append(user_dir)

    # If Admin, also show root files if any exist
    if current_user.role == UserRole.ADMIN and settings.DOWNLOADS_DIR.exists():
        scan_dirs.append(settings.DOWNLOADS_DIR)

    seen_filenames = set()

    for d in scan_dirs:
        for file_path in d.iterdir():
            if file_path.is_file() and not file_path.name.startswith("."):
                if file_path.name in seen_filenames:
                    continue
                ext = file_path.suffix.lower()
                # Skip non-media files (such as .webp, .jpg, .json, .part, .ytdl)
                if ext not in ALLOWED_MEDIA_EXTENSIONS:
                    continue

                stat = file_path.stat()
                seen_filenames.add(file_path.name)
                items.append(MediaFileItem(
                    filename=file_path.name,
                    size_bytes=stat.st_size,
                    size_human=format_bytes(stat.st_size),
                    extension=ext,
                    media_type=get_media_category(ext),
                    modified_at=datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc)
                ))

    # Sort descending by modified date
    items.sort(key=lambda x: x.modified_at, reverse=True)
    return items


@router.get("/stream/{filename}")
async def stream_media_file(
    filename: str,
    request: Request,
    current_user: User = Depends(get_current_user)
):
    """
    Supports HTTP Range requests for seamless video/audio seeking in browser.
    Restricted to user's own media files.
    """
    file_path = get_user_file_path(filename, current_user)
    file_size = file_path.stat().st_size
    mime_type, _ = mimetypes.guess_type(str(file_path))
    if not mime_type:
        mime_type = "application/octet-stream"

    range_header = request.headers.get("range")
    if not range_header:
        return FileResponse(path=file_path, media_type=mime_type)

    # Parse Range Header: bytes=start-end
    try:
        range_val = range_header.replace("bytes=", "").strip()
        parts = range_val.split("-")
        start = int(parts[0]) if parts[0] else 0
        end = int(parts[1]) if len(parts) > 1 and parts[1] else file_size - 1
        end = min(end, file_size - 1)
        chunk_size = end - start + 1

        def iterfile(start_pos: int, length: int):
            with open(file_path, mode="rb") as f:
                f.seek(start_pos)
                bytes_left = length
                while bytes_left > 0:
                    read_len = min(64 * 1024, bytes_left)
                    data = f.read(read_len)
                    if not data:
                        break
                    bytes_left -= len(data)
                    yield data

        headers = {
            "Content-Range": f"bytes {start}-{end}/{file_size}",
            "Accept-Ranges": "bytes",
            "Content-Length": str(chunk_size),
            "Content-Type": mime_type,
        }
        return StreamingResponse(
            iterfile(start, chunk_size),
            status_code=206,
            headers=headers
        )
    except Exception:
        return FileResponse(path=file_path, media_type=mime_type)


@router.get("/download/{filename}")
async def download_media_file(
    filename: str,
    current_user: User = Depends(get_current_user)
):
    file_path = get_user_file_path(filename, current_user)

    return FileResponse(
        path=file_path,
        filename=filename,
        media_type="application/octet-stream"
    )


@router.delete("/{filename}")
async def delete_media_file(
    filename: str,
    current_user: User = Depends(get_current_user)
):
    file_path = get_user_file_path(filename, current_user)
    file_path.unlink()
    return {"message": f"File {filename} deleted successfully"}
