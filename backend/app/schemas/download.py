from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, ConfigDict
from app.models.download import DownloadStatus


class DownloadCreate(BaseModel):
    url: str
    format_type: str = "best"  # best, 1080p, 720p, 480p, audio_mp3, audio_m4a, audio_flac
    custom_options: Optional[Dict[str, Any]] = None


class DownloadResponse(BaseModel):
    id: str
    user_id: Optional[int]
    url: str
    title: str
    thumbnail: Optional[str]
    uploader: Optional[str]
    duration: Optional[int]
    format_type: str
    status: DownloadStatus
    progress: float
    speed: str
    eta: str
    file_size: str
    filename: Optional[str]
    file_path: Optional[str]
    error_msg: Optional[str]
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class VideoFormatInfo(BaseModel):
    format_id: str
    ext: str
    resolution: Optional[str] = None
    filesize_approx: Optional[int] = None
    note: Optional[str] = None
    vcodec: Optional[str] = None
    acodec: Optional[str] = None


class VideoInfoResponse(BaseModel):
    id: str
    title: str
    thumbnail: Optional[str] = None
    uploader: Optional[str] = None
    duration: Optional[int] = None
    description: Optional[str] = None
    formats: Optional[List[VideoFormatInfo]] = []
