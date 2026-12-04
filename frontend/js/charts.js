/**
 * charts.js
 * TradingView Lightweight Charts v5 — rendering helpers
 */

/** @type {ReturnType<typeof LightweightCharts.createChart>|null} */
let mainChart   = null;
/** @type {ReturnType<typeof LightweightCharts.createChart>|null} */
let equityChart = null;

// ── Main Price Chart ─────────────────────────────────────────────────────────

/**
 * Create or recreate the main OHLCV + EMA + Volume chart.
 * @param {string}  containerId  - DOM element ID
 * @param {Array}   bars         - OHLCV bars array
 * @param {Object}  indicators   - Result of computeIndicators()
 */
export function renderMainChart(containerId, bars, indicators) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (mainChart) {
        mainChart.remove();
        mainChart = null;
    }

    mainChart = LightweightCharts.createChart(container, _chartOptions(container.clientWidth, 380));

    // Candles
    const candleSeries = mainChart.addSeries(LightweightCharts.CandlestickSeries, {
        upColor: '#10b981',   downColor: '#f43f5e',
        borderVisible: false,
        wickUpColor: '#10b981', wickDownColor: '#f43f5e',
    });
    candleSeries.setData(bars.map(b => ({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close })));

    // EMA 20 (cyan)
    const ema20Series = mainChart.addSeries(LightweightCharts.LineSeries, { color: '#22d3ee', lineWidth: 2 });
    ema20Series.setData(bars.map((b, i) => ({ time: b.time, value: indicators.ema20[i] })));

    // EMA 50 (amber)
    const ema50Series = mainChart.addSeries(LightweightCharts.LineSeries, { color: '#f59e0b', lineWidth: 2 });
    ema50Series.setData(bars.map((b, i) => ({ time: b.time, value: indicators.ema50[i] })));

    // Volume histogram (scaled to lower pane)
    const volSeries = mainChart.addSeries(LightweightCharts.HistogramSeries, {
        priceFormat: { type: 'volume' },
        priceScaleId: '',
    });
    volSeries.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    volSeries.setData(bars.map(b => ({
        time: b.time,
        value: b.volume,
        color: b.close >= b.open ? 'rgba(16,185,129,0.25)' : 'rgba(244,63,94,0.25)',
    })));

    mainChart.timeScale().fitContent();
}

// ── Equity Curve Chart ───────────────────────────────────────────────────────

/**
 * Render the backtest equity curve.
 * @param {string} containerId  - DOM element ID
 * @param {Array<{time: string, value: number}>} equityPoints
 */
export function renderEquityChart(containerId, equityPoints) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (equityChart) {
        equityChart.remove();
        equityChart = null;
    }

    equityChart = LightweightCharts.createChart(container, _chartOptions(container.clientWidth || 500, 240));

    const lineSeries = equityChart.addSeries(LightweightCharts.LineSeries, {
        color: '#10b981',
        lineWidth: 2.5,
    });
    lineSeries.setData(equityPoints);
    equityChart.timeScale().fitContent();
}

// ── Responsive Resize ────────────────────────────────────────────────────────

export function attachResizeHandlers(mainContainerId, equityContainerId) {
    window.addEventListener('resize', () => {
        const mc = document.getElementById(mainContainerId);
        if (mainChart && mc?.clientWidth > 0) {
            mainChart.applyOptions({ width: mc.clientWidth });
        }
        const ec = document.getElementById(equityContainerId);
        if (equityChart && ec?.clientWidth > 0) {
            equityChart.applyOptions({ width: ec.clientWidth });
        }
    });
}

// ── Shared chart options ─────────────────────────────────────────────────────

function _chartOptions(width, height) {
    return {
        width,
        height,
        layout: {
            background: { type: 'solid', color: '#080c16' },
            textColor: '#94a3b8',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: 11,
        },
        grid: {
            vertLines: { color: '#1e293b' },
            horzLines: { color: '#1e293b' },
        },
        crosshair: { mode: 0 },
        rightPriceScale: { borderColor: '#1e293b' },
        timeScale: { borderColor: '#1e293b', timeVisible: true },
    };
}
