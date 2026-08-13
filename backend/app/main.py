from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import Base, engine
from .routers import auth, categories, transactions, import_csv, dashboard, ml

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="FinTrack",
    description="Track spending, import bank CSVs, and auto-categorize with rules + ML.",
    version="1.0.0",
)

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(categories.router)
app.include_router(transactions.router)
app.include_router(import_csv.router)
app.include_router(dashboard.router)
app.include_router(ml.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
