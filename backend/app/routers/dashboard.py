from collections import defaultdict
from datetime import date

from dateutil.relativedelta import relativedelta
from fastapi import APIRouter, Query
from ..auth import CurrentUser, DbSession
from ..models import Category, Transaction
from ..schemas import DashboardSummary, CategorySpend, MonthlyTrendPoint

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def dashboard_summary(
    user: CurrentUser,
    db: DbSession,
    months: int = Query(6, ge=1, le=24),
):
    today = date.today()
    start = (today.replace(day=1) - relativedelta(months=months - 1))

    txs = (
        db.query(Transaction)
        .filter(Transaction.user_id == user.id, Transaction.date >= start)
        .all()
    )

    total_income = sum(t.amount for t in txs if t.transaction_type == "income")
    total_expense = sum(t.amount for t in txs if t.transaction_type == "expense")

    # Spend by category (expenses only)
    cat_map = {
        c.id: c
        for c in db.query(Category).filter(Category.user_id == user.id).all()
    }
    spend: dict[int | None, dict] = defaultdict(
        lambda: {"total": 0.0, "count": 0, "name": "Uncategorized", "color": "#94a3b8"}
    )
    for t in txs:
        if t.transaction_type != "expense":
            continue
        bucket = spend[t.category_id]
        bucket["total"] += t.amount
        bucket["count"] += 1
        if t.category_id and t.category_id in cat_map:
            c = cat_map[t.category_id]
            bucket["name"] = c.name
            bucket["color"] = c.color

    spend_by_category = sorted(
        [
            CategorySpend(
                category_id=cid,
                category_name=v["name"],
                color=v["color"],
                total=round(v["total"], 2),
                count=v["count"],
            )
            for cid, v in spend.items()
        ],
        key=lambda x: x.total,
        reverse=True,
    )

    # Monthly income vs expense
    monthly: dict[str, dict[str, float]] = defaultdict(lambda: {"income": 0.0, "expense": 0.0})
    cursor = start
    while cursor <= today.replace(day=1):
        key = cursor.strftime("%Y-%m")
        monthly[key]  # ensure key exists
        cursor += relativedelta(months=1)

    for t in txs:
        key = t.date.strftime("%Y-%m")
        monthly[key][t.transaction_type] += t.amount

    income_vs_expense = [
        MonthlyTrendPoint(
            month=m,
            income=round(v["income"], 2),
            expense=round(v["expense"], 2),
        )
        for m, v in sorted(monthly.items())
    ]

    return DashboardSummary(
        total_income=round(total_income, 2),
        total_expense=round(total_expense, 2),
        net=round(total_income - total_expense, 2),
        transaction_count=len(txs),
        spend_by_category=spend_by_category,
        income_vs_expense=income_vs_expense,
    )
