"""
Pydantic models for request/response validation
"""
from datetime import datetime
from typing import Dict, List, Optional, Any, Literal

from pydantic import BaseModel, Field


# ============================================================================
# OHLCV & Technical Data Models
# ============================================================================

class OHLCVBar(BaseModel):
    """Single OHLCV bar."""
    time: str  # ISO-8601 date or datetime
    open: float
    high: float
    low: float
    close: float
    volume: float = 0.0


class Fundamentals(BaseModel):
    """Fundamental ratios."""
    roe: float = Field(default=15.0, description="Return on Equity (%)")
    pe: float = Field(default=15.0, description="Price-to-Earnings ratio")
    de: float = Field(default=0.3, description="Debt-to-Equity ratio")
    div_yield: float = Field(default=2.0, description="Dividend Yield (%)")


class TechnicalIndicators(BaseModel):
    """Computed technical indicators."""
    close: float
    ema_20: Optional[float] = None
    ema_50: Optional[float] = None
    rsi_14: Optional[float] = None
    atr_14: Optional[float] = None
    rel_vol: float
    trend: Literal["BULLISH", "BEARISH"]


# ============================================================================
# AI Analysis Request/Response Models
# ============================================================================

class DualAnalysisRequest(BaseModel):
    """Request to run dual technical + fundamental + social analysis."""
    ticker: str
    bars: Optional[List[OHLCVBar]] = None
    uploaded_fundamentals: Optional[Dict[str, Any]] = None
    custom_prompt: Optional[str] = None


class DualAnalysisResponse(BaseModel):
    """Response from dual analysis."""
    ticker: str
    computed_ta: TechnicalIndicators
    social_intel: str
    analysis: str
    models_used: Dict[str, str]


# ============================================================================
# Screener Models
# ============================================================================

class ScreenerRequest(BaseModel):
    """Request to run two-stage screener."""
    exchange: str = Field(default="IDX", description="Exchange code: IDX, NASDAQ, COMEX, NYMEX")
    rsi_min: float = Field(default=35.0, ge=0, le=100)
    rsi_max: float = Field(default=75.0, ge=0, le=100)
    require_bullish_ema: bool = True
    min_roe: float = Field(default=10.0, description="Minimum ROE %")
    min_social_score: float = Field(default=0.0, ge=-1.0, le=1.0)


class ScreenerMatch(BaseModel):
    """Single ticker match from screener."""
    ticker: str
    price: float
    rsi: float
    trend: str
    roe: float
    pe: float
    social_score: float
    catalyst_summary: str


class ScreenerResponse(BaseModel):
    """Screener results."""
    screener_output: str
    matches: List[ScreenerMatch] = []


# ============================================================================
# Backtest & Forward Trade Models
# ============================================================================

class BacktestParams(BaseModel):
    """Backtest strategy parameters."""
    rsi_entry: float = 58.0
    require_ema_bullish: bool = True
    min_roe: float = 10.0
    min_social_score: float = 0.1
    stop_loss_pct: float = 3.0
    take_profit_pct: float = 6.5


class BacktestResult(BaseModel):
    """Backtest execution results."""
    id: str
    ticker: str
    win_rate: float
    profit_factor: float
    max_drawdown: float
    net_return: float
    total_trades: int
    params: BacktestParams
    created_at: datetime


class ForwardTradeRequest(BaseModel):
    """Request to open a forward paper trade."""
    ticker: str
    entry_price: float
    stop_loss: float
    take_profit: float
    metrics_snapshot: Dict[str, Any] = Field(default_factory=dict)


class ForwardTradeResponse(BaseModel):
    """Response after opening forward trade."""
    trade: Dict[str, Any]
    ai_thesis: str


# ============================================================================
# Settings & Models Discovery
# ============================================================================

class ModelsListResponse(BaseModel):
    """Available OpenAI models for user's key."""
    models: List[str]


class HealthCheckResponse(BaseModel):
    """Health check response."""
    status: str
    timestamp: datetime
    version: str
