# Finselor — Smart Personal Finance Manager

A personal finance management application with cashflow tracking, savings goals, AI-powered investment allocation, and Excel/CSV exports.

Built with **Next.js** (Vercel), **FastAPI** (Vercel Python Serverless), and **PostgreSQL** (**Neon Console**).

## Features

- **Cashflow Dashboard** — Monthly KPI cards, 6-month income vs. expense trend, interactive income/expense category breakdowns, and month-by-month navigation
- **Transactions Manager** — Create, edit, delete, search, filter by type/category, and paginate entries with quick amount presets
- **Savings Goals** — Target progress bars, deadline countdowns, portfolio totals, and one-click deposit presets
- **AI Investment Advisor** — Risk-profile-matched portfolio allocations (Google Gemini on backend with rule-based fallback), anonymized prompts (UU PDP), and recommendation audit history
- **Data Export** — Live monthly preview and styled `.xlsx` / `.csv` downloads
- **Automatic Demo Fallback** — Connects to FastAPI when `NEXT_PUBLIC_API_URL` is configured, or runs in browser `localStorage` Demo Mode when unset

---

## Deploying to Vercel + Neon Console

Deploy Finselor using **1 Neon database** and **2 Vercel projects** (Backend + Frontend) from this repository.

### 1. Create Database on Neon Console

1. Sign in to [Neon Console](https://console.neon.tech/) and create a new project (e.g. `finselor`).
2. Copy the **Connection String** (either pooled or direct `postgresql://...` URL).
   - Finselor automatically converts `postgresql://` to `postgresql+asyncpg://` and configures SSL for Neon (`sslmode=require` / `channel_binding=require` are handled automatically).
3. *(Optional)* Seed sample demo data (`demo@finselor.com` / `demo1234`) into Neon from your machine:
   ```bash
   cd backend
   # PowerShell
   $env:DATABASE_URL="postgresql://USER:PASSWORD@HOST.neon.tech/neondb?sslmode=require"
   .\.venv\Scripts\python.exe seed.py
   ```
   *(Note: Tables and master categories are also created automatically on the backend's first cold start.)*

### 2. Deploy Backend on Vercel

1. In Vercel, click **Add New → Project** and import this repository.
2. Set **Root Directory** to `backend`.
   - Uses `backend/vercel.json` + `backend/api/index.py` to serve FastAPI on Vercel Python Serverless (`NullPool` is enabled automatically on Vercel).
3. Add the following **Environment Variables**:
   - `DATABASE_URL` = your Neon connection string
   - `JWT_SECRET_KEY` = a strong random secret string
   - `GEMINI_API_KEY` = *(optional)* your Google Gemini API key
   - `FRONTEND_URL` = `https://<your-frontend-project>.vercel.app` *(update after deploying frontend)*
   - `CORS_ORIGIN_REGEX` = *(optional)* `https://.*\.vercel\.app` to allow Vercel preview deployments
4. Deploy and copy your backend URL (e.g. `https://finselor-api.vercel.app`).
   - Verify `https://finselor-api.vercel.app/health` returns `{"status": "healthy", ...}`.

### 3. Deploy Frontend on Vercel

1. In Vercel, click **Add New → Project** and import the same repository again.
2. Set **Root Directory** to `frontend` (Framework Preset: **Next.js**).
3. Add **Environment Variable**:
   - `NEXT_PUBLIC_API_URL` = `https://<your-backend-project>.vercel.app/api/v1`
4. Deploy and copy your frontend URL (e.g. `https://finselor.vercel.app`).
5. Go back to your **Backend** Vercel project → **Settings → Environment Variables**, set `FRONTEND_URL` to your frontend URL, and redeploy the backend so CORS allows requests from your frontend.

---

## Local Development Quick Start

### 1. Start PostgreSQL (or use Neon / SQLite)

```bash
docker-compose up -d db
```

### 2. Backend Setup

```bash
cd backend
python -m venv .venv
# Windows
.\.venv\Scripts\activate
# macOS/Linux
source .venv/bin/activate

pip install -r requirements.txt
python seed.py
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Frontend Setup

```bash
cd frontend
npm install
# PowerShell:
$env:NEXT_PUBLIC_API_URL="http://localhost:8000/api/v1"; npm run dev
# macOS/Linux:
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1 npm run dev
```

Open **http://localhost:3000** (`demo@finselor.com` / `demo1234`).

---

## Environment Variables Reference

### Backend (`backend/.env`)

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql+asyncpg://finselor:finselor_secret@localhost:5432/finselor_db` | Neon Console `postgresql://...`, PostgreSQL, or SQLite URL |
| `JWT_SECRET_KEY` | (dev default) | JWT signing secret |
| `GEMINI_API_KEY` | (empty) | Google Gemini API key for AI advisor |
| `FRONTEND_URL` | `http://localhost:3000` | Primary allowed CORS origin |
| `CORS_ORIGINS` | (empty) | Comma-separated additional CORS origins |
| `CORS_ORIGIN_REGEX` | (empty) | Optional regex for CORS origins (e.g. `https://.*\.vercel\.app`) |

### Frontend

| Variable | Default | Description |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | (empty) | FastAPI `/api/v1` URL. Leave empty for browser Demo Mode |

## License

MIT
