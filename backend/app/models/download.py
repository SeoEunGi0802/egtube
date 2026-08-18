import enum
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, Text, Enum, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base


class DownloadStatus(str, enum.Enum):
    QUEUED = "QUEUED"
    DOWNLOADING = "DOWNLOADING"
    PROCESSING = "PROCESSING"
    FINISHED = "FINISHED"
    ERROR = "ERROR"
    CANCELLED = "CANCELLED"


class DownloadTask(Base):
    __tablename__ = "download_tasks"

    id = Column(String(36), primary_key=True, index=True)  # UUID
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    url = Column(String(1000), nullable=False)
    title = Column(String(500), default="Retrieving info...")
    thumbnail = Column(String(1000), nullable=True)
    uploader = Column(String(200), nullable=True)
    duration = Column(Integer, nullable=True)  # in seconds

    format_type = Column(String(50), default="best")  # best, audio_mp3, 1080p, 720p, etc.
    custom_options = Column(Text, nullable=True)  # JSON string of extra options

    status = Column(Enum(DownloadStatus), default=DownloadStatus.QUEUED, nullable=False)
    progress = Column(Float, default=0.0)
    speed = Column(String(50), default="0 KB/s")
    eta = Column(String(50), default="--:--")
    file_size = Column(String(50), default="0 MB")

    filename = Column(String(500), nullable=True)
    file_path = Column(String(1000), nullable=True)
    error_msg = Column(Text, nullable=True)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    user = relationship("User", backref="downloads")
