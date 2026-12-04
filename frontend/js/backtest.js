/**
 * backtest.js
 * Deterministic bar-by-bar strategy simulation.
 * Zero AI tokens. Look-ahead bias guardrail enforced by processing bars sequentially.
 */

/**
 * @typedef {Object} BacktestParams
 * @property {number}  rsiEntry           - Enter when RSI(14) < this value
 * @property {boolean} requireEmaBullish  - Require EMA(20) > EMA(50)
 * @property {number}  minRoe             - Minimum ROE % (applied as a gate from fundamentals)
 * @property {number}  minSocialScore     - Minimum social score gate
 * @property {number}  stopLossPct        - Stop loss % from entry
 * @property {number}  takeProfitPct      - Take profit % from entry
 */

/**
 * @typedef {Object} BacktestResult
 * @property {number}  winRate       - Win rate (0–1)
 * @property {number}  profitFactor  - Gross profit / gross loss
 * @property {number}  maxDrawdown   - Maximum equity drawdown %
 * @property {number}  netReturn     - Net return on initial capital %
 * @property {number}  totalTrades   - Total number of simulated trades
 * @property {Array}   equityPoints  - [{ time, value }] for chart rendering
 */

/**
 * Run a deterministic historical backtest over OHLCV bars + pre-computed indicators.
 * Social score and ROE are static gate checks (passed in via fundamentals).
 *
 * @param {Array}        bars
 * @param {Object}       indicators  - From computeIndicators()
 * @param {Object}       fundamentals
 * @param {BacktestParams} params
 * @returns {BacktestResult}
 */
export function runBacktest(bars, indicators, fundamentals, params) {
    const INITIAL_CAPITAL = 10_000;
    let capital = INITIAL_CAPITAL;
    let maxCapital = INITIAL_CAPITAL;
    let maxDrawdown = 0;
    let totalGrossProfit = 0;
    let totalGrossLoss   = 0;
    let wins  = 0;
    let total = 0;
    let inTrade   = false;
    let entryPrice = 0;
    let stopLoss   = 0;
    let takeProfit = 0;

    const equityPoints = [];

    // Skip first 50 bars to allow EMA(50) to stabilize
    for (let i = 50; i < bars.length; i++) {
        const bar = bars[i];
        const rsi  = indicators.rsi14[i];
        const ema20 = indicators.ema20[i];
        const ema50 = indicators.ema50[i];

        if (inTrade) {
            // Check stop / target using high/low of current bar
            let closedThisBar = false;
            let pnlPct = 0;

            if (bar.low <= stopLoss) {
                // Stopped out
                pnlPct = (stopLoss - entryPrice) / entryPrice;
                totalGrossLoss += Math.abs(pnlPct * capital);
                closedThisBar = true;
            } else if (bar.high >= takeProfit) {
                // Target hit
                pnlPct = (takeProfit - entryPrice) / entryPrice;
                totalGrossProfit += pnlPct * capital;
                wins++;
                closedThisBar = true;
            }

            if (closedThisBar) {
                capital *= 1 + pnlPct;
                capital  = Math.max(0, capital);
                inTrade  = false;
                total++;
            }
        }

        // Look for entry signal if not in trade
        if (!inTrade) {
            const entryCondition =
                rsi < params.rsiEntry &&
                (!params.requireEmaBullish || ema20 > ema50) &&
                (fundamentals.roe  >= (params.minRoe        ?? 0)) &&
                (fundamentals.socialScore >= (params.minSocialScore ?? -1));

            if (entryCondition) {
                inTrade    = true;
                entryPrice = bar.close;
                stopLoss   = entryPrice * (1 - params.stopLossPct / 100);
                takeProfit = entryPrice * (1 + params.takeProfitPct / 100);
            }
        }

        // Track drawdown
        if (capital > maxCapital) maxCapital = capital;
        const drawdown = (maxCapital - capital) / maxCapital;
        if (drawdown > maxDrawdown) maxDrawdown = drawdown;

        equityPoints.push({ time: bar.time, value: Number(capital.toFixed(2)) });
    }

    const winRate      = total > 0 ? wins / total : 0;
    const profitFactor = totalGrossLoss > 0 ? totalGrossProfit / totalGrossLoss : totalGrossProfit > 0 ? Infinity : 0;
    const netReturn    = ((capital - INITIAL_CAPITAL) / INITIAL_CAPITAL) * 100;

    return {
        winRate:      Number((winRate * 100).toFixed(1)),
        profitFactor: Number(profitFactor.toFixed(2)),
        maxDrawdown:  Number((maxDrawdown * 100).toFixed(1)),
        netReturn:    Number(netReturn.toFixed(1)),
        totalTrades:  total,
        equityPoints,
    };
}
