# FXedge — Trading Intelligence Platform

A quant-grade trading journal: risk calculators, R-multiple analytics, Monte Carlo equity
simulation, a logistic-regression win predictor, CSV broker import, multi-account support,
risk guardrails and public track-record profiles.

**Stack:** FastAPI · SQLAlchemy 2 · SQLite/PostgreSQL · JWT + bcrypt · NumPy · scikit-learn ·
React 18 · Vite 6 · TailwindCSS · Recharts · lucide-react

---

## 1. What is running

| Layer | URL | Notes |
|---|---|---|
| Frontend | http://127.0.0.1:5173 | Vite dev server, proxies `/api` to the backend |
| Backend | http://127.0.0.1:8000 | FastAPI |
| API docs | http://127.0.0.1:8000/docs | Swagger UI with every endpoint |

Demo account: **demo@fxedge.app / demo1234** (150 closed trades, 6 open, 4 playbooks, 2 accounts).
Public profile: **http://127.0.0.1:5173/u/demo**

---

## 2. Project structure

```
backend/
  app/
    main.py            FastAPI app, CORS, routers, table creation
    config.py          env-driven settings
    database.py        engine, session, declarative base
    models.py          User, Account, Strategy, Trade
    schemas.py         Pydantic v2 request/response models
    security.py        bcrypt hashing + JWT encode/decode
    deps.py            auth dependency, ownership checks
    seed.py            demo dataset generator
    routers/
      auth.py          signup, login, me, profile update
      accounts.py      multi-account CRUD with live balances
      trades.py        journal CRUD, close endpoint, derived R/PnL
      strategies.py    playbook CRUD with win rate + net P&L
      calculators.py   position size, R:R, breakeven, expectancy, Kelly, pip value
      analytics.py     dashboard, summary, equity, R distribution, breakdowns, calendar
      montecarlo.py    simulation endpoint
      imports.py       CSV upload into trades
      ml.py            train, predict, model info
      risk.py          guardrails
      public.py        public trader profile
    services/
      trade_math.py        pip sizes, PnL, R-multiple, open risk
      analytics_service.py statistics engine
      montecarlo_service.py vectorized NumPy simulation
      ml_service.py        feature encoding + logistic regression + pickling
      csv_service.py       MT4/MT5 column auto-detection
      risk_service.py      daily-loss and per-trade guardrails
frontend/
  src/
    pages/             Auth, Dashboard, Journal, Calculator, Analytics, MonteCarlo,
                       Predictor, Strategies, Import, Settings, PublicProfile
    components/        Layout shell + UI primitives
    context/           AuthContext, AccountContext
    lib/               axios client, formatting helpers
```

---

## 3. Run it (already installed in this workspace)

### Backend

```bash
cd backend
python -m venv .venv
./.venv/Scripts/python.exe -m pip install -r requirements.txt     # macOS/Linux: .venv/bin/python
./.venv/Scripts/python.exe -m app.seed                             # optional demo data
./.venv/Scripts/python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Production bundle: `npm run build` · preview: `npm run preview`.

---

## 4. API reference

All routes are prefixed with `/api`. Authenticated routes need `Authorization: Bearer <token>`.

### Auth
| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/signup` | create user + default account, returns JWT |
| POST | `/auth/login` | email + password → JWT |
| GET | `/auth/me` | current user |
| PATCH | `/auth/me` | full name, bio, public toggle |

### Accounts & strategies
| Method | Path | Purpose |
|---|---|---|
| GET/POST | `/accounts` | list (with live balance/equity) or create |
| PATCH/DELETE | `/accounts/{id}` | edit limits or delete |
| GET/POST | `/strategies` | list with win rate/net P&L, create |
| PATCH/DELETE | `/strategies/{id}` | rename, edit rules, delete |

### Journal
| Method | Path | Purpose |
|---|---|---|
| GET | `/trades` | filter by account, status, symbol, session, direction, search, paginate |
| POST | `/trades` | create (planned R and R-multiple derived) |
| PATCH | `/trades/{id}` | update |
| POST | `/trades/{id}/close` | close with exit price, P&L computed |
| DELETE | `/trades/{id}` | delete |

### Calculators
`POST /calc/position-size`, `/calc/risk-reward`, `/calc/breakeven`, `/calc/expectancy`,
`/calc/kelly`, `/calc/pip-value`

### Analytics
`GET /analytics/dashboard` (everything in one call), `/summary`, `/equity-curve`,
`/r-distribution`, `/breakdown?group_by=session|symbol|strategy|emotion|weekday|direction`,
`/calendar`

### Advanced
| Method | Path | Purpose |
|---|---|---|
| POST | `/montecarlo/run` | simulations, trades/horizon, risk %, starting balance |
| POST | `/import/csv` | multipart: `account_id` + file |
| POST | `/ml/train` | train logistic regression on closed trades |
| POST | `/ml/predict-win` | win probability + drivers |
| GET | `/ml/status`, `/ml/model-info` | model metadata and weights |
| GET | `/risk/guardrails` | daily loss budget, open risk, alerts |
| GET | `/public/{username}` | public profile (only when `is_public`) |

---

## 5. How the quant pieces work

**R-multiple** — `(exit − entry) × direction ÷ |entry − stop|`. Risk is normalised, so a
0.5-lot EURUSD trade and a 2-lot gold trade are comparable.

**Expectancy** — `win_rate × avg_win − loss_rate × avg_loss`. `/calc/kelly` adds the Kelly
fraction and a capped fractional-Kelly recommendation.

**Monte Carlo** — every closed trade with a stop loss contributes an R-multiple. Each simulated
trade multiplies equity by `1 + R × risk`; sampling with replacement builds thousands of paths.
Outputs: p5/p25/p50/p75/p95 bands, probability of profit, probability of ruin (equity below 50%
at any point) and max-drawdown distribution.

**ML predictor** — features `planned_rr, lot_size, entry hour, weekday, direction, session,
emotion, symbol`; numeric columns are standardised, categoricals one-hot encoded. Logistic
regression with balanced class weights, 75/25 holdout reporting accuracy and ROC AUC, pickled
per user. Drivers are `coefficient × scaled feature value`, grouped back to the original feature.

**Risk guardrails** — per account: daily loss budget vs today's realised P&L (ok → watch →
locked), open risk per position vs the account's max risk %, and total open exposure vs 3× the
per-trade limit.

**CSV import** — headers are normalised (`S / L` → stop loss, `Volume` → lot size, etc.),
numbers handle thousands separators and parentheses negatives, dates try ISO and broker formats,
duplicates are skipped on `(symbol, open time, entry)`.

---

## 6. Mapping to the 22-day plan

| Plan day | Delivered as |
|---|---|
| 1–2 | `main.py`, `database.py`, `models.py`, `seed.py` |
| 3–4 | `routers/calculators.py` (6 endpoints) |
| 5 | `security.py`, `routers/auth.py`, `deps.py` |
| 6 | `routers/trades.py`, `routers/strategies.py` |
| 7 | `montecarlo_service.py` + `/montecarlo/run` |
| 8 | `csv_service.py` + `routers/imports.py` |
| 9 | `ml_service.py` + `routers/ml.py` |
| 10–12 | `Auth.jsx`, `Dashboard.jsx`, `Journal.jsx`, `Calculator.jsx` |
| 13 | `Import.jsx`, account switcher in `Layout.jsx` |
| 15–16 | `Dashboard.jsx`, `Analytics.jsx`, `MonteCarlo.jsx` |
| 17 | `Predictor.jsx` + strategy cards + in-form ML badge |
| 18 | `risk_service.py`, guardrail panel, `PublicProfile.jsx` |
| 19 | neon/dark responsive design system in `index.css` + Tailwind theme |
| 20 | this README + deploy notes below |

---

## 7. Deploy

Target: **Render** (FastAPI + Postgres) and **Vercel** (React). Both free tiers are enough.

### 7.1 Push to GitHub

```bash
cd <project root>
git init
git add .
git commit -m "FXedge full stack"
git branch -M main
git remote add origin https://github.com/<you>/fxedge.git
git push -u origin main
```

`.gitignore` already excludes `.venv`, `node_modules`, `*.db`, `models/*.pkl` and every `.env`.

### 7.2 Backend on Render (Blueprint)

1. Render → **New → Blueprint** → pick the repo. It reads `render.yaml` and creates the
   `fxedge-api` web service plus a free `fxedge-db` Postgres instance automatically.
2. When prompted for `CORS_ORIGINS`, enter your Vercel URL (add it after step 7.3 if needed):
   `https://fxedge.vercel.app`
3. Deploy. Render runs:
   - build `pip install -r requirements.txt -r requirements-prod.txt`
   - start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - health check `/api/health`
4. Copy the service URL, e.g. `https://fxedge-api.onrender.com`.
5. Optional demo data: Render → service → **Shell** → `python -m app.seed`, then change the demo
   password from the app (Settings → profile) or leave it read-only for a portfolio demo.

Manual service instead of Blueprint: root directory `backend`, build command
`pip install -r requirements.txt -r requirements-prod.txt`, start command
`uvicorn app.main:app --host 0.0.0.0 --port $PORT`, health check `/api/health`, and the env vars
`SECRET_KEY` (long random string), `ACCESS_TOKEN_MINUTES=1440`, `CORS_ORIGINS`, `DATABASE_URL`
(from a Render Postgres instance).

> SQLite files are erased on every Render deploy/restart — always attach Postgres in production.
> Render's free Postgres expires after 30 days; recreate it and update `DATABASE_URL` if it lapses.

### 7.3 Frontend on Vercel

1. Vercel → **Add New → Project** → import the same repo.
2. **Root Directory:** `frontend`. Framework preset: Vite (auto-detected). Build `npm run build`,
   output `dist` — `frontend/vercel.json` already adds the SPA rewrite so `/journal`, `/u/demo`
   and other deep links work on refresh.
3. **Environment Variable:** `VITE_API_URL = https://fxedge-api.onrender.com` (no trailing slash).
   Vite bakes this in at build time, so redeploy after changing it.
4. Deploy, then go back to Render and set `CORS_ORIGINS` to the real Vercel domain (no trailing
   slash). Add `https://your-app-git-main-you.vercel.app` too if you use preview deployments.

### 7.4 Verify the deployment

- `https://<api>/api/health` → `{"status":"ok"}`
- `https://<api>/docs` → Swagger loads
- Sign up on the Vercel site, log a trade, refresh the page (deep link must not 404)
- Train the model on `/predictor` (needs 20+ closed trades)

### 7.5 Common failures

| Symptom | Cause | Fix |
|---|---|---|
| CORS error in console | Origin missing from `CORS_ORIGINS` | add the exact Vercel URL, redeploy |
| Network error on every request | `VITE_API_URL` unset at build time | set it in Vercel, then Redeploy |
| 500 on first request | `DATABASE_URL` missing/`psycopg2` not installed | attach Postgres, keep `requirements-prod.txt` in the build |
| Spinner forever after 15 min idle | free Render service spun down | first request warms it (~30 s) |
| Data disappears after deploy | SQLite on ephemeral disk | use Postgres |

### 7.6 Other hosts

- **Railway / Fly.io:** `backend/Procfile` is included; set the same env vars and a Postgres plugin.
- **Netlify:** build `npm run build`, publish `dist`, add `/* → /index.html 200` redirect, same
  `VITE_API_URL` variable.
- **Docker:** any Python 3.13 image running `uvicorn app.main:app --host 0.0.0.0 --port 8000` after
  `pip install -r requirements.txt` works; expose 8000.

**Checklist before submitting:** rotate `SECRET_KEY`, confirm `/docs` loads, remove demo data if
not needed, add three screenshots (dashboard, journal, Monte Carlo) to this README.

---

## 8. Conventions

Source files contain no comments — naming and structure carry the intent. Requirements are pinned
in `backend/requirements.txt`; the frontend lockfile lives in `frontend/package-lock.json`.
