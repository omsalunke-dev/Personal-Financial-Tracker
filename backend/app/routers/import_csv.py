"""CSV import for Chase and generic bank export formats."""

from __future__ import annotations

import csv
import io
import re
from datetime import datetime, date
from typing import Any

from fastapi import APIRouter, File, UploadFile, HTTPException, Query
from sqlalchemy.orm import Session

from ..auth import CurrentUser, DbSession
from ..ml.categorizer import predict_category, train_user_model
from ..models import Transaction
from ..schemas import ImportResult

router = APIRouter(prefix="/api/import", tags=["import"])

# Common column name aliases (lowercased, stripped)
DATE_ALIASES = {"date", "transaction date", "posting date", "trans date", "posted date"}
DESC_ALIASES = {
    "description",
    "memo",
    "payee",
    "name",
    "transaction",
    "details",
    "narrative",
}
AMOUNT_ALIASES = {"amount", "transaction amount", "amt"}
DEBIT_ALIASES = {"debit", "withdrawal", "expense", "spend"}
CREDIT_ALIASES = {"credit", "deposit", "income"}
TYPE_ALIASES = {"type", "transaction type", "credit/debit", "dr/cr"}


def _normalize_header(h: str) -> str:
    return re.sub(r"\s+", " ", (h or "").strip().lower())


def _parse_date(value: str) -> date | None:
    value = (value or "").strip()
    if not value:
        return None
    for fmt in ("%m/%d/%Y", "%Y-%m-%d", "%m-%d-%Y", "%d/%m/%Y", "%m/%d/%y", "%Y/%m/%d"):
        try:
            return datetime.strptime(value, fmt).date()
        except ValueError:
            continue
    return None


def _parse_amount(value: str) -> float | None:
    if value is None:
        return None
    s = str(value).strip()
    if not s or s == "-":
        return None
    # Handle accounting format: (123.45) = negative
    neg = False
    if s.startswith("(") and s.endswith(")"):
        neg = True
        s = s[1:-1]
    s = s.replace("$", "").replace(",", "").replace(" ", "")
    try:
        amt = float(s)
        return -amt if neg else amt
    except ValueError:
        return None


def _map_columns(headers: list[str]) -> dict[str, str]:
    """Map logical fields -> actual header names."""
    mapping: dict[str, str] = {}
    for h in headers:
        n = _normalize_header(h)
        if n in DATE_ALIASES and "date" not in mapping:
            mapping["date"] = h
        elif n in DESC_ALIASES and "description" not in mapping:
            mapping["description"] = h
        elif n in AMOUNT_ALIASES and "amount" not in mapping:
            mapping["amount"] = h
        elif n in DEBIT_ALIASES and "debit" not in mapping:
            mapping["debit"] = h
        elif n in CREDIT_ALIASES and "credit" not in mapping:
            mapping["credit"] = h
        elif n in TYPE_ALIASES and "type" not in mapping:
            mapping["type"] = h
    return mapping


def _row_amount_and_type(row: dict[str, str], mapping: dict[str, str]) -> tuple[float, str] | None:
    """Return (absolute_amount, transaction_type)."""
    # Single amount column (Chase style: negative = expense, positive = income
    # OR some banks: always positive with type column)
    if "amount" in mapping:
        raw = _parse_amount(row.get(mapping["amount"], ""))
        if raw is None:
            return None
        # Optional type column
        if "type" in mapping:
            t = (row.get(mapping["type"]) or "").strip().lower()
            if t in ("debit", "withdrawal", "sale", "expense", "dr"):
                return abs(raw), "expense"
            if t in ("credit", "deposit", "payment", "income", "cr", "refund"):
                return abs(raw), "income"
        # Chase checking: expenses are negative, credits positive
        if raw < 0:
            return abs(raw), "expense"
        if raw > 0:
            return abs(raw), "income"
        return None

    # Separate debit/credit columns
    debit = credit = None
    if "debit" in mapping:
        debit = _parse_amount(row.get(mapping["debit"], ""))
    if "credit" in mapping:
        credit = _parse_amount(row.get(mapping["credit"], ""))

    if debit and debit != 0:
        return abs(debit), "expense"
    if credit and credit != 0:
        return abs(credit), "income"
    return None


def parse_csv_content(content: str) -> list[dict[str, Any]]:
    """Parse CSV into normalized transaction dicts."""
    # Strip BOM
    if content.startswith("\ufeff"):
        content = content[1:]

    # Skip Chase-style title rows until we find a header with Date
    lines = content.splitlines()
    start = 0
    for i, line in enumerate(lines):
        lower = line.lower()
        if "date" in lower and (
            "amount" in lower or "debit" in lower or "description" in lower or "memo" in lower
        ):
            start = i
            break

    reader = csv.DictReader(io.StringIO("\n".join(lines[start:])))
    if not reader.fieldnames:
        raise ValueError("CSV has no headers")

    mapping = _map_columns(list(reader.fieldnames))
    if "date" not in mapping or "description" not in mapping:
        raise ValueError(
            "Could not detect date/description columns. "
            "Expected headers like Date, Description, Amount."
        )
    if "amount" not in mapping and "debit" not in mapping and "credit" not in mapping:
        raise ValueError("Could not detect amount columns.")

    results: list[dict[str, Any]] = []
    for row in reader:
        if not any((v or "").strip() for v in row.values()):
            continue
        tx_date = _parse_date(row.get(mapping["date"], ""))
        desc = (row.get(mapping["description"]) or "").strip()
        if not tx_date or not desc:
            continue
        amt_type = _row_amount_and_type(row, mapping)
        if not amt_type:
            continue
        amount, tx_type = amt_type
        results.append(
            {
                "date": tx_date,
                "description": desc[:500],
                "amount": amount,
                "transaction_type": tx_type,
                "merchant": desc[:255],
            }
        )
    return results


@router.post("/csv", response_model=ImportResult)
async def import_csv(
    user: CurrentUser,
    db: DbSession,
    file: UploadFile = File(...),
    auto_categorize: bool = Query(True),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a .csv file")

    raw = await file.read()
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        text = raw.decode("latin-1")

    try:
        rows = parse_csv_content(text)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if not rows:
        raise HTTPException(status_code=400, detail="No valid transactions found in CSV")

    imported = skipped = auto_count = 0
    errors: list[str] = []

    # Dedup against existing: same date + description + amount + type
    existing = {
        (t.date.isoformat(), t.description.lower(), round(t.amount, 2), t.transaction_type)
        for t in db.query(Transaction).filter(Transaction.user_id == user.id).all()
    }

    for row in rows:
        key = (
            row["date"].isoformat(),
            row["description"].lower(),
            round(row["amount"], 2),
            row["transaction_type"],
        )
        if key in existing:
            skipped += 1
            continue

        category_id = None
        was_auto = False
        if auto_categorize:
            pred = predict_category(db, user.id, row["description"], row["merchant"])
            if pred["category_id"]:
                category_id = pred["category_id"]
                was_auto = True
                auto_count += 1

        db.add(
            Transaction(
                user_id=user.id,
                date=row["date"],
                description=row["description"],
                amount=row["amount"],
                transaction_type=row["transaction_type"],
                merchant=row["merchant"],
                category_id=category_id,
                source="csv",
                auto_categorized=was_auto,
            )
        )
        existing.add(key)
        imported += 1

    db.commit()

    if imported > 0:
        try:
            train_user_model(db, user.id)
        except Exception as e:
            errors.append(f"Model train skipped: {e}")

    return ImportResult(
        imported=imported,
        skipped=skipped,
        auto_categorized=auto_count,
        errors=errors,
    )
