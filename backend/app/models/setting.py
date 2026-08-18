from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime
from app.database import Base


class SystemSetting(Base):
    __tablename__ = "system_settings"

    id = Column(Integer, primary_key=True, default=1)
    # 403 / 400 Bypass Settings
    po_token = Column(String(500), nullable=True, default="")
    visitor_data = Column(String(500), nullable=True, default="")
    player_client = Column(String(200), default="android,ios,web")  # comma-separated
    proxy_url = Column(String(500), nullable=True, default="")
    custom_user_agent = Column(String(500), nullable=True, default="")
    
    # Cookie status
    has_cookies = Column(Boolean, default=False)
    
    # Download Engine Settings
    max_concurrent_downloads = Column(Integer, default=3)
    auto_retry_on_403 = Column(Boolean, default=True)
    
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)
