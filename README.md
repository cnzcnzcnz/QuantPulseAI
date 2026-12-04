# QuantPulse AI — Technical, Fundamental & Social Intel Terminal

**BYOK v2.6** — Bring-Your-Own-Key quantitative market intelligence platform for IDX equities and commodity futures.

## Project Documentation

| File | Covers |
|:--|:--|
| `QUICKSTART.md` | 5-minute setup guide |
| `DEPLOY.md` | Windows 2-click launcher guide & troubleshooting |
| `DESIGN.md` | System architecture, storage schemas, component diagrams |
| `README.md` | API reference, Firebase setup, deployment options (this file) |
| `IMPLEMENTATION_COMPLETE.md` | Build summary, testing checklist |

---

## Project Structure

```
QuantPulse/
│
├── backend/                        # Python FastAPI + MCP Bridge
│   ├── server.py                   # Main FastAPI application (entry point)
│   ├── config.py                   # Settings (pydantic-settings, .env)
│   ├── models.py                   # Pydantic request/response models
│   ├── requirements.txt            # Python dependencies
│   ├── .env.example                # Environment variable template
│   ├── setup.ps1                   # Windows setup script
│   └── services/
│       ├── ai_service.py           # OpenAI calls: social scraping, synthesis, models list
│       ├── mcp_bridge.py           # Community TradingView MCP server bridge
│       ├── indicators.py           # Deterministic TA: EMA, RSI, ATR, RelVol (pandas-ta)
│       └── firestore_repo.py       # Firestore repository (objective quant data only)
│
├── frontend/
│   └── js/                         # Extracted JavaScript modules
│       ├── indicators.js           # Deterministic TA engine (pure JS, zero AI tokens)
│       ├── backtest.js             # Bar-by-bar strategy simulation engine
│       ├── storage.js              # localStorage (settings) + IndexedDB (AI reports)
│       ├── firestore-repo.js       # Firestore + localStorage emulator (objective data)
│       ├── ai-client.js            # AI routing: Backend → Direct OpenAI → Fallback
│       ├── charts.js               # TradingView Lightweight Charts v5 helpers
│       └── market-data.js          # Pre-seeded market universe (OHLCV + social data)
│
├── quantpulse_ai_quantitative_market_social_intel_terminal.html   # Production single-file SPA
└── quantpulse_ai_detailed_system_architecture_python_implementation.md
```

---

## Architecture: Storage Layer Split

This is the most important design constraint in the project.

| Data type | Storage | Reason |
|:--|:--|:--|
| OpenAI API key | `localStorage` | Never leaves the device |
| Model selection, backend URL | `localStorage` | User preferences, local only |
| AI analysis reports | `IndexedDB` | Full LLM outputs stay local |
| Social feed snapshots | `IndexedDB` | Contains scraped text, local only |
| AI trade thesis, drawdown audits | `IndexedDB` | LLM-generated text, never cloud |
| Screener presets | Firestore | Objective filter rules, compact |
| Backtest KPIs | Firestore | Win rate, profit factor, drawdown numbers |
| Forward trade ledger | Firestore | Entry/exit prices, status only |

**Zero API keys or LLM text ever touch Firestore.**

---

## Quick Start

### Option 1: 2-Click Launcher — Easiest ✨

**Windows:** Double-click `Launch QuantPulse.bat`

**Linux/Ubuntu:**
```bash
chmod +x launch-quantpulse.sh  # First time only
./launch-quantpulse.sh
```

The launcher automatically:
- ✅ Checks Python 3.11+ is installed
- ✅ Creates `.venv` virtual environment (first run only)
- ✅ Installs all dependencies (first run only, ~2 minutes)
- ✅ Starts FastAPI backend on http://localhost:8000
- ✅ Opens the HTML app in your browser

See `DEPLOY.md` for full launcher documentation.

---

### Option 2: Frontend Only (no backend)

Open `quantpulse_ai_quantitative_market_social_intel_terminal.html` directly in a browser. Works immediately in deterministic fallback mode.

To use with your own OpenAI key:
1. Click **AI & Backend Settings**
2. Enter your `sk-...` key
3. Set **Routing Mode** to `Direct OpenAI API / Local Simulator`
4. Click **Fetch Live Models** and select a model
5. Click **Save Settings Locally**

### Option 3: Manual Backend Setup (Windows)

```powershell
cd QuantPulse/backend
.\setup.ps1
```

Then start the server:

```powershell
.\.venv\Scripts\Activate.ps1
python server.py
# Server running on http://localhost:8000
```

In the frontend, switch **Routing Mode** to `FastAPI + Community TV MCP Backend`.

### Option 4: Manual Backend Setup (Linux/Mac)

```bash
cd QuantPulse/backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn server:app --reload --port 8000
```

---

## Environment Variables (`.env`)

```env
# Firebase service account (optional — leave empty to use localStorage emulator)
FIREBASE_SERVICE_ACCOUNT=serviceAccountKey.json

# Server config
PORT=8000
RELOAD=true

# CORS (add your domain in production)
CORS_ORIGINS=http://localhost:3000,http://localhost:8080,http://127.0.0.1:5500

# MCP server timeout (seconds)
TRADINGVIEW_MCP_TIMEOUT=60
```

---

## Backend API Reference

All endpoints require `X-OpenAI-Key` header. Keys are never stored server-side.

| Method | Endpoint | Description |
|:--|:--|:--|
| `GET`  | `/` | Health check |
| `GET`  | `/api/models` | Fetch available models for user's key |
| `POST` | `/api/analyze` | Dual analysis: TA + social + MCP synthesis |
| `POST` | `/api/screener` | Two-stage screener: TA → fundamentals + X/Threads |
| `POST` | `/api/forward-trades/open` | Open paper trade (Firestore + local thesis) |
| `GET`  | `/api/forward-trades` | List all paper trades from Firestore |

Swagger docs available at `http://localhost:8000/docs` when backend is running.

---

## Community TradingView MCP Server

The backend uses `atilaahmettaner/tradingview-mcp` (PyPI: `tradingview-mcp-server`), spawned via `uvx`. This gives the AI analyst agent live access to:
- Technical indicator values (RSI, EMA, ATR, Bollinger)
- Support/resistance levels
- Fundamental ratios (ROE, P/E, D/E) for equity tickers
- TradingView screener queries

The MCP server process is spawned per request and torn down after, keeping memory footprint minimal.

---

## Firebase Setup (Optional)

Without a Firebase config, all data is stored in `localStorage` via the built-in emulator. This works fine for single-device use.

For multi-device sync:
1. Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com)
2. Enable Firestore in Native mode
3. Download the **Service Account Key JSON** (for backend: `Project Settings → Service Accounts`)
4. Place it as `backend/serviceAccountKey.json`
5. Set `FIREBASE_SERVICE_ACCOUNT=serviceAccountKey.json` in `.env`
6. For the frontend: paste the **Web App Config JSON** into the **AI & Backend Settings → Firebase Config** field

---

## AI Routing Modes

```
User Request
     │
     ├─ BACKEND mode ──────────────────────────────────────────
     │   POST /api/analyze (FastAPI)
     │   ├── pandas-ta: deterministic indicators
     │   ├── OpenAI web_search: X/Threads social scraping
     │   └── OpenAI Agents + TradingView MCP: live TA + fundamentals
     │
     ├─ DIRECT mode ───────────────────────────────────────────
     │   Browser → api.openai.com (chat/completions)
     │   No MCP / no backend dependency
     │
     └─ FALLBACK (no key / API error) ─────────────────────────
         Deterministic quant engine (pure math, zero AI tokens)
         ATR-based risk sizing, EMA trend verdict, RSI zone tags
```

---

## Deployment Options

| Option | Use Case | Python Backend? | MCP Features? |
|:--|:--|:--|:--|
| **2-Click Launcher** | Windows desktop, full features | ✅ Local | ✅ Yes |
| **HTML only (browser)** | Quick test, no setup | ❌ Not needed | ❌ No |
| **Cloudflare Pages** | Public demo, static host | ❌ Not needed | ❌ No |
| **Pages + Railway/Render** | Cloud deployment, full features | ✅ Cloud | ✅ Yes |

### Why Python can't run inside the browser

A common question: can the Python backend run *inside* the browser when the page loads?

Short answer: **not for this project's requirements.**

- **Pyodide / PyScript** compile Python to WebAssembly and can run in browsers, but `pandas-ta` depends on a C extension (TA-Lib) that isn't compiled for Wasm, and browsers can't spawn subprocesses — which the TradingView MCP server requires.
- **The MCP server** (`uvx tradingview-mcp`) is a stdio subprocess. No browser technology can spawn local processes.
- **Firebase Admin SDK** uses gRPC and local credentials — not compatible with the browser environment.

For a true "open page and everything runs" Windows desktop experience, the right path is an **Electron app** that bundles the Python backend as a sidecar — the user gets one `.exe`, no visible Python window. See `DESIGN.md` for details.

---

## Security Notes

- API keys travel only in memory as `X-OpenAI-Key` headers over TLS
- Backend creates `AsyncOpenAI(api_key=...)` ephemerally per request, discarded immediately after
- One-click wipe in settings clears `localStorage` + `IndexedDB` without touching Firestore
- Look-ahead bias prevention: backtests process bars sequentially (`for i in range(50, len(bars))`) and never reference future bars

---

## Git Workflow

### Branch structure

| Branch | Purpose |
|:--|:--|
| `master` | Stable, deployable code only |
| `develop` | Integration branch for new work |
| `feature/<name>` | Individual features, branched from `develop` |
| `fix/<name>` | Bug fixes, branched from `develop` (or `master` for hotfixes) |

### Push to GitHub

```bash
# 1. Create a new repo on github.com (do NOT initialize with README)

# 2. Add the remote
git remote add origin https://github.com/YOUR_USERNAME/quantpulse-ai.git

# 3. Push both branches
git push -u origin master
git push -u origin develop
```

### Daily workflow

```bash
# Start a new feature
git checkout develop
git checkout -b feature/electron-wrapper

# Work, then commit
git add .
git commit -m "feat: add Electron wrapper for desktop distribution"

# Merge back to develop when done
git checkout develop
git merge feature/electron-wrapper
git push origin develop
```

### What is NOT committed (see `.gitignore`)

| Path | Reason |
|:--|:--|
| `backend/.venv/` | Python virtual environment (recreated by launcher) |
| `backend/.env` | Contains local config values (use `.env.example` as template) |
| `backend/serviceAccountKey.json` | Firebase credentials — **never commit** |
| `test_install.ps1` | Scratch test script |
| `__pycache__/` | Python bytecode cache |
| `.DS_Store`, `Thumbs.db` | OS-generated files |
