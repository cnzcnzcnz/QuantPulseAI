/**
 * market-data.js
 * Pre-seeded market universe: 6 instruments with synthetic OHLCV bars,
 * hard fundamentals, and X/Threads social feed cards.
 */

/**
 * Generate synthetic OHLCV bars using a deterministic pseudo-random walk.
 * @param {number} startPrice
 * @param {number} drift       - Daily drift factor (e.g., 0.0012)
 * @param {number} volatility  - Daily volatility (e.g., 0.016)
 * @param {number} baseVol     - Baseline volume
 * @param {number} count       - Target number of trading bars
 * @returns {Array<{time, open, high, low, close, volume}>}
 */
export function generateHistoricalBars(startPrice, drift, volatility, baseVol, count = 110) {
    const bars      = [];
    let price       = startPrice;
    const startDate = new Date('2026-07-01T00:00:00Z');
    let seed = Math.round(startPrice * 13) % 997;

    const pseudoRand = () => {
        seed = (seed * 16807) % 2_147_483_647;
        return (seed - 1) / 2_147_483_646;
    };

    for (let i = 0; i < count; i++) {
        const d = new Date(startDate);
        d.setDate(startDate.getDate() + i);
        if (d.getDay() === 0 || d.getDay() === 6) continue; // Skip weekends

        const changePct = drift + (pseudoRand() - 0.48) * volatility;
        const dp        = startPrice > 500 ? 0 : 2;
        const open      = price;
        const close     = Number((open * (1 + changePct)).toFixed(dp));
        const high      = Number((Math.max(open, close) * (1 + pseudoRand() * volatility * 0.6)).toFixed(dp));
        const low       = Number((Math.min(open, close) * (1 - pseudoRand() * volatility * 0.6)).toFixed(dp));
        const volume    = Math.round(baseVol * (0.65 + pseudoRand() * 1.15));

        bars.push({ time: d.toISOString().slice(0, 10), open, high, low, close, volume });
        price = close;
    }

    return bars;
}

/**
 * Pre-seeded market universe.
 * Keys are exchange-prefixed ticker strings as used in TradingView.
 */
export const MARKET_UNIVERSE = {
    'IDX:BBCA': {
        ticker: 'IDX:BBCA',
        name:   'Bank Central Asia Tbk',
        market: 'IDX',
        fundamentals: { roe: 21.4, pe: 23.8, de: 0.18, divYield: 2.9 },
        socialScore: 0.68,
        cashtagVelocity: '+145% (24h)',
        bars: generateHistoricalBars(9650, 0.0012, 0.016, 68_000_000),
        socialFeed: [
            { platform: 'X',       handle: '@IndoFlowDesk',    tag: 'CATALYST',    sentiment: 'BULLISH',  time: '18m ago', text: '$BBCA foreign net buy streak hits 6th consecutive session ahead of Q4 CASA margin commentary. Institutional bids stacked at 10,350.' },
            { platform: 'Threads', handle: '@jakarta.macro',   tag: 'FUNDAMENTAL', sentiment: 'BULLISH',  time: '1h ago',  text: 'Loan growth in corporate & digital transaction segments outpacing BI guidance while NPL remains sub-1.9%.' },
            { platform: 'X',       handle: '@idx_tape_reader', tag: 'FLOW',        sentiment: 'NEUTRAL',  time: '3h ago',  text: 'Watching 10,500 psychological resistance on $BBCA—breakout above with >1.4x relative volume opens 10,850.' },
        ],
    },
    'IDX:ANTM': {
        ticker: 'IDX:ANTM',
        name:   'Aneka Tambang Tbk (Nickel/Gold)',
        market: 'IDX',
        fundamentals: { roe: 14.2, pe: 13.6, de: 0.34, divYield: 4.1 },
        socialScore: 0.79,
        cashtagVelocity: '+310% (24h)',
        bars: generateHistoricalBars(1420, 0.0021, 0.028, 125_000_000),
        socialFeed: [
            { platform: 'X',       handle: '@NickelWatchAsia',  tag: 'UNDERGROUND RUMOR', sentiment: 'BULLISH',  time: '9m ago',  text: 'Chatter from Halmahera smelter operators points to tighter RKAB ore quota approvals—$ANTM catching aggressive sweep orders.' },
            { platform: 'Threads', handle: '@komoditas.id',     tag: 'CATALYST',          sentiment: 'BULLISH',  time: '42m ago', text: 'Dual tailwind: domestic gold bullion retail sales hit monthly record while LME nickel rebounds off cost support.' },
            { platform: 'X',       handle: '@retail_momentum', tag: 'SENTIMENT',          sentiment: 'BULLISH',  time: '2h ago',  text: '$ANTM cashtag mentions surging across IDX Telegram & X rooms; watching for follow-through above 20 EMA.' },
        ],
    },
    'COMEX:GC1!': {
        ticker: 'COMEX:GC1!',
        name:   'Gold Futures (Continuous)',
        market: 'COMMODITY',
        fundamentals: { roe: 18.5, pe: 16.0, de: 0.10, divYield: 0.0 },
        socialScore: 0.74,
        cashtagVelocity: '+220% (24h)',
        bars: generateHistoricalBars(2560, 0.0016, 0.014, 195_000),
        socialFeed: [
            { platform: 'X',       handle: '@BullionDeskLDN',    tag: 'MACRO LEAK', sentiment: 'BULLISH',  time: '14m ago', text: 'OTC physical bullion desk flows show sovereign reserve accumulation accelerating on every $15 dip in $GC_F.' },
            { platform: 'Threads', handle: '@macro.rates.lab',   tag: 'CATALYST',   sentiment: 'BULLISH',  time: '55m ago', text: 'Real yields softening after softer manufacturing print—gold miners & COMEX front-month leading breakout.' },
            { platform: 'X',       handle: '@cta_quant_signals', tag: 'FLOW',       sentiment: 'BULLISH',  time: '3h ago',  text: 'Systematic CTA trend models remain 92% long Gold; no major stop-trigger until $2,690.' },
        ],
    },
    'NYMEX:CL1!': {
        ticker: 'NYMEX:CL1!',
        name:   'WTI Crude Oil Futures',
        market: 'COMMODITY',
        fundamentals: { roe: 15.8, pe: 11.4, de: 0.42, divYield: 3.6 },
        socialScore: -0.28,
        cashtagVelocity: '+185% (24h)',
        bars: generateHistoricalBars(74.5, -0.0009, 0.024, 340_000),
        socialFeed: [
            { platform: 'X',       handle: '@TankerTrackersAI',  tag: 'SUPPLY INTEL',  sentiment: 'BEARISH',  time: '21m ago', text: 'AIS floating storage off Fujairah & Singapore ticked higher w/w—weighing on $CL_F prompt spreads.' },
            { platform: 'Threads', handle: '@energy.arbitrage',  tag: 'CATALYST',      sentiment: 'BEARISH',  time: '1h ago',  text: 'Refinery turnaround season peaking; WTI struggling to reclaim 50-day EMA.' },
            { platform: 'X',       handle: '@permian_driller',   tag: 'FUNDAMENTAL',   sentiment: 'NEUTRAL',  time: '4h ago',  text: 'US shale discipline holding capex flat, putting a soft floor near $66–$67/bbl.' },
        ],
    },
    'IDX:BBRI': {
        ticker: 'IDX:BBRI',
        name:   'Bank Rakyat Indonesia Tbk',
        market: 'IDX',
        fundamentals: { roe: 19.6, pe: 12.1, de: 0.22, divYield: 6.4 },
        socialScore: 0.34,
        cashtagVelocity: '+95% (24h)',
        bars: generateHistoricalBars(4680, 0.0005, 0.019, 142_000_000),
        socialFeed: [
            { platform: 'X', handle: '@IdxDividendHunter', tag: 'CATALYST', sentiment: 'BULLISH', time: '35m ago', text: '$BBRI interim dividend yield expectations drawing value rotation from local pension funds.' },
        ],
    },
    'COMEX:HG1!': {
        ticker: 'COMEX:HG1!',
        name:   'Copper Futures (High Grade)',
        market: 'COMMODITY',
        fundamentals: { roe: 16.9, pe: 15.2, de: 0.28, divYield: 1.8 },
        socialScore: 0.56,
        cashtagVelocity: '+160% (24h)',
        bars: generateHistoricalBars(4.18, 0.0014, 0.018, 88_000),
        socialFeed: [
            { platform: 'X', handle: '@GridMetalsIntel', tag: 'UNDERGROUND RUMOR', sentiment: 'BULLISH', time: '27m ago', text: 'AI data-center grid transformer orders + Chilean concentrate tightness pushing $HG_F physical premiums higher.' },
        ],
    },
};
