import os
import shutil
from typing import List, Optional
import aiofiles
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from sqlalchemy import select, update, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models.user import User, UserRole, UserStatus
from app.models.setting import SystemSetting
from app.schemas.user import UserResponse, UserStatusUpdate, UserRoleUpdate
from app.schemas.setting import SettingResponse, SettingUpdate
from app.services.auth_service import get_current_admin_user
from app.services.updater_service import get_current_ytdlp_version, check_latest_ytdlp_version, upgrade_ytdlp

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(get_current_admin_user)])


# ---------------- USER MANAGEMENT ----------------

@router.get("/users", response_model=List[UserResponse])
async def list_users(
    status_filter: Optional[UserStatus] = None,
    db: AsyncSession = Depends(get_db)
):
    stmt = select(User).order_by(User.created_at.desc())
    if status_filter:
        stmt = stmt.where(User.status == status_filter)
    result = await db.execute(stmt)
    return result.scalars().all()


@router.patch("/users/{user_id}/status", response_model=UserResponse)
async def update_user_status(
    user_id: int,
    status_in: UserStatusUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin_user)
):
    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.id == admin.id and status_in.status != UserStatus.APPROVED:
        raise HTTPException(status_code=400, detail="Cannot revoke your own access")

    user.status = status_in.status
    await db.commit()
    await db.refresh(user)
    return user


@router.patch("/users/{user_id}/role", response_model=UserResponse)
async def update_user_role(
    user_id: int,
    role_in: UserRoleUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin_user)
):
    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.id == admin.id and role_in.role != UserRole.ADMIN:
        raise HTTPException(status_code=400, detail="Cannot demote yourself from admin")

    user.role = role_in.role
    await db.commit()
    await db.refresh(user)
    return user


@router.delete("/users/{user_id}")
async def delete_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin_user)
):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own admin account")

    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    await db.delete(user)
    await db.commit()
    return {"message": f"User {user.username} deleted successfully"}


# ---------------- SYSTEM SETTINGS & YT-DLP 403 BYPASS ----------------

@router.get("/settings", response_model=SettingResponse)
async def get_settings(db: AsyncSession = Depends(get_db)):
    stmt = select(SystemSetting).where(SystemSetting.id == 1)
    result = await db.execute(stmt)
    sys_setting = result.scalar_one_or_none()

    if not sys_setting:
        sys_setting = SystemSetting(id=1)
        db.add(sys_setting)
        await db.commit()
        await db.refresh(sys_setting)

    # Check cookies file existence
    sys_setting.has_cookies = settings.COOKIES_FILE.exists() and settings.COOKIES_FILE.stat().st_size > 0

    # Calculate storage stats
    try:
        total, used, free = shutil.disk_usage(str(settings.DOWNLOADS_DIR))
    except Exception:
        used, free = 0, 0

    res = SettingResponse(
        po_token=sys_setting.po_token or "",
        visitor_data=sys_setting.visitor_data or "",
        player_client=sys_setting.player_client or settings.DEFAULT_PLAYER_CLIENT,
        proxy_url=sys_setting.proxy_url or "",
        custom_user_agent=sys_setting.custom_user_agent or "",
        has_cookies=sys_setting.has_cookies,
        max_concurrent_downloads=sys_setting.max_concurrent_downloads,
        auto_retry_on_403=sys_setting.auto_retry_on_403,
        ytdlp_version=get_current_ytdlp_version(),
        storage_used_bytes=used,
        storage_free_bytes=free,
        updated_at=sys_setting.updated_at
    )
    return res


@router.put("/settings", response_model=SettingResponse)
async def update_settings(setting_in: SettingUpdate, db: AsyncSession = Depends(get_db)):
    stmt = select(SystemSetting).where(SystemSetting.id == 1)
    result = await db.execute(stmt)
    sys_setting = result.scalar_one_or_none()

    if not sys_setting:
        sys_setting = SystemSetting(id=1)
        db.add(sys_setting)

    if setting_in.po_token is not None:
        sys_setting.po_token = setting_in.po_token
    if setting_in.visitor_data is not None:
        sys_setting.visitor_data = setting_in.visitor_data
    if setting_in.player_client is not None:
        sys_setting.player_client = setting_in.player_client
    if setting_in.proxy_url is not None:
        sys_setting.proxy_url = setting_in.proxy_url
    if setting_in.custom_user_agent is not None:
        sys_setting.custom_user_agent = setting_in.custom_user_agent
    if setting_in.max_concurrent_downloads is not None:
        sys_setting.max_concurrent_downloads = max(1, min(10, setting_in.max_concurrent_downloads))
    if setting_in.auto_retry_on_403 is not None:
        sys_setting.auto_retry_on_403 = setting_in.auto_retry_on_403

    await db.commit()
    await db.refresh(sys_setting)

    return await get_settings(db)


@router.post("/settings/cookies")
async def upload_cookies(file: UploadFile = File(...), db: AsyncSession = Depends(get_db)):
    MAX_COOKIE_SIZE = 5 * 1024 * 1024  # 5 MB
    content = await file.read(MAX_COOKIE_SIZE + 1)
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    if len(content) > MAX_COOKIE_SIZE:
        raise HTTPException(status_code=400, detail="Cookie file size exceeds maximum limit of 5MB")

    try:
        content.decode("utf-8", errors="strict")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="Invalid cookie file. Must be a valid plain text Netscape cookies.txt file.")

    async with aiofiles.open(settings.COOKIES_FILE, "wb") as f:
        await f.write(content)

    stmt = update(SystemSetting).where(SystemSetting.id == 1).values(has_cookies=True)
    await db.execute(stmt)
    await db.commit()

    return {"message": "cookies.txt uploaded successfully", "size_bytes": len(content)}


@router.delete("/settings/cookies")
async def delete_cookies(db: AsyncSession = Depends(get_db)):
    if settings.COOKIES_FILE.exists():
        settings.COOKIES_FILE.unlink()

    stmt = update(SystemSetting).where(SystemSetting.id == 1).values(has_cookies=False)
    await db.execute(stmt)
    await db.commit()

    return {"message": "cookies.txt removed successfully"}


@router.get("/settings/cookies/content")
async def get_cookies_content():
    if not settings.COOKIES_FILE.exists():
        return {"content": "", "exists": False}

    async with aiofiles.open(settings.COOKIES_FILE, "r", encoding="utf-8", errors="ignore") as f:
        content = await f.read()

    return {"content": content, "exists": True}


@router.post("/settings/ytdlp-update")
async def trigger_ytdlp_update():
    result = await upgrade_ytdlp()
    new_version = get_current_ytdlp_version()
    result["new_version"] = new_version
    return result
