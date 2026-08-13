from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy.orm import joinedload

from ..auth import CurrentUser, DbSession
from ..ml.categorizer import predict_category, train_user_model
from ..models import Category, Transaction
from ..schemas import (
    TransactionCreate,
    TransactionUpdate,
    TransactionOut,
    TransactionList,
)

router = APIRouter(prefix="/api/transactions", tags=["transactions"])


def _get_owned(db, user_id: int, tx_id: int) -> Transaction:
    tx = (
        db.query(Transaction)
        .options(joinedload(Transaction.category))
        .filter(Transaction.id == tx_id, Transaction.user_id == user_id)
        .first()
    )
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return tx


def _validate_category(db, user_id: int, category_id: int | None) -> None:
    if category_id is None:
        return
    cat = (
        db.query(Category)
        .filter(Category.id == category_id, Category.user_id == user_id)
        .first()
    )
    if not cat:
        raise HTTPException(status_code=400, detail="Invalid category")


@router.get("", response_model=TransactionList)
def list_transactions(
    user: CurrentUser,
    db: DbSession,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    category_id: int | None = None,
    transaction_type: str | None = None,
    search: str | None = None,
):
    q = (
        db.query(Transaction)
        .options(joinedload(Transaction.category))
        .filter(Transaction.user_id == user.id)
    )
    if category_id is not None:
        q = q.filter(Transaction.category_id == category_id)
    if transaction_type in ("expense", "income"):
        q = q.filter(Transaction.transaction_type == transaction_type)
    if search:
        like = f"%{search}%"
        q = q.filter(
            (Transaction.description.ilike(like)) | (Transaction.merchant.ilike(like))
        )

    total = q.count()
    items = (
        q.order_by(Transaction.date.desc(), Transaction.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return TransactionList(items=items, total=total, page=page, page_size=page_size)


@router.post("", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
def create_transaction(payload: TransactionCreate, user: CurrentUser, db: DbSession):
    _validate_category(db, user.id, payload.category_id)

    category_id = payload.category_id
    auto_categorized = False

    if category_id is None and payload.auto_categorize:
        pred = predict_category(db, user.id, payload.description, payload.merchant)
        if pred["category_id"]:
            category_id = pred["category_id"]
            auto_categorized = True

    tx = Transaction(
        user_id=user.id,
        date=payload.date,
        description=payload.description,
        amount=payload.amount,
        transaction_type=payload.transaction_type,
        category_id=category_id,
        merchant=payload.merchant,
        notes=payload.notes,
        source="manual",
        auto_categorized=auto_categorized,
    )
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return _get_owned(db, user.id, tx.id)


@router.get("/{tx_id}", response_model=TransactionOut)
def get_transaction(tx_id: int, user: CurrentUser, db: DbSession):
    return _get_owned(db, user.id, tx_id)


@router.patch("/{tx_id}", response_model=TransactionOut)
def update_transaction(
    tx_id: int, payload: TransactionUpdate, user: CurrentUser, db: DbSession
):
    tx = _get_owned(db, user.id, tx_id)
    data = payload.model_dump(exclude_unset=True)

    if "category_id" in data:
        _validate_category(db, user.id, data["category_id"])
        # Manual category change clears auto flag and can retrain later
        if data["category_id"] is not None:
            tx.auto_categorized = False

    for k, v in data.items():
        setattr(tx, k, v)

    db.commit()
    # Retrain in background-ish (sync for simplicity — cheap on SQLite scale)
    if "category_id" in data and data["category_id"] is not None:
        try:
            train_user_model(db, user.id)
        except Exception:
            pass

    return _get_owned(db, user.id, tx.id)


@router.delete("/{tx_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(tx_id: int, user: CurrentUser, db: DbSession):
    tx = _get_owned(db, user.id, tx_id)
    db.delete(tx)
    db.commit()
    return None
