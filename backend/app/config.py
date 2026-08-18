import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "egtube"
    VERSION: str = "1.0.0"
    API_PREFIX: str = "/api"

    # Persistent Storage Paths
    # Default to ./data and ./downloads relative to root, or Docker /app/data and /app/downloads
    BASE_DIR: Path = Path(__file__).resolve().parent.parent.parent
    DATA_DIR: Path = Path(os.getenv("DATA_DIR", str(BASE_DIR / "data")))
    DOWNLOADS_DIR: Path = Path(os.getenv("DOWNLOADS_DIR", str(BASE_DIR / "downloads")))

    # JWT Authentication
    JWT_SECRET: str = os.getenv("JWT_SECRET", "egtube-super-secret-jwt-key-change-in-production-2026")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # Initial Admin Setup
    DEFAULT_ADMIN_USERNAME: str = os.getenv("ADMIN_USERNAME", "admin")
    DEFAULT_ADMIN_PASSWORD: str = os.getenv("ADMIN_PASSWORD", "admin")
    DEFAULT_ADMIN_EMAIL: str = os.getenv("ADMIN_EMAIL", "admin@egtube.com")

    # yt-dlp & Queue Defaults
    MAX_CONCURRENT_DOWNLOADS: int = 3
    DEFAULT_PLAYER_CLIENT: str = "android,ios,web"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    @property
    def DATABASE_URL(self) -> str:
        db_file = self.DATA_DIR / "egtube.db"
        return f"sqlite+aiosqlite:///{db_file}"

    @property
    def COOKIES_FILE(self) -> Path:
        return self.DATA_DIR / "cookies.txt"


settings = Settings()

# Ensure directories exist
settings.DATA_DIR.mkdir(parents=True, exist_ok=True)
settings.DOWNLOADS_DIR.mkdir(parents=True, exist_ok=True)
