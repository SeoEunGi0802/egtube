from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from jose import jwt, JWTError

from app.config import settings
from app.services.queue_service import ws_manager

from sqlalchemy import select
from app.database import AsyncSessionLocal
from app.models.user import User, UserStatus

router = APIRouter(tags=["websocket"])


@router.websocket("/ws/downloads")
async def websocket_downloads_endpoint(
    websocket: WebSocket,
    token: str = Query(None)
):
    if not token:
        await websocket.close(code=4001, reason="Authentication token required")
        return

    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        username: str = payload.get("sub")
        if not username:
            await websocket.close(code=4001, reason="Invalid token")
            return
    except JWTError:
        await websocket.close(code=4001, reason="Invalid or expired token")
        return

    # Verify user approval in DB
    async with AsyncSessionLocal() as db:
        stmt = select(User).where(User.username == username)
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()
        if not user or user.status != UserStatus.APPROVED:
            await websocket.close(code=4003, reason="Account not approved or suspended")
            return

    await ws_manager.connect(websocket)
    try:
        while True:
            # Keepalive and receive client pings
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception:
        ws_manager.disconnect(websocket)
