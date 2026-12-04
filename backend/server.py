"""
QuantPulse AI Backend Server
FastAPI + OpenAI Agents MCP Bridge + Firestore Repository

Zero AI Key Persistence: All OpenAI API keys are received in X-OpenAI-Key header,
used ephemerally per request, and immediately discarded.
"""
import json
from datetime import datetime, timezone
from typing import List

from fastapi import FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import settings
from models import (
    DualAnalysisRequest,
    DualAnalysisResponse,
    ScreenerRequest,
    ScreenerResponse,
    ForwardTradeRequest,
    ForwardTradeResponse,
    ModelsListResponse,
    HealthCheckResponse,
)
from services.indicators import compute_deterministic_indicators
from services.firestore_repo import QuantFirestoreRepo
from services.mcp_bridge import TradingViewMCPBridge
from services.ai_service import AIService

# ============================================================================
# Application Initialization
# ============================================================================

app = FastAPI(
    title="QuantPulse AI Backend",
    description="Stateless AI/MCP Bridge + Objective Quant State Repository",
    version="2.6.0",
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Firestore Repository (optional cloud sync)
firestore_repo = QuantFirestoreRepo(
    service_account_path=str(settings.firebase_service_account_path)
    if settings.firebase_service_account_path
    else None
)

# Initialize TradingView MCP Bridge
mcp_bridge = TradingViewMCPBridge(timeout_seconds=settings.tradingview_mcp_timeout)

# AI Service (stateless)
ai_service = AIService()


# ============================================================================
# Health & Discovery Endpoints
# ============================================================================

@app.get("/", response_model=HealthCheckResponse)
async def health_check():
    """Health check endpoint."""
    return HealthCheckResponse(
        status="ok",
        timestamp=datetime.now(timezone.utc),
        version="2.6.0"
    )


@app.get("/api/models", response_model=ModelsListResponse)
async def discover_user_models(
    x_openai_key: str = Header(..., alias="X-OpenAI-Key")
):
    """
    Dynamically fetch available models for the user's BYOK key.
    Key is NOT stored server-side.
    
    Headers:
        X-OpenAI-Key: User's OpenAI API key (sk-...)
    
    Returns:
        List of available model IDs
    
    Raises:
        HTTPException: If key is invalid or authentication fails
    """
    if not x_openai_key.startswith("sk-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid OpenAI API key format. Expected 'sk-...'."
        )
    
    try:
        models = await ai_service.fetch_available_models(x_openai_key)
        return ModelsListResponse(models=models)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"OpenAI authentication failed: {str(e)}"
        )


# ============================================================================
# Dual Analysis Endpoint
# ============================================================================

@app.post("/api/analyze", response_model=DualAnalysisResponse)
async def run_dual_analysis(
    req: DualAnalysisRequest,
    x_openai_key: str = Header(..., alias="X-OpenAI-Key"),
    x_analyst_model: str = Header(default="gpt-6.2-sol", alias="X-Analyst-Model"),
    x_scraper_model: str = Header(default="gpt-6-luna", alias="X-Scraper-Model"),
):
    """
    Run Dual Analysis: Deterministic TA + Social Scraping + TradingView MCP Synthesis.
    
    1. Computes deterministic indicators if custom bars uploaded
    2. Scrapes X/Threads/news catalysts using fast scraper model
    3. Connects analyst model to Community TradingView MCP for live TA/fundamentals
    4. Returns AI synthesis directly to client for local IndexedDB storage (NOT Firestore)
    
    Headers:
        X-OpenAI-Key: User's OpenAI API key (ephemeral, not stored)
        X-Analyst-Model: Model for deep analysis (default: gpt-6.2-sol)
        X-Scraper-Model: Model for social scraping (default: gpt-6-luna)
    
    Body:
        DualAnalysisRequest with ticker, optional bars, fundamentals, custom prompt
    
    Returns:
        DualAnalysisResponse with computed_ta, social_intel, analysis text
    """
    if not x_openai_key.startswith("sk-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing or invalid X-OpenAI-Key header"
        )
    
    # Step 1: Compute deterministic indicators if bars provided
    computed_ta = None
    if req.bars and len(req.bars) >= 20:
        try:
            computed_ta = compute_deterministic_indicators(req.bars)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Failed to compute indicators: {str(e)}"
            )
    
    # Step 2: Fast social & underground news gathering
    social_data = await ai_service.scrape_social_intel(
        api_key=x_openai_key,
        model=x_scraper_model,
        ticker=req.ticker
    )
    
    # Step 3: Deep Technical + Fundamental synthesis via Community TradingView MCP
    prompt_parts = [f"Asset: {req.ticker}"]
    
    if computed_ta:
        prompt_parts.append(f"Uploaded Deterministic TA: {computed_ta.model_dump_json()}")
    
    if req.uploaded_fundamentals:
        prompt_parts.append(f"Uploaded Fundamentals: {json.dumps(req.uploaded_fundamentals)}")
    
    prompt_parts.append(f"Social & Underground News Intel:\n{social_data['text']}")
    
    if req.custom_prompt:
        prompt_parts.append(f"\nAdditional User Instructions: {req.custom_prompt}")
    else:
        prompt_parts.append(
            "\nProvide: Technical Verdict, Fundamental Health, "
            "Catalyst Verification, and ATR-based Risk Plan."
        )
    
    full_prompt = "\n\n".join(prompt_parts)
    
    try:
        analysis_output = await mcp_bridge.run_analyst_agent(
            api_key=x_openai_key,
            model=x_analyst_model,
            prompt=full_prompt
        )
    except Exception as e:
        # Fallback to direct synthesis if MCP fails
        analysis_output = await ai_service.generate_synthesis(
            api_key=x_openai_key,
            model=x_analyst_model,
            prompt=full_prompt,
            system_instructions=(
                "You are an institutional quantitative equity and commodity analyst. "
                "Provide concise technical, fundamental, and social catalyst analysis."
            )
        )
    
    # Return response to browser; browser persists AI output strictly in IndexedDB
    return DualAnalysisResponse(
        ticker=req.ticker,
        computed_ta=computed_ta or {},
        social_intel=social_data["text"],
        analysis=analysis_output,
        models_used={
            "scraper": x_scraper_model,
            "analyst": x_analyst_model
        }
    )


# ============================================================================
# Two-Stage Screener Endpoint
# ============================================================================

@app.post("/api/screener", response_model=ScreenerResponse)
async def run_two_stage_screener(
    req: ScreenerRequest,
    x_openai_key: str = Header(..., alias="X-OpenAI-Key"),
    x_analyst_model: str = Header(default="gpt-6.2-sol", alias="X-Analyst-Model"),
):
    """
    Run Two-Stage Screener:
    - Stage 1: Query TradingView MCP screener for technical criteria
    - Stage 2: Enrich matched tickers with fundamentals + X/Threads catalyst checks
    
    Headers:
        X-OpenAI-Key: User's OpenAI API key
        X-Analyst-Model: Model for analysis (default: gpt-6.2-sol)
    
    Body:
        ScreenerRequest with exchange, RSI range, EMA filter, min ROE
    
    Returns:
        ScreenerResponse with screener_output text and parsed matches
    """
    if not x_openai_key.startswith("sk-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing or invalid X-OpenAI-Key header"
        )
    
    try:
        screener_output = await mcp_bridge.run_screener_agent(
            api_key=x_openai_key,
            model=x_analyst_model,
            exchange=req.exchange,
            rsi_min=req.rsi_min,
            rsi_max=req.rsi_max,
            require_bullish_ema=req.require_bullish_ema,
            min_roe=req.min_roe
        )
        
        return ScreenerResponse(
            screener_output=screener_output,
            matches=[]  # TODO: Parse structured matches from output
        )
    
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Screener execution failed: {str(e)}"
        )


# ============================================================================
# Forward Paper Trade Endpoints
# ============================================================================

@app.post("/api/forward-trades/open", response_model=ForwardTradeResponse)
async def open_forward_paper_trade(
    req: ForwardTradeRequest,
    x_openai_key: str = Header(..., alias="X-OpenAI-Key"),
    x_analyst_model: str = Header(default="gpt-6.2-sol", alias="X-Analyst-Model"),
):
    """
    Open a forward paper trade:
    1. Generate concise AI entry thesis in memory
    2. Write ONLY objective trade parameters to Firestore forward_trades collection
    3. Return trade_id + ai_thesis so frontend saves ai_thesis locally in IndexedDB
    
    Headers:
        X-OpenAI-Key: User's OpenAI API key
        X-Analyst-Model: Model for thesis generation
    
    Body:
        ForwardTradeRequest with ticker, entry_price, stop_loss, take_profit, metrics_snapshot
    
    Returns:
        ForwardTradeResponse with objective trade data + AI thesis text
    """
    if not x_openai_key.startswith("sk-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing or invalid X-OpenAI-Key header"
        )
    
    # Generate AI entry thesis
    thesis_prompt = (
        f"Summarize the quantitative entry thesis and key invalidation risks for {req.ticker} "
        f"at Entry={req.entry_price}, SL={req.stop_loss}, TP={req.take_profit}. "
        f"Metrics: {json.dumps(req.metrics_snapshot)}"
    )
    
    thesis_text = await ai_service.generate_synthesis(
        api_key=x_openai_key,
        model=x_analyst_model,
        prompt=thesis_prompt,
        system_instructions="You are a quantitative trade thesis writer. Be concise and risk-focused."
    )
    
    # Create objective trade document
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
    try:
        await firestore_repo.save_collection_doc("forward_trades", objective_trade_doc)
    except ValueError:
        # Firestore not initialized - client will use local emulator
        pass
    
    return ForwardTradeResponse(
        trade=objective_trade_doc,
        ai_thesis=thesis_text  # Client persists this in IndexedDB under id=trade_id
    )


@app.get("/api/forward-trades")
async def list_forward_trades():
    """
    List all forward paper trades from Firestore.
    
    Returns:
        List of objective trade documents (NO AI thesis - that's in client IndexedDB)
    """
    try:
        trades = await firestore_repo.get_collection_docs("forward_trades", limit=50)
        return {"trades": trades}
    except Exception as e:
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"error": f"Failed to fetch trades: {str(e)}"}
        )


# ============================================================================
# Entry Point
# ============================================================================

if __name__ == "__main__":
    import uvicorn
    
    uvicorn.run(
        "server:app",
        host=settings.host,
        port=settings.port,
        reload=settings.reload,
        log_level=settings.log_level.lower()
    )
