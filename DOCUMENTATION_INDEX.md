# QuantPulse AI — Documentation Index

Welcome to QuantPulse AI! This guide tells you which document to read based on what you want to do.

---

## 🚀 I want to get started immediately

**Read:** `HOW_TO_USE.txt` or `DEPLOY.md`

Both explain how to use the **2-click launcher** (`Launch QuantPulse.bat`):
1. Double-click the `.bat` file
2. Wait ~2 minutes on first run (installs dependencies)
3. Backend + browser open automatically

`DEPLOY.md` has full troubleshooting if something goes wrong.

---

## 📖 I want a quick overview of the project

**Read:** `README.md`

Covers:
- Project structure (backend + frontend file layout)
- Storage architecture (what goes where: localStorage, IndexedDB, Firestore)
- Quick start options (launcher, manual setup, HTML-only)
- Backend API reference
- Deployment options (Windows desktop, Cloudflare Pages, Railway/Render)
- Why Python can't run in the browser

---

## 🏗️ I want to understand the system architecture

**Read:** `DESIGN.md`

Deep dive into:
- Architecture principles (local-first AI privacy, deterministic + probabilistic layers)
- Component diagrams (browser UI → business logic → storage → backend)
- Storage layer schemas (localStorage, IndexedDB, Firestore)
- Security model (BYOK pattern, look-ahead bias prevention)
- Deployment topologies (desktop launcher, Cloudflare Pages, full stack, Electron)
- Technology stack (FastAPI, TradingView Charts v5, pandas-ta, OpenAI Agents SDK)
- Future enhancements roadmap

---

## ⚡ I want a 5-minute setup guide

**Read:** `QUICKSTART.md`

Fastest paths to get running:
1. **2-click launcher** (Windows) — just run the `.bat`
2. **HTML-only mode** — open the HTML file, no backend needed
3. **Manual backend setup** — step-by-step PowerShell commands

Also covers:
- How to try the app without an OpenAI key (deterministic fallback mode)
- How to add your OpenAI key for live AI features
- 4-tab UI walkthrough (Analyzer, Screener, Backtest, Archive)
- Test drive checklist
- Troubleshooting common errors

---

## 🛠️ I want to troubleshoot launcher issues

**Read:** `DEPLOY.md`

Covers:
- What the launcher does (first run vs. subsequent runs)
- What you'll see (3 windows: launcher, backend, browser)
- Configuration (OpenAI key, Firebase, .env setup)
- Troubleshooting flowchart:
  - "Python not found" → Install Python 3.11+
  - "pip install failed" → Check internet connection
  - Backend errors → Port 8000 in use / missing packages / firewall
  - Browser doesn't open → Manually open HTML file
  - MCP features not working → App still works in Direct mode
- Advanced: Running backend manually without launcher

---

## 🔍 I want to understand the implementation details

**Read:** `IMPLEMENTATION_COMPLETE.md`

Build summary:
- What was built (backend modules, frontend refactor, launcher scripts)
- File count and LOC statistics
- Deployment option comparison (desktop, Cloudflare, full stack)
- Storage architecture table
- AI routing modes diagram
- Testing checklist (11 items to verify)
- Next steps for development (refactor to React, add pytest suite, etc.)

---

## 📡 I want to deploy to Cloudflare Pages

**Short answer:** Just upload the HTML file. Done.

**Longer answer (if you want the backend too):**
1. **Frontend**: Cloudflare Pages → upload `quantpulse_ai_quantitative_market_social_intel_terminal.html`
2. **Backend**: Deploy `backend/` to Railway / Render / Fly.io
3. Set `CORS_ORIGINS` in backend `.env` to your Cloudflare domain
4. Users set **Backend URL** in app settings to your Railway/Render URL

**Read:** `README.md` → Deployment Options section

**But note:** Python backend can't run on Cloudflare Pages/Workers directly because:
- Cloudflare runs V8 (JavaScript only), not CPython
- MCP server needs subprocess spawning (browsers/Workers can't do this)
- pandas-ta needs TA-Lib C extension (not compiled for WebAssembly)

---

## 🐍 Can I run Python inside the browser?

**Short answer:** Not for this project's requirements.

**Long answer:** Read `README.md` → "Why Python can't run inside the browser" section.

TL;DR:
- Pyodide/PyScript can run Python in browsers via WebAssembly
- But pandas-ta needs TA-Lib C extension (not Wasm-compiled)
- And TradingView MCP server spawns subprocesses (impossible in browsers)
- If you drop MCP features, you can use Pyodide for indicators, but the HTML already does indicators in JS natively — so no real benefit.

For true "one .exe, no Python window" desktop experience, the answer is **Electron** (bundles Python as a sidecar). See `DESIGN.md` → Deployment Topologies → Electron.

---

## 🧪 I want to modify the code

### Add a new technical indicator

**JavaScript (browser-side):**
- Edit `frontend/js/indicators.js`
- Add your formula to `computeIndicators()` function
- Returns go into the `indicators` object

**Python (backend-side):**
- Edit `backend/services/indicators.py`
- Use pandas-ta: `ta.sma(df['close'], length=10)`
- Return in `TechnicalIndicators` Pydantic model

### Change the market universe

- Edit `frontend/js/market-data.js`
- Add/remove tickers in `MARKET_UNIVERSE` object
- Each ticker needs: bars (OHLCV), fundamentals, socialScore, socialFeed

### Customize the UI

- Original HTML: `quantpulse_ai_quantitative_market_social_intel_terminal.html`
- Extracted modules: `frontend/js/*.js` (not yet integrated)
- CSS: Inline `<style>` + TailwindCSS classes

---

## 🔐 I want to understand security / privacy

**Read:** `DESIGN.md` → Security & Privacy Model

Key points:
- OpenAI keys stored in `localStorage` only (never Firestore)
- AI outputs stored in `IndexedDB` only (never Firestore)
- Firestore stores ONLY objective numbers (prices, win rates, status enums)
- Backend receives `X-OpenAI-Key` header → uses ephemerally → discards
- One-click wipe in settings clears local storage without touching Firestore

---

## 📚 All Documentation Files at a Glance

| File | Pages* | Purpose |
|:--|:--|:--|
| `HOW_TO_USE.txt` | 1 | ASCII art launcher visual guide |
| `QUICKSTART.md` | 3 | 5-minute setup (all paths) |
| `DEPLOY.md` | 4 | Launcher guide + troubleshooting |
| `README.md` | 5 | Project overview + API reference |
| `DESIGN.md` | 12 | Architecture deep-dive |
| `IMPLEMENTATION_COMPLETE.md` | 6 | Build summary + testing checklist |
| `DOCUMENTATION_INDEX.md` | 3 | This file — read-me-first guide |

*Approximate printed page count at 11pt font

---

## 🎯 Quick Decision Tree

```
START
  │
  ├─ I just want to run it
  │   └─ Read: HOW_TO_USE.txt or DEPLOY.md
  │      └─ Double-click Launch QuantPulse.bat
  │
  ├─ I want to understand what it does
  │   └─ Read: README.md (project overview)
  │      └─ Read: DESIGN.md (architecture)
  │
  ├─ I want to deploy to the cloud
  │   └─ Read: README.md → Deployment Options
  │
  ├─ I want to modify the code
  │   └─ Read: This file → "I want to modify the code" section
  │      └─ Read: DESIGN.md → Component Diagram
  │
  └─ Something broke / doesn't work
      └─ Read: DEPLOY.md → Troubleshooting
         └─ Or QUICKSTART.md → Troubleshooting
```

---

## 🆘 Still stuck?

1. **Check the launcher logs** (green ✔ and red ✘ messages tell you what failed)
2. **Check browser console** (F12 → Console tab for JS errors)
3. **Check backend window** (FastAPI logs show HTTP requests and errors)
4. **Re-read the error section** in DEPLOY.md matching your error message
5. **Delete `backend\.venv`** and re-run the launcher (clean reinstall)

---

Happy quantitative trading! 📈
