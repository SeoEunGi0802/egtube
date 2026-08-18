import os
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy import select

from app.config import settings
from app.database import engine, Base, AsyncSessionLocal
from app.models.user import User, UserRole, UserStatus
from app.models.setting import SystemSetting
from app.services.auth_service import get_password_hash
from app.services.queue_service import queue_manager

from app.routers import auth, admin, downloads, library, ws


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure ffmpeg & ffprobe are available in PATH
    try:
        import static_ffmpeg
        static_ffmpeg.add_paths()
    except Exception:
        pass

    # Startup: Create tables in SQLite
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # Initialize default admin if no users exist
    async with AsyncSessionLocal() as session:
        result = await session.execute(select(User).limit(1))
        first_user = result.scalar_one_or_none()
        if not first_user:
            admin_user = User(
                username=settings.DEFAULT_ADMIN_USERNAME,
                email=settings.DEFAULT_ADMIN_EMAIL,
                hashed_password=get_password_hash(settings.DEFAULT_ADMIN_PASSWORD),
                role=UserRole.ADMIN,
                status=UserStatus.APPROVED
            )
            session.add(admin_user)

        # Initialize default system setting
        setting_res = await session.execute(select(SystemSetting).where(SystemSetting.id == 1))
        setting = setting_res.scalar_one_or_none()
        if not setting:
            setting = SystemSetting(
                id=1,
                po_token="",
                visitor_data="",
                player_client=settings.DEFAULT_PLAYER_CLIENT,
                proxy_url="",
                max_concurrent_downloads=settings.MAX_CONCURRENT_DOWNLOADS
            )
            session.add(setting)

        await session.commit()

    # Start queue background worker loop
    queue_manager.start_worker()

    yield

    # Shutdown
    await engine.dispose()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    lifespan=lifespan
)

# Security Response Headers Middleware
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Include API Routers
app.include_router(auth.router, prefix=settings.API_PREFIX)
app.include_router(admin.router, prefix=settings.API_PREFIX)
app.include_router(downloads.router, prefix=settings.API_PREFIX)
app.include_router(library.router, prefix=settings.API_PREFIX)
app.include_router(ws.router, prefix=settings.API_PREFIX)


# Static Frontend Files (SPA Fallback)
static_dir = Path(__file__).resolve().parent.parent / "static"
if not static_dir.exists():
    static_dir.mkdir(parents=True, exist_ok=True)

# Mount static files if index.html exists
if (static_dir / "index.html").exists():
    app.mount("/assets", StaticFiles(directory=str(static_dir / "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        file_target = static_dir / full_path
        if file_target.exists() and file_target.is_file():
            return FileResponse(file_target)
        return FileResponse(static_dir / "index.html")
else:
    @app.get("/")
    async def root():
        return {
            "name": settings.PROJECT_NAME,
            "version": settings.VERSION,
            "status": "online",
            "docs": "/docs"
        }
