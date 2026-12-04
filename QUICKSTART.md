# QuantPulse AI — 5-Minute Quick Start Guide

## 🎯 Easiest Path: 2-Click Launcher (Windows)

**Double-click `Launch QuantPulse.bat` → Backend + Browser open automatically.**

1. Navigate to the QuantPulse folder
2. Double-click **`Launch QuantPulse.bat`**
3. Wait ~1-2 minutes on first run (installs dependencies)
4. Done! Backend starts in its own window + browser opens the app

See `DEPLOY.md` for full launcher documentation.

---

## 🚀 Alternative: Frontend Only (No Backend)

**Zero backend setup required. Works immediately in your browser.**

### Step 1: Open the app
Double-click `quantpulse_ai_quantitative_market_social_intel_terminal.html`

The app loads with 6 pre-seeded instruments:
- IDX:BBCA (Bank Central Asia)
- IDX:ANTM (Nickel/Gold Mining)
- COMEX:GC1! (Gold Futures)
- NYMEX:CL1! (WTI Oil)
- IDX:BBRI (Bank Rakyat)
- COMEX:HG1! (Copper)

### Step 2: Try it without AI (Deterministic Mode)

Click **"Run AI Dual Analysis"** immediately. The app will show:
- Technical indicators (RSI, EMA, ATR, RelVol)
- Fundamental metrics (ROE, P/E, D/E)
- Social sentiment feed (pre-seeded X/Threads cards)
- Deterministic synthesis (zero AI tokens)

This is the **fallback mode** — pure mathematical analysis.

### Step 3: Add Your OpenAI Key (Optional)

1. Click **"AI & Backend Settings"** (top-right)
2. Paste your OpenAI API key: `sk-proj-...`
3. Click **"Fetch Live Models"**
4. Select:
   - **Analyst Model**: `gpt-4o` or `gpt-6.2-sol` (if available)
   - **Scraper Model**: `gpt-4o-mini` or `gpt-6-luna`
   - **Routing Mode**: `Direct OpenAI API / Local Simulator`
5. Click **"Save Settings Locally"**

Now click **"Run AI Dual Analysis"** again. You'll get:
- Live X/Twitter & Threads catalyst scraping
- AI-synthesized technical + fundamental + social analysis
- Stored locally in IndexedDB (never Firestore)

---

## 🔥 Alternative: Manual Backend Setup

If you prefer manual control instead of the launcher:

### Windows

```powershell
# From QuantPulse folder
cd backend
.\setup.ps1
# Wait for dependencies to install (~2-3 minutes)

.\.venv\Scripts\Activate.ps1
python server.py
# Backend now running on http://localhost:8000
```

Or use the launcher: **Just double-click `Launch QuantPulse.bat` instead!**

### Linux/Mac

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn server:app --reload --port 8000
```

### Configure Frontend

1. Open the HTML file
2. Click **"AI & Backend Settings"**
3. Change **Routing Mode** to: `FastAPI + Community TV MCP Backend`
4. Backend URL: `http://localhost:8000` (default)
5. Enter your OpenAI key
6. **Save Settings Locally**

Now all AI requests will route through your local backend, giving you access to:
- Live TradingView indicator values
- Real-time screener queries
- Community MCP tools integration

---

## 📊 Try the Four Tabs

### 1. Dual Analyzer
- Upload custom CSV/JSON OHLCV data
- Compute deterministic indicators
- View TradingView chart + EMA overlays
- Read X/Threads social feed
- Run AI synthesis

### 2. Two-Stage Screener
Set filters:
- RSI range (35-75 default)
- EMA trend (bullish cross)
- Min ROE (10%)

Stage 1 (deterministic) → Stage 2 (AI enrichment)

### 3. Backtest & Forward Ledger
- Run historical strategy simulation
- View equity curve chart
- AI drawdown audit (stored locally)
- Paper trade ledger (Firestore or localStorage)

### 4. Local AI Archive
Browse all AI reports saved in IndexedDB:
- Dual analyses
- Screener scans
- Backtest audits
- Trade theses

---

## 🗂️ Data Storage — Where Things Go

| What | Where | Can I see it? |
|:--|:--|:--|
| OpenAI API key | Browser localStorage | Settings modal |
| AI reports, social feeds | Browser IndexedDB | Tab 4: Archive |
| Backtest KPIs | Firestore* or localStorage | Tab 3 |
| Paper trades | Firestore* or localStorage | Tab 3 |
| Screener presets | Firestore* or localStorage | Tab 2 |

*If you haven't configured Firebase, everything goes to localStorage emulator. Works perfectly for single-device use.

---

## 🎯 Test Drive Checklist

- [ ] Open HTML file → see 6 tickers loaded
- [ ] Click "Run AI Dual Analysis" → get deterministic synthesis
- [ ] Add OpenAI key → get live AI + social scraping
- [ ] Upload custom CSV → see your own data on chart
- [ ] Run screener → find matches in 6-instrument universe
- [ ] Execute backtest → see equity curve
- [ ] Open paper trade → see it in forward ledger
- [ ] Check "Local AI Archive" → see all stored reports
- [ ] Clear local AI storage → wipe IndexedDB + localStorage (Firestore untouched)

---

## 🛠️ Troubleshooting

**"OpenAI API error 401"**
→ Check your API key format (`sk-proj-...` or `sk-...`)

**"FastAPI bridge unreachable"**
→ Verify backend is running on port 8000: `curl http://localhost:8000/`

**"tradingview-mcp-server not found"**
→ Run `uvx --from tradingview-mcp-server tradingview-mcp --help` to verify installation

**Chart not rendering**
→ Check browser console. TradingView Lightweight Charts v5 requires CDN access.

**IndexedDB empty after refresh**
→ Check if running from `file://` protocol. Use Live Server or `http://` for best results.

---

## 🔐 Privacy & Security

- API key stored in `localStorage` only (never sent to Firestore)
- AI outputs stored in `IndexedDB` only
- One-click wipe: Settings → "Clear Local AI Storage"
- Backend receives key in `X-OpenAI-Key` header, used in memory, immediately discarded
- Look-ahead bias prevention: backtests process bars sequentially

---

## Next Steps

- **Add Firebase** for multi-device backtest/trade sync (see `README.md` → Firebase Setup)
- **Customize the market universe** by editing `frontend/js/market-data.js`
- **Modify indicators** in `frontend/js/indicators.js` or `backend/services/indicators.py`
- **Build refactored frontend** using extracted JS modules in `frontend/js/`
- **Read `DESIGN.md`** for full architecture diagrams and storage schemas

Happy quantitative trading! 📈
