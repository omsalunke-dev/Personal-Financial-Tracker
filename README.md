# FinTrack

Personal finance tracker for managing transactions, importing bank CSVs, and auto-categorizing spend with rule-based matching and a lightweight ML classifier.

## Features

- JWT authentication with hashed passwords
- Manual transaction CRUD with search and filters
- CSV import (Chase and generic bank export formats)
- Predefined and custom categories
- Dashboard with spend-by-category charts and income vs expense trends
- Auto-categorization: keyword rules first, then TF-IDF + Logistic Regression trained on your labeled transactions

## Tech stack

| Layer    | Technology                                |
|----------|-------------------------------------------|
| Backend  | FastAPI, SQLAlchemy, SQLite               |
| ML       | scikit-learn                              |
| Frontend | React, TypeScript, Tailwind CSS, Recharts |

## Getting started

### 1. Backend

```bash
cd backend
python -m venv venv

# Windows
.\venv\Scripts\activate

# macOS / Linux
source venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API: http://127.0.0.1:8000  
Docs: http://127.0.0.1:8000/docs

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

App: http://127.0.0.1:5173

The Vite dev server proxies `/api` to the backend.

### 3. Try it

1. Create an account
2. Import `sample_data/chase_sample.csv`
3. Review the dashboard and categorized transactions
4. Use **Auto-Categorize** to train the model or apply predictions to uncategorized rows

## Configuration

Optional `backend/.env`:

```
SECRET_KEY=change-me-to-a-long-random-string
CORS_ORIGINS=http://localhost:5173
```

For production frontend builds:

```
VITE_API_URL=https://your-api-url
```

## Deploy

**Backend (Render / Railway)**

- Root directory: `backend`
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Persist SQLite with a volume, or switch to Postgres later

**Frontend**

```bash
cd frontend
npm run build
```

Serve `frontend/dist` and set `VITE_API_URL` to your API URL.

## Project structure

```
backend/app/          # API, auth, models, ML categorizer
frontend/src/         # React UI (dashboard, transactions, import, categories)
sample_data/          # Example Chase-style CSV
```
