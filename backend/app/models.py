from datetime import datetime, date
from sqlalchemy import (
    String,
    Float,
    Date,
    DateTime,
    ForeignKey,
    Text,
    Boolean,
    Integer,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    categories: Mapped[list["Category"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    transactions: Mapped[list["Transaction"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class Category(Base):
    __tablename__ = "categories"
    __table_args__ = (UniqueConstraint("user_id", "name", name="uq_user_category"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    color: Mapped[str] = mapped_column(String(7), default="#64748b")
    is_income: Mapped[bool] = mapped_column(Boolean, default=False)
    is_predefined: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User"] = relationship(back_populates="categories")
    transactions: Mapped[list["Transaction"]] = relationship(back_populates="category")


class Transaction(Base):
    __tablename__ = "transactions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    category_id: Mapped[int | None] = mapped_column(
        ForeignKey("categories.id", ondelete="SET NULL"), nullable=True, index=True
    )
    date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    description: Mapped[str] = mapped_column(String(500), nullable=False)
    amount: Mapped[float] = mapped_column(Float, nullable=False)  # positive = expense, negative = income OR use type
    transaction_type: Mapped[str] = mapped_column(String(20), default="expense")  # expense | income
    merchant: Mapped[str | None] = mapped_column(String(255), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    source: Mapped[str] = mapped_column(String(50), default="manual")  # manual | csv
    auto_categorized: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    user: Mapped["User"] = relationship(back_populates="transactions")
    category: Mapped["Category | None"] = relationship(back_populates="transactions")


PREDEFINED_CATEGORIES = [
    {"name": "Groceries", "color": "#22c55e", "is_income": False},
    {"name": "Dining", "color": "#f97316", "is_income": False},
    {"name": "Transportation", "color": "#3b82f6", "is_income": False},
    {"name": "Housing", "color": "#8b5cf6", "is_income": False},
    {"name": "Utilities", "color": "#06b6d4", "is_income": False},
    {"name": "Entertainment", "color": "#ec4899", "is_income": False},
    {"name": "Shopping", "color": "#eab308", "is_income": False},
    {"name": "Healthcare", "color": "#ef4444", "is_income": False},
    {"name": "Travel", "color": "#14b8a6", "is_income": False},
    {"name": "Subscriptions", "color": "#a855f7", "is_income": False},
    {"name": "Income", "color": "#10b981", "is_income": True},
    {"name": "Transfers", "color": "#64748b", "is_income": False},
    {"name": "Other", "color": "#94a3b8", "is_income": False},
]
