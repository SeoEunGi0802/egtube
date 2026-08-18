from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class SettingResponse(BaseModel):
    po_token: Optional[str] = ""
    visitor_data: Optional[str] = ""
    player_client: str = "android,ios,web"
    proxy_url: Optional[str] = ""
    custom_user_agent: Optional[str] = ""
    has_cookies: bool = False
    max_concurrent_downloads: int = 3
    auto_retry_on_403: bool = True
    ytdlp_version: Optional[str] = None
    storage_used_bytes: Optional[int] = 0
    storage_free_bytes: Optional[int] = 0
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class SettingUpdate(BaseModel):
    po_token: Optional[str] = None
    visitor_data: Optional[str] = None
    player_client: Optional[str] = None
    proxy_url: Optional[str] = None
    custom_user_agent: Optional[str] = None
    max_concurrent_downloads: Optional[int] = None
    auto_retry_on_403: Optional[bool] = None
