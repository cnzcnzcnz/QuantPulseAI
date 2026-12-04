# QuantPulse AI — System Design & Architecture

## Overview

QuantPulse AI is a **local-first quantitative market intelligence terminal** that combines three analysis pillars:
1. **Deterministic technical analysis** (EMA, RSI, ATR, Relative Volume)
2. **Hard fundamental screening** (ROE, P/E, D/E ratios)
3. **Underground social sentiment** (X/Twitter, Threads, financial press)

The project enforces a **strict storage layer split** to protect user privacy: AI keys and LLM outputs never leave the device, while compact objective quantitative data can optionally sync via Firestore.

---

## Architecture Principles

### 1. Local-First AI Privacy (Zero Cloud Leakage)

```
┌─────────────────────────────────────────────────────────────────┐
│ Browser (User's Device)                                          │
│                                                                  │
│  localStorage                       IndexedDB                    │
│  ┌────────────────────┐             ┌──────────────────────┐    │
│  │ • OpenAI API key   │             │ • AI analysis reports │    │
│  │ • Model selection  │             │ • Social feed snaps   │    │
│  │ • Backend URL      │             │ • Trade theses        │    │
│  │ • Routing mode     │             │ • Drawdown audits     │    │
│  └────────────────────┘             └──────────────────────┘    │
│         ▲                                      ▲                 │
│         │                                      │                 │
│         └──────── NEVER SENT TO CLOUD ────────┘                 │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘

                                ▼
                                
┌─────────────────────────────────────────────────────────────────┐
│ Firestore (Optional Cloud Sync)                                 │
│                                                                  │
│  • Screener presets (RSI/EMA filter rules)                      │
│  • Backtest KPIs (win rate, profit factor, max drawdown)        │
│  • Forward trades (entry_price, stop_loss, status)              │
│                                                                  │
│  ✅ Objective numbers only — ZERO AI text or keys               │
└─────────────────────────────────────────────────────────────────┘
```

**Key constraint:** OpenAI API keys, model configurations, LLM-generated text, and social scrape results are **NEVER** written to Firestore. This separation is enforced architecturally:
- Frontend stores AI data in `IndexedDB` and settings in `localStorage`
- Backend returns AI output directly to the client for local persistence
- Firestore repository only accepts objective numeric/enum fields

---

### 2. Deterministic Math + Probabilistic AI

**Deterministic layer (zero AI tokens):**
- Technical indicators: EMA(20/50), RSI(14), ATR(14), Relative Volume
- Backtest simulation: bar-by-bar strategy execution with look-ahead bias guards
- Stage-1 screener filters: RSI range, EMA trend alignment, volume thresholds

**Probabilistic AI layer (BYOK):**
- Social catalyst scraping (OpenAI web_search tool → X, Threads, news)
- Technical + fundamental + social synthesis (GPT-4o / GPT-6.x models)
- Drawdown diagnostics and parameter sensitivity audits

The app works **fully offline** in deterministic fallback mode without an API key.

---

### 3. Three-Tier AI Routing

```
User clicks "Run AI Dual Analysis"
            │
            ├─ Mode: BACKEND ──────────────────────────────────────
            │   Browser → FastAPI (localhost:8000)
            │   ├── pandas-ta: server-side indicators
            │   ├── OpenAI Agents SDK + TradingView MCP
            │   └── Social scraping (OpenAI web_search)
            │
            ├─ Mode: DIRECT ───────────────────────────────────────
            │   Browser → api.openai.com (chat/completions)
            │   User's key sent in Authorization header
            │   No backend dependency
            │
            └─ Mode: FALLBACK (no key / API error) ────────────────
                Pure deterministic synthesis
                EMA trend verdict + RSI zones + ATR risk plan
                Zero AI tokens consumed
```

Users select the routing mode in **AI & Backend Settings**. The app auto-falls back to deterministic mode if the OpenAI call fails.

---

## Component Diagram

```
┌──────────────────────────────────────────────────────────────────────────┐
│                                                                          │
│                       BROWSER (index.html)                               │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────┐    │
│  │  UI Layer (Tailwind CSS + Vanilla JS)                          │    │
│  │                                                                  │    │
│  │  • 4 Tabs: Analyzer | Screener | Backtest | Archive            │    │
│  │  • TradingView Lightweight Charts v5                           │    │
│  │  • Settings modal (BYOK key input, model selection)            │    │
│  └────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────┐    │
│  │  Business Logic Modules (frontend/js/*.js)                     │    │
│  │                                                                  │    │
│  │  • indicators.js       → EMA/RSI/ATR/RelVol math               │    │
│  │  • backtest.js         → Bar-by-bar simulation engine          │    │
│  │  • ai-client.js        → AI routing (3-tier)                   │    │
│  │  • storage.js          → localStorage + IndexedDB              │    │
│  │  • firestore-repo.js   → Firestore + local emulator           │    │
│  │  • charts.js           → TradingView chart helpers             │    │
│  │  • market-data.js      → Pre-seeded OHLCV universe             │    │
│  └────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────┐    │
│  │  Storage APIs                                                   │    │
│  │                                                                  │    │
│  │  • localStorage: quantpulse_ai_settings                         │    │
│  │  • IndexedDB: quantpulse_local_ai (ai_reports object store)    │    │
│  │  • Firebase JS SDK v10 (compat): firestore()                   │    │
│  └────────────────────────────────────────────────────────────────┘    │
│                                                                          │
└───────────────────────────┬──────────────────────────────────────────────┘
                            │
                            │ HTTP (fetch)
                            │ POST /api/analyze
                            │ X-OpenAI-Key: sk-...
                            │
┌───────────────────────────▼──────────────────────────────────────────────┐
│                                                                          │
│                   PYTHON BACKEND (FastAPI)                               │
│                       localhost:8000                                     │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────┐    │
│  │  API Layer (server.py)                                          │    │
│  │                                                                  │    │
│  │  GET  /                 → Health check                          │    │
│  │  GET  /api/models       → Fetch available models for key       │    │
│  │  POST /api/analyze      → Dual analysis (TA + social + MCP)    │    │
│  │  POST /api/screener     → Two-stage screener                   │    │
│  │  POST /api/forward-trades/open → Open paper trade             │    │
│  │  GET  /api/forward-trades → List trades                        │    │
│  └────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────┐    │
│  │  Service Layer (backend/services/*.py)                          │    │
│  │                                                                  │    │
│  │  • ai_service.py       → OpenAI calls (ephemeral key usage)    │    │
│  │  • mcp_bridge.py       → Community TradingView MCP spawn       │    │
│  │  • indicators.py       → pandas-ta (server-side TA)            │    │
│  │  • firestore_repo.py   → Firestore write (objective data)      │    │
│  └────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────┐    │
│  │  External Dependencies                                          │    │
│  │                                                                  │    │
│  │  • OpenAI Python SDK    → chat.completions, responses.create   │    │
│  │  • OpenAI Agents SDK    → Agent, Runner, MCP integration       │    │
│  │  • Firebase Admin SDK   → firestore.client()                   │    │
│  │  • pandas + pandas-ta   → EMA/RSI/ATR computation              │    │
│  │  • uvx tradingview-mcp  → Subprocess spawn (MCP stdio)         │    │
│  └────────────────────────────────────────────────────────────────┘    │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## Storage Layer Deep-Dive

### localStorage (< 10 MB, synchronous)

**Key:** `quantpulse_ai_settings`

**Schema:**
```json
{
  "apiKey": "sk-proj-...",              // OpenAI BYOK key
  "analystModel": "gpt-6.2-sol",        // Model for deep analysis
  "scraperModel": "gpt-6-luna",         // Fast scraper model
  "reasoningEffort": "medium",          // low | medium | high
  "executionMode": "DIRECT",            // DIRECT | BACKEND
  "backendUrl": "http://localhost:8000",
  "firebaseConfigRaw": "{...}"          // Firebase web config JSON (optional)
}
```

---

### IndexedDB (quota ~50% of disk, asynchronous)

**Database:** `quantpulse_local_ai`  
**Object Store:** `ai_reports`  
**Primary Key:** `id` (keyPath)

**Schema:**
```typescript
interface AIReport {
  id: string;                     // Matches Firestore doc ID for trades/backtests
  type: 'DUAL_ANALYSIS' | 'SCREENER_SCAN' | 'BACKTEST_AUDIT' | 'FORWARD_TRADE_THESIS';
  ticker: string;                 // e.g., 'IDX:BBCA', 'COMEX:GC1!'
  model: string;                  // OpenAI model that generated this
  summaryHtml: string;            // Full LLM output (rendered HTML)
  socialScore: number;            // -1.0 to +1.0 sentiment
  updatedAt: string;              // ISO-8601 timestamp
}
```

**Example record:**
```json
{
  "id": "dual_IDXBBCA_1735822341",
  "type": "DUAL_ANALYSIS",
  "ticker": "IDX:BBCA",
  "model": "gpt-6.2-sol",
  "summaryHtml": "<div>...</div>",
  "socialScore": 0.68,
  "updatedAt": "2027-01-02T14:32:21.000Z"
}
```

---

### Firestore (1 MiB doc limit, 40k index limit)

**Collections:**

| Collection | Document Structure | Purpose |
|:--|:--|:--|
| `screener_presets/{id}` | `{ id, market, rsiMin, rsiMax, trend, minRelVol, created_at }` | Reusable Stage-1 technical filter rules |
| `backtests/{id}` | `{ id, ticker, winRate, profitFactor, maxDrawdown, netReturn, totalTrades, params{}, created_at }` | Objective backtest KPIs (NO tick arrays or AI text) |
| `forward_trades/{id}` | `{ id, ticker, entry_price, current_price, stop_loss, take_profit, status, opened_at }` | Live paper trade ledger (prices and status only) |

**What's NOT in Firestore:**
- ❌ OpenAI API keys
- ❌ AI-generated analysis text
- ❌ Social feed snapshots
- ❌ Trade thesis text
- ❌ Drawdown audit reports
- ❌ OHLCV bar arrays (too large)

---

## Security & Privacy Model

### BYOK (Bring-Your-Own-Key) Pattern

**Browser → Backend flow:**
1. User enters `sk-proj-...` key in settings → stored in `localStorage`
2. User clicks "Run AI Dual Analysis"
3. Browser sends `POST /api/analyze` with `X-OpenAI-Key: sk-proj-...` header
4. Backend receives header → creates `AsyncOpenAI(api_key=header_value)`
5. Backend calls OpenAI API
6. Backend returns AI output to browser
7. Backend **discards** the `AsyncOpenAI` client immediately
8. Browser saves AI output to `IndexedDB`

**Zero server-side key persistence.** The key exists in memory only during the HTTP request lifecycle.

---

### Look-Ahead Bias Prevention

**Backtest engine guardrail:**
```python
# Correct: processes bars sequentially
for i in range(50, len(bars)):  # Skip first 50 for EMA(50) warmup
    bar = bars[i]
    indicators = compute_indicators(bars[:i+1])  # Only historical data
    # Entry/exit logic uses bars[0:i+1] only — no future data
```

**Social scraping isolation:**
- Historical backtests: use only point-in-time OHLCV bars and static fundamentals
- Live analysis: scrapes current X/Threads chatter (not injected into historical sims)
- Forward trades: use live social data at entry time (stored in IndexedDB, not Firestore)

---

## Deployment Topologies

### 1. Windows Desktop (2-Click Launcher) ✅ Current

```
User double-clicks Launch QuantPulse.bat
  ├── PowerShell launcher.ps1 runs
  │   ├── Checks Python 3.11+
  │   ├── Creates .venv if missing
  │   ├── Installs dependencies (first run only)
  │   ├── Installs uv + tradingview-mcp-server
  │   └── Starts FastAPI backend (new window)
  │
  └── Opens quantpulse_ai...html in browser
```

---

### 2. Cloudflare Pages (HTML Only, No Backend)

```
Cloudflare Pages
└── Static HTML deployment
    ├── Works immediately in DIRECT mode (browser → api.openai.com)
    ├── All indicators computed in browser JS
    ├── localStorage + IndexedDB for AI storage
    └── Firebase JS SDK for optional Firestore sync
```

**What doesn't work:**
- ❌ Community TradingView MCP (needs subprocess spawning)
- ❌ pandas-ta server-side indicators (no Python in Workers)

---

### 3. Full Stack (HTML + Backend Separated)

```
Frontend: Cloudflare Pages (or any static host)
Backend:  Railway / Render / Fly.io / VPS

User accesses https://quantpulse.pages.dev
  ├── Sets Backend URL in settings: https://quantpulse-backend.railway.app
  └── All AI requests route through Railway backend
      ├── FastAPI with pandas-ta + MCP
      └── CORS_ORIGINS=https://quantpulse.pages.dev
```

---

### 4. Electron Desktop App (Future)

```
QuantPulse.exe (single executable)
├── Electron shell (Chromium + Node.js)
├── Python backend bundled as subprocess
└── Opens HTML in embedded Chromium window
```

**Benefits:**
- ✅ Single `.exe` file
- ✅ No visible Python window
- ✅ Full MCP features
- ❌ Large bundle size (~150 MB)

---

## Technology Stack

### Frontend
- **UI Framework:** Vanilla JavaScript (no React/Vue/Angular)
- **Styling:** TailwindCSS v3 (CDN)
- **Charts:** TradingView Lightweight Charts v5
- **State Management:** None (direct DOM manipulation)
- **Storage:** localStorage + IndexedDB + Firebase JS SDK v10 Compat

### Backend
- **Web Framework:** FastAPI 0.115+
- **Server:** Uvicorn (ASGI)
- **Validation:** Pydantic v2
- **Quantitative:** pandas 2.2+, pandas-ta 0.3+, numpy 2.1+
- **AI:** openai 1.54+, openai-agents 0.1+
- **MCP:** Community TradingView MCP (tradingview-mcp-server via uvx)
- **Database:** firebase-admin 6.5+ (Firestore)

### DevOps
- **Windows Launcher:** PowerShell + .bat wrapper
- **Package Management:** pip + venv (Python), uv (MCP server)
- **Configuration:** pydantic-settings + .env
- **CORS:** FastAPI CORSMiddleware

---

## Future Enhancements

### Short-Term
1. **Real TradingView MCP queries** in `/api/screener` endpoint
2. **Server-side backtesting** with pandas (offload heavy computation from browser)
3. **Redis caching** for social scrape results (avoid re-fetching same tickers)
4. **WebSocket support** for live paper trade price updates (replace polling)

### Medium-Term
1. **Electron desktop app** (single-file distribution)
2. **React refactor** using extracted `frontend/js/*.js` modules
3. **pytest suite** for backend (unit + integration tests)
4. **Playwright E2E tests** for browser UI

### Long-Term
1. **Multi-user support** with Firebase Authentication
2. **Shared watchlists** (Firestore subcollections)
3. **Custom indicator library** (user-uploaded Python/JS functions)
4. **Alert system** (price breakouts, RSI crosses, social sentiment spikes)

---

## Questions & Contact

For architecture questions, see:
- `README.md` — API reference
- `QUICKSTART.md` — 5-minute setup
- `DEPLOY.md` — Launcher guide
- `IMPLEMENTATION_COMPLETE.md` — Full build summary

All documentation is in the project root.
