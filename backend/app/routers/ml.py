from fastapi import APIRouter

from ..auth import CurrentUser, DbSession
from ..ml.categorizer import predict_category, train_user_model
from ..models import Transaction
from ..schemas import AutoCategorizeRequest, AutoCategorizeResponse, TrainResult

router = APIRouter(prefix="/api/ml", tags=["ml"])


@router.post("/predict", response_model=AutoCategorizeResponse)
def predict(payload: AutoCategorizeRequest, user: CurrentUser, db: DbSession):
    result = predict_category(db, user.id, payload.description, payload.merchant)
    return AutoCategorizeResponse(**result)


@router.post("/train", response_model=TrainResult)
def train(user: CurrentUser, db: DbSession):
    result = train_user_model(db, user.id)
    return TrainResult(**result)


@router.post("/auto-categorize-uncategorized", response_model=dict)
def auto_categorize_uncategorized(user: CurrentUser, db: DbSession):
    """Apply rules + ML to all transactions missing a category."""
    txs = (
        db.query(Transaction)
        .filter(Transaction.user_id == user.id, Transaction.category_id.is_(None))
        .all()
    )
    updated = 0
    for tx in txs:
        pred = predict_category(db, user.id, tx.description, tx.merchant)
        if pred["category_id"]:
            tx.category_id = pred["category_id"]
            tx.auto_categorized = True
            updated += 1
    db.commit()
    if updated:
        train_user_model(db, user.id)
    return {"updated": updated, "remaining": len(txs) - updated}
