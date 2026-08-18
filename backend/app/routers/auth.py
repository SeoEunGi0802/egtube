from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User, UserRole, UserStatus
from app.schemas.user import UserCreate, UserLogin, UserResponse, TokenResponse
from app.services.auth_service import (
    get_password_hash,
    verify_password,
    create_access_token,
    get_current_user
)

from app.utils.security import validate_username, validate_password_strength

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(user_in: UserCreate, db: AsyncSession = Depends(get_db)):
    clean_username = validate_username(user_in.username)
    clean_password = validate_password_strength(user_in.password)
    clean_email = user_in.email.strip().lower()

    # Check if username or email already exists
    stmt = select(User).where((User.username == clean_username) | (User.email == clean_email))
    result = await db.execute(stmt)
    existing_user = result.scalar_one_or_none()
    if existing_user:
        if existing_user.username == clean_username:
            raise HTTPException(status_code=400, detail="Username is already registered")
        raise HTTPException(status_code=400, detail="Email is already registered")

    # Check if this is the first registered user
    count_stmt = select(func.count(User.id))
    user_count = (await db.execute(count_stmt)).scalar() or 0

    # First user becomes APPROVED ADMIN, subsequent users are PENDING USERs
    if user_count == 0:
        role = UserRole.ADMIN
        user_status = UserStatus.APPROVED
    else:
        role = UserRole.USER
        user_status = UserStatus.PENDING

    new_user = User(
        username=clean_username,
        email=clean_email,
        hashed_password=get_password_hash(clean_password),
        role=role,
        status=user_status
    )
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)
    return new_user


@router.post("/login", response_model=TokenResponse)
async def login(credentials: UserLogin, db: AsyncSession = Depends(get_db)):
    stmt = select(User).where(User.username == credentials.username.strip())
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user or not verify_password(credentials.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password"
        )

    # Check Status: PENDING or SUSPENDED cannot log in
    if user.status == UserStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is pending approval by the administrator. Please contact your admin.",
            headers={"X-User-Status": "PENDING"}
        )
    elif user.status == UserStatus.SUSPENDED:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been suspended or access revoked by the administrator.",
            headers={"X-User-Status": "SUSPENDED"}
        )

    access_token = create_access_token(data={"sub": user.username, "role": user.role.value})
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.model_validate(user)
    )


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user
