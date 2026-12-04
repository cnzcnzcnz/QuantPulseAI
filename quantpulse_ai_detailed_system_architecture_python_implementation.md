# QuantPulse AI — Detailed System Architecture & Implementation Specification

## 1. Executive Summary & Core Architecture

**QuantPulse AI** is a Bring-Your-Own-Key (BYOK) quantitative equity and commodity intelligence web platform. It combines deterministic technical analysis, fundamental valuation screening, multi-source social sentiment (X/Twitter, Meta Threads, financial press), historical strategy backtesting, and live forward paper trading.

### Core Architectural Principles

1. **Strict Local AI Privacy & Zero Cloud AI Bloat:**
   * All OpenAI API keys (`OPENAI_API_KEY`), selectable model configurations (`analyst_model`, `scraper_model`, `reasoning_effort`), scraped social chatter, and LLM-generated analyses reside **strictly on the user's local device** (`localStorage` and `IndexedDB`).
   * Zero AI credentials, prompts, or text outputs are stored in Firebase Firestore.

2. **Deterministic Math + Probabilistic AI:**
   * Technical indicators (`EMA`, `RSI`, `ATR`, `Relative Volume`), Stage-1 technical screening, and historical trade simulations execute deterministically in Python/JavaScript.
   * OpenAI models are invoked strictly for multi-source catalyst verification, fundamental-to-social divergence analysis, and drawdown diagnostics.

3. **Cloud Persistence for Objective Quantitative State Only:**
   * **Firebase Firestore** stores only lightweight, structured quantitative documents (`screener_presets`, `backtests` summary KPIs, and `forward_trades` paper-trading ledger entries).

---

## 2. End-to-End System Topology

```
+-----------------------------------------------------------------------------------+
|                        BROWSER CLIENT (index.html / React UI)                     |
|                                                                                   |
|  +---------------------------+   +---------------------------------------------+  |
|  |   TradingView Lightweight |   |          Local-First AI Storage             |  |
|  |        Charts v5          |   |  - localStorage: BYOK Key & Model Presets   |  |
|  |  (Candles, EMA, Volume)   |   |  - IndexedDB: AI Reports, Social Catalysts  |  |
|  +---------------------------+   +---------------------------------------------+  |
+-------------------|-------------------------------------|-------------------------+
                    |                                     |
       Objective Quant State                 Stateless AI & MCP Requests
       (No AI Keys or Text)                  (X-OpenAI-Key + Model Headers)
                    v                                     v
+-----------------------------------+   +-------------------------------------------+
|        FIREBASE FIRESTORE         |   |      PYTHON FASTAPI MCP BRIDGE            |
|                                   |   |          (backend/server.py)              |
|  - screener_presets/{id}          |   |                                           |
|  - backtests/{id}                 |   |  +-------------------------------------+  |
|  - forward_trades/{id}            |   |  | Community TradingView MCP Server    |  |
+-----------------------------------+   |  | (uvx --from tradingview-mcp-server) |  |
                                        |  +-------------------------------------+  |
                                        |  +-------------------------------------+  |
                                        |  | Deterministic Quant Engine          |  |
                                        |  | (pandas, pandas-ta, vectorbt)       |  |
                                        |  +-------------------------------------+  |
                                        |  +-------------------------------------+  |
                                        |  | Multi-Source Social & News Layer    |  |
                                        |  | (X/Threads API + OpenAI web_search) |  |
                                        |  +-------------------------------------+  |
                                        +-------------------------------------------+
```

---

## 3. Data Storage Split & Schema Specification

### 3.1 Local Device Storage (Zero Cloud Footprint)

#### A. `localStorage` (`quantpulse_ai_settings`)
Persists small user settings needed to attach HTTP headers on each API call:
```json
{
  "apiKey": "sk-proj-...",
  "analystModel": "gpt-6.2-sol",
  "scraperModel": "gpt-6-luna",
  "reasoningEffort": "medium",
  "executionMode": "BACKEND",
  "backendUrl": "http://localhost:8000",
  "firebaseConfigRaw": "{...}"
}
```

#### B. `IndexedDB` (`quantpulse_local_ai` -> `ai_reports` Object Store)
Persists full AI analyses, X/Threads catalyst feeds, and drawdown audits locally, linked to Firestore records via shared deterministic `id` keys.
* **Primary Key (`keyPath`):** `id` (e.g., `ft_IDXBBCA_m4x91`, `bt_COMEXGC1_99a1`)
* **Fields:**
  * `id` (`string`): Matches the Firestore `forward_trades` or `backtests` document ID.
  * `type` (`enum`): `'DUAL_ANALYSIS' | 'SCREENER_SCAN' | 'BACKTEST_AUDIT' | 'FORWARD_TRADE_THESIS'`
  * `ticker` (`string`): Exchange-prefixed symbol (`IDX:BBCA`, `COMEX:GC1!`).
  * `model` (`string`): OpenAI model ID that generated the output.
  * `summaryHtml` (`string`): Rendered analytical synthesis and catalyst breakdown.
  * `socialScore` (`number`): Net sentiment score (`-1.0` to `+1.0`).
  * `updatedAt` (`ISO-8601 string`): Local persistence timestamp.

### 3.2 Cloud Storage: Firebase Firestore (Objective Quant Data Only)

To respect Firestore's **1 MiB document size ceiling** and **40,000 index-entry cap**, only compact objective structures are written to Firestore.

| Collection | Document Fields | Purpose |
| :--- | :--- | :--- |
| **`screener_presets/{id}`** | `id`, `market` (`ALL` \| `IDX` \| `COMMODITY`), `rsiMin`, `rsiMax`, `trend`, `minRelVol`, `created_at` | Saves reusable Stage-1 technical filter rules across sessions. |
| **`backtests/{id}`** | `id`, `ticker`, `winRate`, `profitFactor`, `maxDrawdown`, `netReturn`, `totalTrades`, `params{}`, `created_at` | Stores objective simulation KPIs without bloated tick arrays or AI text. |
| **`forward_trades/{id}`** | `id`, `ticker`, `entry_price`, `current_price`, `stop_loss`, `take_profit`, `status` (`OPEN` \| `CLOSED_TP` \| `CLOSED_SL` \| `CLOSED_MANUAL`), `opened_at` | Live paper-trading ledger updated on market ticks. |

---

## 4. Python Backend Implementation (`FastAPI` + Community TradingView MCP + Firestore)

Because web browsers cannot directly spawn local `stdio` MCP processes or hide cross-origin requests, the Python backend acts as a **stateless AI/MCP bridge** while syncing **only objective trade/backtest records** to Firestore.

### 4.1 Environment Setup & Dependencies

```bash
# 1. Install uv (manages community tradingview-mcp-server isolated environment)
curl -LsSf https://astral.sh/uv/install.sh | sh

# 2. Create backend environment
mkdir quantpulse-backend && cd quantpulse-backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate

# 3. Install Python packages
pip install fastapi uvicorn pydantic pandas pandas-ta yfinance openai openai-agents firebase-admin
```

### 4.2 Complete Python Server (`server.py`)

```python
import os
import json
from datetime import datetime, timezone
from typing import List, Optional, Dict, Any

import pandas as pd
import pandas_ta as ta
import firebase_admin
from firebase_admin import credentials, firestore
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from openai import AsyncOpenAI
from agents import Agent, Runner, OpenAIChatCompletionsModel
from agents.mcp import MCPServerStdio

# ---------------------------------------------------------------------------
# 1. Firebase Firestore Initialization (Objective Quant State Only)
# ---------------------------------------------------------------------------
db = None
service_account_path = os.getenv("FIREBASE_SERVICE_ACCOUNT", "serviceAccountKey.json")
if os.path.exists(service_account_path):
    cred = credentials.Certificate(service_account_path)
    firebase_admin.initialize_app(cred)
    db = firestore.client()

# ---------------------------------------------------------------------------
# 2. FastAPI App & CORS Configuration
# ---------------------------------------------------------------------------
app = FastAPI(title="QuantPulse AI — MCP & Quant Bridge", version="2.6.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restrict to your production domain in deployment
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# 3. Pydantic Request / Response Models
# ---------------------------------------------------------------------------
class OHLCVBar(BaseModel):
    time: str
    open: float
    high: float
    low: float
    close: float
    volume: float = 0.0

class DualAnalysisRequest(BaseModel):
    ticker: str
    bars: Optional[List[OHLCVBar]] = None
    uploaded_fundamentals: Optional[Dict[str, Any]] = None
    custom_prompt: Optional[str] = None

class ScreenerRequest(BaseModel):
    exchange: str = "IDX"  # e.g., IDX, NASDAQ, COMEX, NYMEX
    rsi_min: float = 35.0
    rsi_max: float = 75.0
    require_bullish_ema: bool = True
    min_roe: float = 10.0

class ForwardTradeRequest(BaseModel):
    ticker: str
    entry_price: float
    stop_loss: float
    take_profit: float
    metrics_snapshot: Dict[str, Any] = Field(default_factory=dict)

# ---------------------------------------------------------------------------
# 4. Deterministic Technical Indicator Calculator (pandas-ta)
# ---------------------------------------------------------------------------
def compute_deterministic_indicators(bars: List[OHLCVBar]) -> Dict[str, Any]:
    df = pd.DataFrame([b.model_dump() for b in bars])
    df["EMA_20"] = ta.ema(df["close"], length=20)
    df["EMA_50"] = ta.ema(df["close"], length=50)
    df["RSI_14"] = ta.rsi(df["close"], length=14)
    df["ATR_14"] = ta.atr(df["high"], df["low"], df["close"], length=14)

    avg_vol_20 = df["volume"].tail(20).mean() or 1.0
    rel_vol = float(df["volume"].iloc[-1] / avg_vol_20)

    latest = df.iloc[-1]
    return {
        "close": round(float(latest["close"]), 4),
        "ema_20": round(float(latest["EMA_20"]), 4) if pd.notna(latest["EMA_20"]) else None,
        "ema_50": round(float(latest["EMA_50"]), 4) if pd.notna(latest["EMA_50"]) else None,
        "rsi_14": round(float(latest["RSI_14"]), 2) if pd.notna(latest["RSI_14"]) else None,
        "atr_14": round(float(latest["ATR_14"]), 4) if pd.notna(latest["ATR_14"]) else None,
        "rel_vol": round(rel_vol, 2),
        "trend": "BULLISH" if (latest["EMA_20"] > latest["EMA_50"]) else "BEARISH",
    }

# ---------------------------------------------------------------------------
# 5. Helper: Spawn Community TradingView MCP + OpenAI Agent
# ---------------------------------------------------------------------------
def get_tv_mcp_server() -> MCPServerStdio:
    """
    Spawns the open-source community TradingView MCP server (`atilaahmettaner/tradingview-mcp`)
    installed from PyPI via `uvx`.
    """
    return MCPServerStdio(
        params={
            "command": "uvx",
            "args": ["--from", "tradingview-mcp-server", "tradingview-mcp"],
        },
        client_session_timeout_seconds=60,
    )

# ---------------------------------------------------------------------------
# 6. API Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/models")
async def discover_user_models(x_openai_key: str = Header(..., alias="X-OpenAI-Key")):
    """Dynamically fetches available models for the user's BYOK key without storing the key."""
    if not x_openai_key.startswith("sk-"):
        raise HTTPException(status_code=400, detail="Invalid OpenAI API key format")

    client = AsyncOpenAI(api_key=x_openai_key)
    try:
        models_page = await client.models.list()
        ids = sorted([
            m.id for m in models_page.data
            if m.id.startswith(("gpt-", "o3", "o4"))
        ])
        return {"models": ids}
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"OpenAI authentication failed: {exc}")

@app.post("/api/analyze")
async def run_dual_analysis(
    req: DualAnalysisRequest,
    x_openai_key: str = Header(..., alias="X-OpenAI-Key"),
    x_analyst_model: str = Header("gpt-6.2-sol", alias="X-Analyst-Model"),
    x_scraper_model: str = Header("gpt-6-luna", alias="X-Scraper-Model"),
):
    """
    1. Computes deterministic indicators if custom bars are uploaded.
    2. Uses fast scraper model + web search to gather X, Threads, and news catalysts.
    3. Connects Analyst model to Community TradingView MCP for live TA/fundamentals.
    4. Returns AI synthesis directly to client for local IndexedDB storage (NOT Firestore).
    """
    if not x_openai_key.startswith("sk-"):
        raise HTTPException(status_code=400, detail="Missing or invalid X-OpenAI-Key header")

    user_client = AsyncOpenAI(api_key=x_openai_key)
    computed_ta = compute_deterministic_indicators(req.bars) if req.bars and len(req.bars) >= 20 else {}

    # Step A: Fast social & underground news gathering (X, Threads, financial news)
    social_resp = await user_client.responses.create(
        model=x_scraper_model,
        tools=[{"type": "web_search"}],
        input=(
            f"Search recent X (site:x.com), Threads (site:threads.net), and financial news "
            f"for {req.ticker}. Extract concrete catalysts, rumors, supply/demand chatter, "
            f"and filter out bot spam. Return a concise bulleted summary and net sentiment (-1.0 to +1.0)."
        ),
    )
    social_intel = social_resp.output_text

    # Step B: Deep Technical + Fundamental synthesis via Community TradingView MCP
    async with get_tv_mcp_server() as tv_mcp:
        analyst_agent = Agent(
            name="QuantPulseAnalyst",
            model=OpenAIChatCompletionsModel(
                model=x_analyst_model,
                openai_client=user_client,
            ),
            instructions=(
                "You are an institutional quantitative equity and commodity analyst. "
                "Use the TradingView MCP tools to verify live technical indicators, "
                "support/resistance, and fundamental ratios (ROE, P/E, Debt/Equity). "
                "Cross-check those metrics against the provided social/news intelligence."
            ),
            mcp_servers=[tv_mcp],
        )

        prompt = (
            f"Asset: {req.ticker}\n"
            f"Uploaded Deterministic TA: {json.dumps(computed_ta)}\n"
            f"Uploaded Fundamentals: {json.dumps(req.uploaded_fundamentals or {})}\n"
            f"Social & Underground News Intel:\n{social_intel}\n\n"
            f"Additional User Instructions: {req.custom_prompt or 'Provide Technical Verdict, Fundamental Health, Catalyst Verification, and ATR Risk Plan.'}"
        )

        result = await Runner.run(analyst_agent, prompt)

    # Return response to browser; browser persists AI output strictly in IndexedDB
    return {
        "ticker": req.ticker,
        "computed_ta": computed_ta,
        "social_intel": social_intel,
        "analysis": result.final_output,
        "models_used": {"scraper": x_scraper_model, "analyst": x_analyst_model},
    }

@app.post("/api/screener")
async def run_two_stage_screener(
    req: ScreenerRequest,
    x_openai_key: str = Header(..., alias="X-OpenAI-Key"),
    x_analyst_model: str = Header("gpt-6.2-sol", alias="X-Analyst-Model"),
):
    """
    Stage 1: Queries TradingView MCP screener for technical criteria.
    Stage 2: Enriches matched tickers with fundamentals + X/Threads catalyst checks.
    """
    if not x_openai_key.startswith("sk-"):
        raise HTTPException(status_code=400, detail="Missing or invalid X-OpenAI-Key header")

    user_client = AsyncOpenAI(api_key=x_openai_key)

    async with get_tv_mcp_server() as tv_mcp:
        screener_agent = Agent(
            name="TwoStageScreener",
            model=OpenAIChatCompletionsModel(
                model=x_analyst_model,
                openai_client=user_client,
            ),
            instructions=(
                "Execute a two-stage market screen using TradingView MCP tools:\n"
                "Stage 1: Screen the requested exchange for tickers matching the RSI and EMA trend rules.\n"
                "Stage 2: For top technical matches, evaluate ROE, P/E, and search recent X/Threads catalysts.\n"
                "Return a structured JSON array of top matches."
            ),
            mcp_servers=[tv_mcp],
        )

        query = (
            f"Screen exchange {req.exchange} where RSI(14) is between {req.rsi_min} and {req.rsi_max}, "
            f"bullish EMA alignment={req.require_bullish_ema}, and minimum ROE >= {req.min_roe}%."
        )
        result = await Runner.run(screener_agent, query)
        return {"screener_output": result.final_output}

@app.post("/api/forward-trades/open")
async def open_forward_paper_trade(
    req: ForwardTradeRequest,
    x_openai_key: str = Header(..., alias="X-OpenAI-Key"),
    x_analyst_model: str = Header("gpt-6.2-sol", alias="X-Analyst-Model"),
):
    """
    1. Generates a concise AI entry thesis in memory.
    2. Writes ONLY objective trade parameters to Firestore `forward_trades`.
    3. Returns `trade_id` + `ai_thesis` so the frontend saves `ai_thesis` locally in IndexedDB.
    """
    if not x_openai_key.startswith("sk-"):
        raise HTTPException(status_code=400, detail="Missing or invalid X-OpenAI-Key header")

    user_client = AsyncOpenAI(api_key=x_openai_key)
    thesis_resp = await user_client.responses.create(
        model=x_analyst_model,
        input=(
            f"Summarize the quantitative entry thesis and key invalidation risks for {req.ticker} "
            f"at Entry={req.entry_price}, SL={req.stop_loss}, TP={req.take_profit}. "
            f"Metrics: {json.dumps(req.metrics_snapshot)}"
        ),
    )

    trade_id = f"ft_{req.ticker.replace(':', '')}_{int(datetime.now(timezone.utc).timestamp())}"
    objective_trade_doc = {
        "id": trade_id,
        "ticker": req.ticker,
        "entry_price": req.entry_price,
        "current_price": req.entry_price,
        "stop_loss": req.stop_loss,
        "take_profit": req.take_profit,
        "status": "OPEN",
        "opened_at": datetime.now(timezone.utc).isoformat(),
    }

    # Write ONLY objective trade numbers to Firestore (zero AI text or keys)
    if db is not None:
        db.collection("forward_trades").document(trade_id).set(objective_trade_doc)

    return {
        "trade": objective_trade_doc,
        "ai_thesis": thesis_resp.output_text,  # Client persists this in IndexedDB under `id=trade_id`
    }
```

### 4.3 Running the Backend

```bash
uvicorn server:app --reload --port 8000
```

Once running, open `index.html`, click **AI & Backend Settings**, set **Routing Mode** to `FastAPI + Community TV MCP Backend` (`http://localhost:8000`), enter your `sk-...` OpenAI API key, and run any analysis or screener query.

---

## 5. Security & Look-Ahead Bias Guardrails

1. **Zero Server-Side Key Persistence:** Interactive requests transmit `X-OpenAI-Key` over TLS in memory and discard the `AsyncOpenAI` client immediately upon completion.
2. **One-Click Local Wipe:** Clearing local storage in the UI deletes both `localStorage` (`quantpulse_ai_settings`) and `IndexedDB` (`quantpulse_local_ai`) without affecting objective Firestore trade records.
3. **Look-Ahead Bias Isolation:** Historical backtests execute strictly on historical OHLCV bars and point-in-time thresholds, whereas live X/Threads social scraping is restricted to current Dual Analysis, Stage-2 Screening, and Forward Paper-Trading entries.