from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm

from ..auth import (
    authenticate_user,
    create_access_token,
    hash_password,
    get_user_by_email,
    DbSession,
    CurrentUser,
)
from ..models import User, Category, PREDEFINED_CATEGORIES
from ..schemas import UserCreate, UserOut, Token, UserLogin

router = APIRouter(prefix="/api/auth", tags=["auth"])


def seed_categories(db, user_id: int) -> None:
    for cat in PREDEFINED_CATEGORIES:
        db.add(
            Category(
                user_id=user_id,
                name=cat["name"],
                color=cat["color"],
                is_income=cat["is_income"],
                is_predefined=True,
            )
        )
    db.commit()


@router.post("/signup", response_model=Token, status_code=status.HTTP_201_CREATED)
def signup(payload: UserCreate, db: DbSession):
    if get_user_by_email(db, payload.email):
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(
        email=payload.email.lower(),
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    seed_categories(db, user.id)

    token = create_access_token(user.email)
    return Token(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=Token)
def login(payload: UserLogin, db: DbSession):
    user = authenticate_user(db, payload.email.lower(), payload.password)
    if not user:
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    token = create_access_token(user.email)
    return Token(access_token=token, user=UserOut.model_validate(user))


@router.post("/token", response_model=Token)
def login_form(db: DbSession, form_data: OAuth2PasswordRequestForm = Depends()):
    """OAuth2-compatible login for Swagger UI (username = email)."""
    user = authenticate_user(db, form_data.username.lower(), form_data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    token = create_access_token(user.email)
    return Token(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return user
