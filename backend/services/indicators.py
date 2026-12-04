"""
Deterministic Technical Indicator Engine
Pure pandas/pandas-ta implementation with zero AI tokens
"""
from typing import List, Dict, Any

import pandas as pd
import pandas_ta as ta

from models import OHLCVBar, TechnicalIndicators


def compute_deterministic_indicators(bars: List[OHLCVBar]) -> TechnicalIndicators:
    """
    Compute EMA(20), EMA(50), RSI(14), ATR(14), and Relative Volume.
    
    Args:
        bars: List of OHLCV bars (minimum 20 required for meaningful indicators)
    
    Returns:
        TechnicalIndicators model with computed values
    
    Raises:
        ValueError: If insufficient bars provided
    """
    if len(bars) < 20:
        raise ValueError(f"Need at least 20 bars for indicators, got {len(bars)}")
    
    # Convert to DataFrame
    df = pd.DataFrame([bar.model_dump() for bar in bars])
    
    # Ensure numeric types
    for col in ['open', 'high', 'low', 'close', 'volume']:
        df[col] = pd.to_numeric(df[col], errors='coerce')
    
    # Compute indicators using pandas-ta
    df['EMA_20'] = ta.ema(df['close'], length=20)
    df['EMA_50'] = ta.ema(df['close'], length=50)
    df['RSI_14'] = ta.rsi(df['close'], length=14)
    df['ATR_14'] = ta.atr(df['high'], df['low'], df['close'], length=14)
    
    # Relative Volume: current volume / 20-day average
    avg_vol_20 = df['volume'].tail(20).mean()
    if avg_vol_20 == 0:
        avg_vol_20 = 1.0
    latest_vol = df['volume'].iloc[-1]
    rel_vol = float(latest_vol / avg_vol_20)
    
    # Extract latest values
    latest = df.iloc[-1]
    close = float(latest['close'])
    ema_20 = float(latest['EMA_20']) if pd.notna(latest['EMA_20']) else None
    ema_50 = float(latest['EMA_50']) if pd.notna(latest['EMA_50']) else None
    rsi_14 = float(latest['RSI_14']) if pd.notna(latest['RSI_14']) else None
    atr_14 = float(latest['ATR_14']) if pd.notna(latest['ATR_14']) else None
    
    # Determine trend
    trend = "BULLISH" if (ema_20 and ema_50 and ema_20 > ema_50) else "BEARISH"
    
    return TechnicalIndicators(
        close=round(close, 4),
        ema_20=round(ema_20, 4) if ema_20 else None,
        ema_50=round(ema_50, 4) if ema_50 else None,
        rsi_14=round(rsi_14, 2) if rsi_14 else None,
        atr_14=round(atr_14, 4) if atr_14 else None,
        rel_vol=round(rel_vol, 2),
        trend=trend
    )


def compute_stage1_screener_scores(bars_dict: Dict[str, List[OHLCVBar]]) -> Dict[str, TechnicalIndicators]:
    """
    Run Stage 1 technical screening on multiple tickers.
    
    Args:
        bars_dict: Dictionary mapping ticker -> list of OHLCV bars
    
    Returns:
        Dictionary mapping ticker -> TechnicalIndicators
    """
    results = {}
    
    for ticker, bars in bars_dict.items():
        try:
            if len(bars) >= 20:
                results[ticker] = compute_deterministic_indicators(bars)
        except Exception as e:
            print(f"[WARN] Failed to compute indicators for {ticker}: {e}")
            continue
    
    return results
