/**
 * indicators.js
 * Deterministic Technical Indicator Engine — Zero AI tokens
 * EMA(20/50), RSI(14), ATR(14), Relative Volume
 */

/**
 * Compute all technical indicators for a bars array.
 * @param {Array<{time, open, high, low, close, volume}>} bars
 * @returns {{ ema20: number[], ema50: number[], rsi14: number[], atr14: number[], relVol: number }}
 */
export function computeIndicators(bars) {
    const closes = bars.map(b => b.close);
    const ema20  = [];
    const ema50  = [];
    const rsi14  = [];
    const atr14  = [];

    const k20 = 2 / (20 + 1);
    const k50 = 2 / (50 + 1);

    let prevEma20 = closes[0];
    let prevEma50 = closes[0];
    let avgGain   = 0;
    let avgLoss   = 0;
    let prevAtr   = bars[0].high - bars[0].low;

    for (let i = 0; i < bars.length; i++) {
        const c = closes[i];

        // EMA
        prevEma20 = i === 0 ? c : c * k20 + prevEma20 * (1 - k20);
        prevEma50 = i === 0 ? c : c * k50 + prevEma50 * (1 - k50);
        ema20.push(Number(prevEma20.toFixed(2)));
        ema50.push(Number(prevEma50.toFixed(2)));

        if (i === 0) {
            rsi14.push(50);
            atr14.push(Number(prevAtr.toFixed(2)));
            continue;
        }

        // RSI
        const diff  = c - closes[i - 1];
        const gain  = diff > 0 ? diff : 0;
        const loss  = diff < 0 ? Math.abs(diff) : 0;

        if (i <= 14) {
            avgGain = (avgGain * (i - 1) + gain) / i;
            avgLoss = (avgLoss * (i - 1) + loss) / i;
        } else {
            avgGain = (avgGain * 13 + gain) / 14;
            avgLoss = (avgLoss * 13 + loss) / 14;
        }

        const rs  = avgLoss === 0 ? 100 : avgGain / avgLoss;
        const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + rs);
        rsi14.push(Number(rsi.toFixed(2)));

        // ATR (True Range)
        const tr = Math.max(
            bars[i].high - bars[i].low,
            Math.abs(bars[i].high - closes[i - 1]),
            Math.abs(bars[i].low  - closes[i - 1])
        );
        prevAtr = i <= 14
            ? (prevAtr * (i - 1) + tr) / i
            : (prevAtr * 13 + tr) / 14;

        atr14.push(Number(prevAtr.toFixed(2)));
    }

    // Relative Volume
    const recentVols = bars.slice(-20).map(b => b.volume);
    const avgVol20   = recentVols.reduce((a, b) => a + b, 0) / (recentVols.length || 1);
    const latestVol  = bars[bars.length - 1].volume;
    const relVol     = Number((latestVol / (avgVol20 || 1)).toFixed(2));

    return { ema20, ema50, rsi14, atr14, relVol };
}

/**
 * Run deterministic Stage-1 screening filter.
 * Zero AI tokens — pure math.
 *
 * @param {Object} indicators - Result of computeIndicators()
 * @param {{ rsiMin, rsiMax, trend, minRelVol }} params
 * @returns {boolean}
 */
export function passesStage1Filter(indicators, params) {
    const lastIdx = indicators.rsi14.length - 1;
    const rsi     = indicators.rsi14[lastIdx];
    const ema20   = indicators.ema20[lastIdx];
    const ema50   = indicators.ema50[lastIdx];
    const relVol  = indicators.relVol;

    if (rsi < params.rsiMin || rsi > params.rsiMax) return false;
    if (relVol < (params.minRelVol ?? 0)) return false;

    if (params.trend === 'BULLISH_CROSS' && ema20 <= ema50) return false;
    if (params.trend === 'ABOVE_EMA20') {
        // Not enough info here without lastClose, skip
    }

    return true;
}
