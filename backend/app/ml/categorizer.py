"""Lightweight ML categorizer: TF-IDF + Logistic Regression.

Trains on the user's own labeled transactions. Falls back gracefully
when there isn't enough data yet.
"""

from __future__ import annotations

import os
from pathlib import Path

import joblib
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import Pipeline
from sqlalchemy.orm import Session

from ..models import Category, Transaction
from .rules import match_category

MODELS_DIR = Path(__file__).resolve().parent / "saved_models"
MODELS_DIR.mkdir(parents=True, exist_ok=True)

MIN_SAMPLES = 8
MIN_CLASSES = 2


def _model_path(user_id: int) -> Path:
    return MODELS_DIR / f"user_{user_id}_clf.joblib"


def _build_text(description: str, merchant: str | None = None) -> str:
    parts = [description or ""]
    if merchant:
        parts.append(merchant)
    return " ".join(parts).strip().lower()


def _make_pipeline() -> Pipeline:
    return Pipeline(
        [
            (
                "tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    min_df=1,
                    max_features=5000,
                    stop_words="english",
                ),
            ),
            (
                "clf",
                LogisticRegression(
                    max_iter=1000,
                    class_weight="balanced",
                    solver="lbfgs",
                ),
            ),
        ]
    )


def train_user_model(db: Session, user_id: int) -> dict:
    """Train / retrain classifier on user's labeled transactions."""
    rows = (
        db.query(Transaction)
        .filter(
            Transaction.user_id == user_id,
            Transaction.category_id.isnot(None),
        )
        .all()
    )

    if len(rows) < MIN_SAMPLES:
        return {
            "status": "insufficient_data",
            "samples": len(rows),
            "accuracy": None,
            "message": f"Need at least {MIN_SAMPLES} labeled transactions (have {len(rows)}).",
        }

    texts = [_build_text(t.description, t.merchant) for t in rows]
    labels = [t.category_id for t in rows]
    unique = set(labels)
    if len(unique) < MIN_CLASSES:
        return {
            "status": "insufficient_data",
            "samples": len(rows),
            "accuracy": None,
            "message": f"Need at least {MIN_CLASSES} different categories labeled.",
        }

    pipeline = _make_pipeline()
    accuracy = None
    if len(rows) >= 12 and len(unique) >= 2:
        try:
            # Use as many folds as feasible
            n_folds = min(3, min(sum(1 for l in unique for _ in [1]), len(rows) // 2))
            if n_folds >= 2:
                scores = cross_val_score(pipeline, texts, labels, cv=n_folds)
                accuracy = float(np.mean(scores))
        except Exception:
            accuracy = None

    pipeline.fit(texts, labels)
    joblib.dump(pipeline, _model_path(user_id))

    return {
        "status": "trained",
        "samples": len(rows),
        "accuracy": accuracy,
        "message": f"Model trained on {len(rows)} transactions across {len(unique)} categories.",
    }


def _predict_ml(user_id: int, text: str) -> tuple[int | None, float]:
    path = _model_path(user_id)
    if not path.exists():
        return None, 0.0
    try:
        pipeline: Pipeline = joblib.load(path)
        proba = pipeline.predict_proba([text])[0]
        idx = int(np.argmax(proba))
        confidence = float(proba[idx])
        category_id = int(pipeline.classes_[idx])
        # Require modest confidence to avoid noisy guesses
        if confidence < 0.35:
            return None, confidence
        return category_id, confidence
    except Exception:
        return None, 0.0


def predict_category(
    db: Session,
    user_id: int,
    description: str,
    merchant: str | None = None,
) -> dict:
    """Two-stage prediction: keyword rules first, then ML classifier."""
    categories = {c.name: c for c in db.query(Category).filter(Category.user_id == user_id).all()}
    id_to_cat = {c.id: c for c in categories.values()}

    # Stage 1: rules
    rule_name = match_category(description, merchant)
    if rule_name and rule_name in categories:
        cat = categories[rule_name]
        return {
            "category_id": cat.id,
            "category_name": cat.name,
            "confidence": 0.9,
            "method": "rule",
        }

    # Stage 2: ML
    text = _build_text(description, merchant)
    cat_id, confidence = _predict_ml(user_id, text)
    if cat_id is not None and cat_id in id_to_cat:
        cat = id_to_cat[cat_id]
        return {
            "category_id": cat.id,
            "category_name": cat.name,
            "confidence": confidence,
            "method": "ml",
        }

    return {
        "category_id": None,
        "category_name": None,
        "confidence": 0.0,
        "method": "none",
    }


def delete_user_model(user_id: int) -> None:
    path = _model_path(user_id)
    if path.exists():
        os.remove(path)
