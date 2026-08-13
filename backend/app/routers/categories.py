from fastapi import APIRouter, HTTPException, status
from sqlalchemy.orm import Session

from ..auth import CurrentUser, DbSession
from ..models import Category, Transaction
from ..schemas import CategoryCreate, CategoryUpdate, CategoryOut

router = APIRouter(prefix="/api/categories", tags=["categories"])


@router.get("", response_model=list[CategoryOut])
def list_categories(user: CurrentUser, db: DbSession):
    return (
        db.query(Category)
        .filter(Category.user_id == user.id)
        .order_by(Category.name)
        .all()
    )


@router.post("", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def create_category(payload: CategoryCreate, user: CurrentUser, db: DbSession):
    existing = (
        db.query(Category)
        .filter(Category.user_id == user.id, Category.name == payload.name)
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="Category already exists")

    cat = Category(
        user_id=user.id,
        name=payload.name,
        color=payload.color,
        is_income=payload.is_income,
        is_predefined=False,
    )
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


@router.patch("/{category_id}", response_model=CategoryOut)
def update_category(
    category_id: int, payload: CategoryUpdate, user: CurrentUser, db: DbSession
):
    cat = (
        db.query(Category)
        .filter(Category.id == category_id, Category.user_id == user.id)
        .first()
    )
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")

    data = payload.model_dump(exclude_unset=True)
    if "name" in data:
        clash = (
            db.query(Category)
            .filter(
                Category.user_id == user.id,
                Category.name == data["name"],
                Category.id != category_id,
            )
            .first()
        )
        if clash:
            raise HTTPException(status_code=400, detail="Category name already used")

    for k, v in data.items():
        setattr(cat, k, v)
    db.commit()
    db.refresh(cat)
    return cat


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(category_id: int, user: CurrentUser, db: DbSession):
    cat = (
        db.query(Category)
        .filter(Category.id == category_id, Category.user_id == user.id)
        .first()
    )
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    if cat.is_predefined:
        raise HTTPException(status_code=400, detail="Cannot delete predefined categories")

    # Unlink transactions
    db.query(Transaction).filter(
        Transaction.user_id == user.id, Transaction.category_id == category_id
    ).update({"category_id": None})
    db.delete(cat)
    db.commit()
    return None
