from datetime import date as Date
from datetime import datetime as DateTime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, ConfigDict


# ---- Auth ----
class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    full_name: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: Optional[str]
    created_at: DateTime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---- Categories ----
class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    color: str = Field(default="#64748b", pattern=r"^#[0-9A-Fa-f]{6}$")
    is_income: bool = False


class CategoryUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    color: Optional[str] = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    is_income: Optional[bool] = None


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    color: str
    is_income: bool
    is_predefined: bool


# ---- Transactions ----
class TransactionCreate(BaseModel):
    date: Date
    description: str = Field(min_length=1, max_length=500)
    amount: float = Field(gt=0)
    transaction_type: str = Field(pattern=r"^(expense|income)$")
    category_id: Optional[int] = None
    merchant: Optional[str] = None
    notes: Optional[str] = None
    auto_categorize: bool = False


class TransactionUpdate(BaseModel):
    date: Optional[Date] = None
    description: Optional[str] = Field(default=None, min_length=1, max_length=500)
    amount: Optional[float] = Field(default=None, gt=0)
    transaction_type: Optional[str] = Field(default=None, pattern=r"^(expense|income)$")
    category_id: Optional[int] = None
    merchant: Optional[str] = None
    notes: Optional[str] = None


class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    date: Date
    description: str
    amount: float
    transaction_type: str
    category_id: Optional[int]
    merchant: Optional[str]
    notes: Optional[str]
    source: str
    auto_categorized: bool
    created_at: DateTime
    category: Optional[CategoryOut] = None


class TransactionList(BaseModel):
    items: list[TransactionOut]
    total: int
    page: int
    page_size: int


# ---- Import ----
class ImportResult(BaseModel):
    imported: int
    skipped: int
    auto_categorized: int
    errors: list[str] = []


# ---- Dashboard ----
class CategorySpend(BaseModel):
    category_id: Optional[int]
    category_name: str
    color: str
    total: float
    count: int


class MonthlyTrendPoint(BaseModel):
    month: str  # YYYY-MM
    income: float
    expense: float


class DashboardSummary(BaseModel):
    total_income: float
    total_expense: float
    net: float
    transaction_count: int
    spend_by_category: list[CategorySpend]
    income_vs_expense: list[MonthlyTrendPoint]


# ---- ML ----
class AutoCategorizeRequest(BaseModel):
    description: str
    merchant: Optional[str] = None
    amount: Optional[float] = None


class AutoCategorizeResponse(BaseModel):
    category_id: Optional[int]
    category_name: Optional[str]
    confidence: float
    method: str  # rule | ml | none


class TrainResult(BaseModel):
    status: str
    samples: int
    accuracy: Optional[float] = None
    message: str
