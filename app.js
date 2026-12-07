(() => {
  'use strict';

  const IMPORTED_FOCUS = [];
  const DEFAULT_API_BASE = "https://ais-pre-i3ayhx4gebbp5se3pi3r6o-428007836869.asia-east1.run.app";

  const CACHE_KEY = 'equity_ascending_quote_cache_v1';

  const EQUITIES = [
    { ticker: 'AAPL', company: 'Apple Inc', group: 'mag7', baseCapB: 3680, capB: 3680, basePrice: 242.15, price: 242.15, prevClose: 240.61, open: 241.00, high: 243.10, low: 240.20, changePct: 0.64, relVol: 0.94, netFlowM: 285.4, vwap: 241.40, darkPoolPct: 41.0, putCall: 0.67, catalyst: 'Services Margin Mix', annRet: 0.24, vol: 0.21, spark: [240.61, 241.00, 240.20, 243.10, 242.15] },
    { ticker: 'NVDA', company: 'NVIDIA Corp', group: 'semis', baseCapB: 3590, capB: 3590, basePrice: 146.82, price: 146.82, prevClose: 142.30, open: 143.50, high: 147.40, low: 143.10, changePct: 3.18, relVol: 1.64, netFlowM: 642.5, vwap: 145.10, darkPoolPct: 47.2, putCall: 0.44, catalyst: 'Blackwell Rack Ramp', annRet: 0.68, vol: 0.44, spark: [142.30, 143.50, 143.10, 147.40, 146.82] },
    { ticker: 'MSFT', company: 'Microsoft Corp', group: 'mag7', baseCapB: 3260, capB: 3260, basePrice: 438.90, price: 438.90, prevClose: 434.04, open: 435.10, high: 439.80, low: 434.20, changePct: 1.12, relVol: 1.15, netFlowM: 412.0, vwap: 436.75, darkPoolPct: 42.1, putCall: 0.58, catalyst: 'Azure CapEx Guide', annRet: 0.28, vol: 0.22, spark: [434.04, 435.10, 434.20, 439.80, 438.90] },
    { ticker: 'GOOGL', company: 'Alphabet Inc', group: 'mag7', baseCapB: 2340, capB: 2340, basePrice: 191.40, price: 191.40, prevClose: 192.21, open: 192.40, high: 193.10, low: 190.80, changePct: -0.42, relVol: 0.89, netFlowM: -68.4, vwap: 192.05, darkPoolPct: 39.2, putCall: 0.88, catalyst: 'Search Regulatory Watch', annRet: 0.22, vol: 0.25, spark: [192.21, 192.40, 190.80, 193.10, 191.40] },
    { ticker: 'AMZN', company: 'Amazon.com Inc', group: 'mag7', baseCapB: 2320, capB: 2320, basePrice: 221.74, price: 221.74, prevClose: 218.72, open: 219.10, high: 222.40, low: 218.80, changePct: 1.38, relVol: 1.21, netFlowM: 310.6, vwap: 220.15, darkPoolPct: 40.6, putCall: 0.54, catalyst: 'AWS Trainium2 Adoption', annRet: 0.31, vol: 0.27, spark: [218.72, 219.10, 218.80, 222.40, 221.74] },
    { ticker: 'META', company: 'Meta Platforms', group: 'mag7', baseCapB: 1550, capB: 1550, basePrice: 614.30, price: 614.30, prevClose: 602.55, open: 605.00, high: 616.50, low: 604.20, changePct: 1.95, relVol: 1.32, netFlowM: 374.8, vwap: 610.20, darkPoolPct: 43.9, putCall: 0.49, catalyst: 'Ad Yield & Llama Spend', annRet: 0.42, vol: 0.33, spark: [602.55, 605.00, 604.20, 616.50, 614.30] },
    { ticker: 'TSLA', company: 'Tesla Inc', group: 'mag7', baseCapB: 1180, capB: 1180, basePrice: 368.55, price: 368.55, prevClose: 374.01, open: 373.50, high: 375.20, low: 366.80, changePct: -1.46, relVol: 1.39, netFlowM: -144.2, vwap: 371.80, darkPoolPct: 46.5, putCall: 0.96, catalyst: 'Delivery Margin Print', annRet: 0.19, vol: 0.52, spark: [374.01, 373.50, 366.80, 375.20, 368.55] },
    { ticker: 'TSM', company: 'TSMC ADR', group: 'semis', baseCapB: 1060, capB: 1060, basePrice: 204.60, price: 204.60, prevClose: 200.43, open: 201.40, high: 205.20, low: 201.00, changePct: 2.08, relVol: 1.37, netFlowM: 224.7, vwap: 202.90, darkPoolPct: 44.3, putCall: 0.47, catalyst: 'CoWoS Capacity Expansion', annRet: 0.39, vol: 0.29, spark: [200.43, 201.40, 201.00, 205.20, 204.60] },
    { ticker: 'AVGO', company: 'Broadcom Inc', group: 'semis', baseCapB: 1020, capB: 1020, basePrice: 218.45, price: 218.45, prevClose: 213.25, open: 214.10, high: 219.30, low: 213.90, changePct: 2.44, relVol: 1.48, netFlowM: 318.2, vwap: 216.30, darkPoolPct: 45.8, putCall: 0.51, catalyst: 'Custom AI ASIC Orders', annRet: 0.49, vol: 0.34, spark: [213.25, 214.10, 213.90, 219.30, 218.45] },
    { ticker: 'ASML', company: 'ASML Holding', group: 'semis', baseCapB: 292, capB: 292, basePrice: 734.10, price: 734.10, prevClose: 727.70, open: 729.00, high: 736.80, low: 727.10, changePct: 0.88, relVol: 1.04, netFlowM: 89.3, vwap: 731.50, darkPoolPct: 38.7, putCall: 0.69, catalyst: 'High-NA EUV Bookings', annRet: 0.21, vol: 0.30, spark: [727.70, 729.00, 727.10, 736.80, 734.10] },
    { ticker: 'AMD', company: 'AMD Inc', group: 'semis', baseCapB: 229, capB: 229, basePrice: 141.28, price: 141.28, prevClose: 139.16, open: 139.80, high: 142.10, low: 139.00, changePct: 1.52, relVol: 1.28, netFlowM: 112.9, vwap: 140.40, darkPoolPct: 43.1, putCall: 0.62, catalyst: 'MI325X Cloud Ramp', annRet: 0.26, vol: 0.41, spark: [139.16, 139.80, 139.00, 142.10, 141.28] },
    { ticker: 'QCOM', company: 'Qualcomm Inc', group: 'semis', baseCapB: 188, capB: 188, basePrice: 168.90, price: 168.90, prevClose: 168.21, open: 168.50, high: 169.40, low: 167.80, changePct: 0.41, relVol: 0.86, netFlowM: 28.5, vwap: 168.30, darkPoolPct: 37.4, putCall: 0.74, catalyst: 'Edge AI Handset Cycle', annRet: 0.16, vol: 0.28, spark: [168.21, 168.50, 167.80, 169.40, 168.90] },
    { ticker: 'ARM', company: 'Arm Holdings', group: 'semis', baseCapB: 161, capB: 161, basePrice: 152.34, price: 152.34, prevClose: 153.17, open: 153.40, high: 154.00, low: 151.60, changePct: -0.54, relVol: 1.11, netFlowM: -19.8, vwap: 153.15, darkPoolPct: 40.9, putCall: 0.83, catalyst: 'v9 Royalty Mix', annRet: 0.32, vol: 0.46, spark: [153.17, 153.40, 151.60, 154.00, 152.34] },
    { ticker: 'MU', company: 'Micron Tech', group: 'semis', baseCapB: 122, capB: 122, basePrice: 109.42, price: 109.42, prevClose: 110.69, open: 110.40, high: 111.10, low: 108.90, changePct: -1.15, relVol: 1.18, netFlowM: -41.6, vwap: 110.20, darkPoolPct: 41.8, putCall: 0.91, catalyst: 'HBM3E Supply Check', annRet: 0.18, vol: 0.39, spark: [110.69, 110.40, 108.90, 111.10, 109.42] },
    { ticker: 'MRVL', company: 'Marvell Tech', group: 'semis', baseCapB: 99, capB: 99, basePrice: 114.65, price: 114.65, prevClose: 111.41, open: 112.00, high: 115.20, low: 111.80, changePct: 2.91, relVol: 1.58, netFlowM: 138.4, vwap: 113.10, darkPoolPct: 46.1, putCall: 0.42, catalyst: '800G Optical DSP Demand', annRet: 0.44, vol: 0.42, spark: [111.41, 112.00, 111.80, 115.20, 114.65] }
  ];

  const BENCHMARKS = {
    SPY: { price: 604.20, changePct: 0.48, annRet: 0.14 },
    QQQ: { price: 522.80, changePct: 0.94, annRet: 0.21 },
    SOXX: { price: 229.40, changePct: 1.62, annRet: 0.31 }
  };

  const GREED_DATA = {
    today: {
      score: 68,
      label: 'Greed',
      factors: [
        { name: 'Price Momentum', val: '74 · Strong' },
        { name: 'Put / Call Demand', val: '64 · Call Skew' },
        { name: 'Dark Pool Bias', val: '71 · Inflow' },
        { name: 'VIX Volatility', val: '62 · Calm' }
      ]
    },
    '1w': {
      score: 61,
      label: 'Greed',
      factors: [
        { name: 'Price Momentum', val: '65 · Firm' },
        { name: 'Put / Call Demand', val: '59 · Balanced' },
        { name: 'Dark Pool Bias', val: '63 · Inflow' },
        { name: 'VIX Volatility', val: '57 · Normal' }
      ]
    },
    '1m': {
      score: 49,
      label: 'Neutral',
      factors: [
        { name: 'Price Momentum', val: '51 · Flat' },
        { name: 'Put / Call Demand', val: '46 · Hedged' },
        { name: 'Dark Pool Bias', val: '52 · Mixed' },
        { name: 'VIX Volatility', val: '47 · Elevated' }
      ]
    }
  };

  const BIG_MONEY_DATA = [
    { time: '15:41:12', ticker: 'MSFT', kind: 'darkpool', venue: 'EDGX Dark · 12,000 sh', notional: 5266800, signal: 'Bullish', note: 'Closing cross institutional accumulation' },
    { time: '15:39:04', ticker: 'AVGO', kind: 'darkpool', venue: 'FINRA ADF · 18,500 sh', notional: 4041325, signal: 'Bullish', note: 'Above-VWAP institutional block print' },
    { time: '15:35:22', ticker: 'NVDA', kind: 'block', venue: 'BATS Sweep · 44,000 sh', notional: 6460080, signal: 'Bullish', note: 'Ask-side institutional sweep into close' },
    { time: '15:24:10', ticker: 'GOOGL', kind: 'darkpool', venue: 'FINRA TRF · 22,400 sh', notional: 4287360, signal: 'Neutral', note: 'Mid-spread institutional rebalance' },
    { time: '15:11:45', ticker: 'AMZN', kind: 'darkpool', venue: 'FINRA ADF · 19,000 sh', notional: 4213060, signal: 'Bullish', note: 'Print at offer · institutional absorption' },
    { time: '14:54:08', ticker: 'TSLA', kind: 'block', venue: 'ARCA Block · 9,200 sh', notional: 3390660, signal: 'Bearish', note: 'Below-bid institutional distribution' },
    { time: '14:38:19', ticker: 'TSM', kind: 'darkpool', venue: 'IEX Dark · 14,500 sh', notional: 2966700, signal: 'Bullish', note: 'CoWoS packaging accumulation' }
  ];

  const OPTIONS_SWEEPS = [
    { time: '15:42:18', ticker: 'NVDA', side: 'CALL', contract: '150C · Jan 27', premium: 6420000, volOi: '4.2x', bias: 'Bullish' },
    { time: '15:34:51', ticker: 'META', side: 'CALL', contract: '620C · Feb 27', premium: 3810000, volOi: '3.1x', bias: 'Bullish' },
    { time: '15:28:12', ticker: 'TSLA', side: 'PUT', contract: '360P · Jan 27', premium: 3150000, volOi: '2.8x', bias: 'Bearish' },
    { time: '15:16:09', ticker: 'MRVL', side: 'CALL', contract: '120C · Mar 27', premium: 1840000, volOi: '5.4x', bias: 'Bullish' },
    { time: '14:58:20', ticker: 'TSM', side: 'CALL', contract: '210C · Feb 27', premium: 2690000, volOi: '2.6x', bias: 'Bullish' },
    { time: '14:47:15', ticker: 'MU', side: 'PUT', contract: '105P · Jan 27', premium: 1190000, volOi: '2.3x', bias: 'Bearish' },
    { time: '14:22:40', ticker: 'AVGO', side: 'CALL', contract: '225C · Feb 27', premium: 2950000, volOi: '3.7x', bias: 'Bullish' }
  ];

  const OPTION_SPLITS = [
    { ticker: 'NVDA', callPct: 71, callM: '$248M', putM: '$101M' },
    { ticker: 'AVGO', callPct: 68, callM: '$94M', putM: '$44M' },
    { ticker: 'META', callPct: 66, callM: '$112M', putM: '$58M' },
    { ticker: 'MSFT', callPct: 63, callM: '$89M', putM: '$52M' },
    { ticker: 'TSLA', callPct: 44, callM: '$76M', putM: '$97M' },
    { ticker: 'MU', callPct: 41, callM: '$24M', putM: '$35M' }
  ];

  const ROTATION_SERIES = {
    '1D': {
      labels: ['09:30', '10:30', '11:30', '12:30', '13:30', '14:30', '15:30'],
      cohorts: [
        { name: 'Fabless Semis', color: '#16a34a', points: [0, 0.45, 0.92, 1.18, 1.62, 2.04, 2.34] },
        { name: 'Mag7 Core', color: '#1d4ed8', points: [0, 0.22, 0.48, 0.65, 0.91, 1.10, 1.28] },
        { name: 'Foundry & Equip', color: '#7c3aed', points: [0, 0.30, 0.51, 0.72, 1.05, 1.29, 1.46] },
        { name: 'Memory', color: '#d97706', points: [0, -0.18, -0.35, -0.22, -0.48, -0.55, -0.62] },
        { name: 'SPY Benchmark', color: '#64748b', points: [0, 0.08, 0.19, 0.24, 0.31, 0.42, 0.48] }
      ]
    },
    '1W': {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      cohorts: [
        { name: 'Fabless Semis', color: '#16a34a', points: [0, 1.4, 2.9, 4.3, 5.82] },
        { name: 'Mag7 Core', color: '#1d4ed8', points: [0, 0.8, 1.6, 2.5, 3.14] },
        { name: 'Foundry & Equip', color: '#7c3aed', points: [0, 1.1, 2.2, 3.0, 3.95] },
        { name: 'Memory', color: '#d97706', points: [0, 0.3, -0.4, -0.8, -1.15] },
        { name: 'SPY Benchmark', color: '#64748b', points: [0, 0.4, 0.7, 1.1, 1.42] }
      ]
    },
    '1M': {
      labels: ['W1', 'W2', 'W3', 'W4'],
      cohorts: [
        { name: 'Fabless Semis', color: '#16a34a', points: [0, 3.4, 7.6, 11.4] },
        { name: 'Mag7 Core', color: '#1d4ed8', points: [0, 2.1, 5.2, 7.85] },
        { name: 'Foundry & Equip', color: '#7c3aed', points: [0, 2.5, 5.1, 8.2] },
        { name: 'Memory', color: '#d97706', points: [0, -0.8, 0.6, 1.9] },
        { name: 'SPY Benchmark', color: '#64748b', points: [0, 1.0, 2.2, 3.45] }
      ]
    },
    '1Q': {
      labels: ['M1', 'M2', 'M3'],
      cohorts: [
        { name: 'Fabless Semis', color: '#16a34a', points: [0, 11.4, 24.6] },
        { name: 'Mag7 Core', color: '#1d4ed8', points: [0, 7.9, 16.2] },
        { name: 'Foundry & Equip', color: '#7c3aed', points: [0, 9.2, 19.1] },
        { name: 'Memory', color: '#d97706', points: [0, 2.1, 6.4] },
        { name: 'SPY Benchmark', color: '#64748b', points: [0, 4.1, 8.8] }
      ]
    }
  };

  const BRIEFINGS = [
    {
      time: 'Closing Tape · 15:45 ET',
      title: 'Semis ASIC & Optical Sweeps Outpace Broad Mega-Cap Flow',
      body: 'Institutional call buying concentrated in NVDA, AVGO, and MRVL at 2.14x call-to-put notional.'
    },
    {
      time: 'Midday Desk · 12:30 ET',
      title: 'Mag7 Bifurcation: Cloud AI Leaders Bid While EV & Memory Hedge',
      body: 'MSFT, AMZN, and META absorbed +$1.09B net institutional inflow while TSLA and MU saw put protection.'
    }
  ];

  const state = {
    activeTab: 'markets',
    viewMode: 'mobile',
    greedPeriod: 'today',
    heatmapGroup: 'all',
    selectedTicker: IMPORTED_FOCUS[0] || 'NVDA',
    search: '',
    refreshIntervalSec: 20,
    lastSyncedAt: 0,
    feedStatus: 'loading',
    syncNotice: 'Syncing live quotes from Finnhub…',
    isRefreshing: false,
    sparkHistory: {},
    bmType: 'all',
    bmSentiment: 'all',
    bmMinSize: 0,
    optSide: 'all',
    horizon: '1Y',
    benchmark: 'SPY',
    holdings: [
      { ticker: 'NVDA', weight: 30 },
      { ticker: 'MSFT', weight: 25 },
      { ticker: 'AVGO', weight: 20 },
      { ticker: 'AAPL', weight: 15 },
      { ticker: 'META', weight: 10 }
    ],
    chatMessages: [
      {
        role: 'model',
        text: 'Ready to review your Mag7 & Semis portfolio with live Finnhub spot prices. Ask whether to rebalance weights or evaluate buying/selling specific call or put strikes.'
      }
    ],
    chatLoading: false,
    timeframe: '1D',
    rules: [
      { id: 1, ticker: 'NVDA', kind: 'Options Sweep', thresholdM: 2.5, active: true },
      { id: 2, ticker: 'AVGO', kind: 'Dark Pool Block', thresholdM: 3.0, active: true }
    ],
    chainTicker: 'NVDA',
    chainExpiry: '2027-01-15',
    chainSide: 'calls'
  };

  let refreshTimerId = null;

  function readStorage(key) {
    try {
      return window.localStorage ? window.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      if (window.localStorage) window.localStorage.setItem(key, value);
    } catch {
      // Ignore storage errors inside opaque-origin preview iframes
    }
  }

  function escapeHtml(val) {
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMarkdownReply(text) {
    const escaped = escapeHtml(text);
    const withBold = escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    return withBold.replace(/\n/g, '<br />');
  }

  function formatNotional(amount) {
    if (Math.abs(amount) >= 1e6) return '$' + (amount / 1e6).toFixed(2) + 'M';
    if (Math.abs(amount) >= 1e3) return '$' + (amount / 1e3).toFixed(0) + 'K';
    return '$' + amount.toFixed(0);
  }

  function resolveApiUrl(path) {
    if (
      window.location.protocol !== 'about:' &&
      window.location.origin &&
      window.location.origin !== 'null' &&
      !window.location.hostname.endsWith('github.io')
    ) {
      return path;
    }
    return DEFAULT_API_BASE.replace(/\/+$/, '') + path;
  }

  function formatClock(ts) {
    if (!ts) return '—';
    try {
      return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return '—';
    }
  }

  function updateSyncStatusUi() {
    const el = document.getElementById('live-sync-status');
    const btn = document.getElementById('manual-refresh-btn');
    const sel = document.getElementById('refresh-interval');
    if (sel) sel.value = String(state.refreshIntervalSec);
    if (btn) {
      btn.disabled = state.isRefreshing;
      btn.textContent = state.isRefreshing ? 'Syncing…' : 'Refresh';
    }
    if (!el) return;
    el.className = 'sync-state ' + (state.feedStatus === 'live' ? 'live' : state.feedStatus === 'cached' ? 'cached' : '');
    el.textContent = state.syncNotice;
  }

  function buildIntradaySpark(ticker, q) {
    const hist = Array.isArray(state.sparkHistory[ticker]) ? state.sparkHistory[ticker].slice(-14) : [];
    const baseAnchors = [q.pc, q.o, q.l, q.h].filter((n) => typeof n === 'number' && n > 0);
    const combined = baseAnchors.concat(hist);
    if (combined[combined.length - 1] !== q.c) {
      combined.push(q.c);
    }
    return combined.length >= 2 ? combined : [q.pc || q.c, q.c];
  }

  function applyQuoteSnapshot(quotes, profiles, fetchedAt) {
    if (!quotes || typeof quotes !== 'object') return false;
    let applied = 0;

    for (const eq of EQUITIES) {
      const q = quotes[eq.ticker];
      if (!q || typeof q.c !== 'number' || q.c <= 0) continue;
      applied += 1;

      const pc = typeof q.pc === 'number' && q.pc > 0 ? q.pc : q.c;
      const o = typeof q.o === 'number' && q.o > 0 ? q.o : pc;
      const h = typeof q.h === 'number' && q.h > 0 ? q.h : q.c;
      const l = typeof q.l === 'number' && q.l > 0 ? q.l : q.c;

      eq.price = Number(q.c.toFixed(2));
      eq.prevClose = Number(pc.toFixed(2));
      eq.open = Number(o.toFixed(2));
      eq.high = Number(h.toFixed(2));
      eq.low = Number(l.toFixed(2));
      eq.changePct = Number((typeof q.dp === 'number' ? q.dp : ((q.c - pc) / pc) * 100).toFixed(2));
      eq.vwap = Number(((h + l + q.c) / 3).toFixed(2));

      const prof = profiles && profiles[eq.ticker];
      if (prof && typeof prof.marketCapB === 'number' && prof.marketCapB > 0) {
        eq.capB = Math.round(prof.marketCapB);
      } else {
        eq.capB = Math.max(1, Math.round(eq.baseCapB * (q.c / eq.basePrice)));
      }
      if (prof && typeof prof.name === 'string' && prof.name.trim()) {
        eq.company = prof.name.trim();
      }

      const prevTicks = Array.isArray(state.sparkHistory[eq.ticker]) ? state.sparkHistory[eq.ticker] : [];
      if (prevTicks.length === 0 || Math.abs(prevTicks[prevTicks.length - 1] - eq.price) > 0.001) {
        prevTicks.push(eq.price);
        state.sparkHistory[eq.ticker] = prevTicks.slice(-16);
      }
      eq.spark = buildIntradaySpark(eq.ticker, { c: eq.price, pc, o, h, l });
    }

    for (const sym of Object.keys(BENCHMARKS)) {
      const q = quotes[sym];
      if (q && typeof q.c === 'number' && q.c > 0) {
        const pc = typeof q.pc === 'number' && q.pc > 0 ? q.pc : q.c;
        BENCHMARKS[sym].price = Number(q.c.toFixed(2));
        BENCHMARKS[sym].changePct = Number((typeof q.dp === 'number' ? q.dp : ((q.c - pc) / pc) * 100).toFixed(2));
      }
    }

    if (fetchedAt) state.lastSyncedAt = fetchedAt;
    return applied > 0;
  }

  function hydrateCachedQuotes() {
    const raw = readStorage(CACHE_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed.refreshIntervalSec === 'number') {
        state.refreshIntervalSec = [15, 20, 30, 0].includes(parsed.refreshIntervalSec) ? parsed.refreshIntervalSec : 20;
      }
      if (parsed.sparkHistory && typeof parsed.sparkHistory === 'object') {
        state.sparkHistory = parsed.sparkHistory;
      }
      if (parsed.quotes && applyQuoteSnapshot(parsed.quotes, parsed.profiles || {}, parsed.lastSyncedAt || 0)) {
        state.feedStatus = 'cached';
        state.syncNotice = 'Cached quotes (' + formatClock(state.lastSyncedAt) + ') · Fetching Finnhub live…';
      }
    } catch {
      // Ignore malformed cache
    }
  }

  function persistQuoteCache(quotes, profiles, fetchedAt) {
    writeStorage(
      CACHE_KEY,
      JSON.stringify({
        quotes,
        profiles,
        sparkHistory: state.sparkHistory,
        lastSyncedAt: fetchedAt,
        refreshIntervalSec: state.refreshIntervalSec,
      })
    );
  }

  function renderLiveAffectedViews() {
    renderGreedIndex();
    renderTreemap();
    renderWatchlist();
    renderBacktest();
    renderChain();
  }

  async function fetchLiveQuotes(isManual) {
    if (state.isRefreshing) return;
    state.isRefreshing = true;
    updateSyncStatusUi();

    const allSymbols = EQUITIES.map((e) => e.ticker).concat(Object.keys(BENCHMARKS)).join(',');
    try {
      const res = await fetch(resolveApiUrl('/api/market/quotes?symbols=' + encodeURIComponent(allSymbols)));
      const text = await res.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = null;
      }

      if (!res.ok || !data || !data.quotes) {
        const errMsg = (data && data.error) ? data.error : 'Unable to reach Finnhub market proxy.';
        state.feedStatus = 'cached';
        state.syncNotice = state.lastSyncedAt
          ? 'Cached (' + formatClock(state.lastSyncedAt) + ') · ' + errMsg
          : 'Baseline prices · ' + errMsg;
        return;
      }

      const ok = applyQuoteSnapshot(data.quotes, data.profiles || {}, data.fetchedAt || Date.now());
      if (ok) {
        persistQuoteCache(data.quotes, data.profiles || {}, state.lastSyncedAt);
        if (data.warning) {
          state.feedStatus = 'cached';
          state.syncNotice = 'Cached Finnhub (' + formatClock(state.lastSyncedAt) + ') · ' + data.warning;
        } else {
          state.feedStatus = 'live';
          const cadenceLabel = state.refreshIntervalSec > 0 ? 'Auto ' + state.refreshIntervalSec + 's' : 'Auto Off';
          state.syncNotice = 'Finnhub Live · Updated ' + formatClock(state.lastSyncedAt) + ' · ' + cadenceLabel;
        }
        renderLiveAffectedViews();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      state.feedStatus = 'cached';
      state.syncNotice = state.lastSyncedAt
        ? 'Cached (' + formatClock(state.lastSyncedAt) + ') · ' + msg + ' (Retrying automatically)'
        : 'Offline fallback · ' + msg;
    } finally {
      state.isRefreshing = false;
      updateSyncStatusUi();
      if (isManual) scheduleAutoRefresh();
    }
  }

  function scheduleAutoRefresh() {
    if (refreshTimerId) {
      window.clearInterval(refreshTimerId);
      refreshTimerId = null;
    }
    if (state.refreshIntervalSec > 0) {
      refreshTimerId = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void fetchLiveQuotes(false);
        }
      }, state.refreshIntervalSec * 1000);
    }
  }

  function switchTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    const target = document.getElementById('tab-' + tabId);
    if (target) target.classList.add('active');

    document.querySelectorAll('.tab-trigger, .bottom-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
    });
  }

  function getLiveGreedData() {
    if (state.greedPeriod !== 'today' || state.feedStatus === 'loading') {
      return GREED_DATA[state.greedPeriod] || GREED_DATA.today;
    }
    const advancers = EQUITIES.filter((e) => e.changePct > 0).length;
    const avgPct = EQUITIES.reduce((s, e) => s + e.changePct, 0) / EQUITIES.length;
    const breadthScore = Math.round((advancers / EQUITIES.length) * 100);
    const momentumScore = Math.max(10, Math.min(95, Math.round(52 + avgPct * 12)));
    const semiSpread = BENCHMARKS.SOXX.changePct - BENCHMARKS.SPY.changePct;
    const riskAppetiteScore = Math.max(15, Math.min(95, Math.round(54 + semiSpread * 10)));
    const composite = Math.max(8, Math.min(96, Math.round(breadthScore * 0.35 + momentumScore * 0.4 + riskAppetiteScore * 0.25)));
    const label = composite >= 75 ? 'Extreme Greed' : composite >= 58 ? 'Greed' : composite <= 25 ? 'Extreme Fear' : composite <= 42 ? 'Fear' : 'Neutral';

    return {
      score: composite,
      label,
      factors: [
        { name: 'Live Breadth', val: advancers + '/' + EQUITIES.length + ' Advancing' },
        { name: 'Session Momentum', val: (avgPct >= 0 ? '+' : '') + avgPct.toFixed(2) + '% Avg' },
        { name: 'SOXX vs SPY', val: (semiSpread >= 0 ? '+' : '') + semiSpread.toFixed(2) + '% Spread' },
        { name: 'Put / Call Demand', val: '58 · Call Bias' }
      ]
    };
  }

  function renderGreedIndex() {
    const data = getLiveGreedData();
    const gaugeHost = document.getElementById('greed-gauge-host');
    const factorsHost = document.getElementById('greed-factors');
    if (!gaugeHost || !factorsHost) return;

    const pct = Math.max(0, Math.min(100, data.score)) / 100;
    const angleDeg = -90 + pct * 180;
    const rad = (angleDeg - 90) * (Math.PI / 180);
    const nx = 110 + 72 * Math.cos(rad);
    const ny = 105 + 72 * Math.sin(rad);
    const scoreColor = data.score >= 60 ? '#16a34a' : data.score <= 40 ? '#dc2626' : '#d97706';

    gaugeHost.innerHTML =
      '<svg viewBox="0 0 220 128" role="img" aria-label="MoneyVest Greed Index ' + data.score + '">' +
        '<path d="M 26 105 A 84 84 0 0 1 78 28" fill="none" stroke="#dc2626" stroke-width="14" stroke-linecap="round" />' +
        '<path d="M 84 26 A 84 84 0 0 1 136 26" fill="none" stroke="#d97706" stroke-width="14" />' +
        '<path d="M 142 28 A 84 84 0 0 1 194 105" fill="none" stroke="#16a34a" stroke-width="14" stroke-linecap="round" />' +
        '<line x1="110" y1="105" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '" stroke="var(--text)" stroke-width="3" stroke-linecap="round" />' +
        '<circle cx="110" cy="105" r="5" fill="var(--text)" />' +
        '<text x="110" y="84" text-anchor="middle" fill="' + scoreColor + '" font-size="24" font-weight="700" font-family="JetBrains Mono, monospace">' + data.score + '</text>' +
        '<text x="110" y="122" text-anchor="middle" fill="var(--text-muted)" font-size="11" font-weight="600" font-family="DM Sans, sans-serif">' + escapeHtml(data.label) + ' · MoneyVest Index</text>' +
      '</svg>';

    factorsHost.innerHTML = data.factors
      .map((f) =>
        '<div class="factor-item">' +
          '<span class="factor-label">' + escapeHtml(f.name) + '</span>' +
          '<strong class="factor-val mono">' + escapeHtml(f.val) + '</strong>' +
        '</div>'
      )
      .join('');
  }

  function tileColors(changePct) {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (changePct >= 2.0) return { bg: '#15803d', fg: '#ffffff' };
    if (changePct >= 0.75) return { bg: '#22c55e', fg: '#052e16' };
    if (changePct > 0) return { bg: isDark ? '#14532d' : '#dcfce7', fg: isDark ? '#bbf7d0' : '#14532d' };
    if (changePct <= -1.2) return { bg: '#dc2626', fg: '#ffffff' };
    if (changePct < 0) return { bg: isDark ? '#7f1d1d' : '#fee2e2', fg: isDark ? '#fecaca' : '#7f1d1d' };
    return { bg: 'var(--surface-alt)', fg: 'var(--text)' };
  }

  function renderTreemap() {
    const host = document.getElementById('treemap-host');
    const bar = document.getElementById('selected-equity-bar');
    if (!host || !bar) return;

    const items = EQUITIES.filter((e) => state.heatmapGroup === 'all' || e.group === state.heatmapGroup)
      .slice()
      .sort((a, b) => b.capB - a.capB);

    const rows = [];
    const perRow = state.viewMode === 'mobile' ? 3 : 5;
    for (let i = 0; i < items.length; i += perRow) {
      rows.push(items.slice(i, i + perRow));
    }

    const totalCap = items.reduce((s, x) => s + x.capB, 0) || 1;

    host.innerHTML = rows
      .map((row) => {
        const rowCap = row.reduce((s, x) => s + x.capB, 0);
        const rowH = Math.max(66, Math.round((rowCap / totalCap) * (state.viewMode === 'mobile' ? 270 : 320)));
        const tiles = row
          .map((eq) => {
            const pctWidth = ((eq.capB / rowCap) * 100).toFixed(2);
            const colors = tileColors(eq.changePct);
            const selected = eq.ticker === state.selectedTicker ? 'selected' : '';
            const sign = eq.changePct >= 0 ? '+' : '';
            return '<button type="button" class="treemap-tile ' + selected + '" data-hm-ticker="' + escapeHtml(eq.ticker) + '" style="flex: 0 0 calc(' + pctWidth + '% - 3px); height:' + rowH + 'px; background:' + colors.bg + '; color:' + colors.fg + ';">' +
              '<span class="tile-sym">' + escapeHtml(eq.ticker) + '</span>' +
              '<span><span class="tile-pct">' + sign + eq.changePct.toFixed(2) + '%</span><br /><span class="tile-cap">$' + eq.capB + 'B</span></span>' +
            '</button>';
          })
          .join('');
        return '<div class="treemap-row">' + tiles + '</div>';
      })
      .join('');

    const sel = EQUITIES.find((e) => e.ticker === state.selectedTicker) || EQUITIES[0];
    bar.innerHTML =
      '<div class="selected-metrics">' +
        '<div><span>Selected</span><strong class="mono">' + escapeHtml(sel.ticker) + ' · ' + escapeHtml(sel.company) + '</strong></div>' +
        '<div><span>Price</span><strong class="mono">$' + sel.price.toFixed(2) + '</strong></div>' +
        '<div><span>VWAP</span><strong class="mono">$' + sel.vwap.toFixed(2) + '</strong></div>' +
        '<div><span>Dark Pool</span><strong class="mono">' + sel.darkPoolPct.toFixed(1) + '%</strong></div>' +
      '</div>' +
      '<button type="button" class="btn btn-primary btn-sm" id="jump-to-chain">Open ' + escapeHtml(sel.ticker) + ' Chain</button>';

    const jumpBtn = document.getElementById('jump-to-chain');
    if (jumpBtn) {
      jumpBtn.addEventListener('click', () => {
        state.chainTicker = sel.ticker;
        const selEl = document.getElementById('chain-ticker');
        if (selEl) selEl.value = sel.ticker;
        renderChain();
        switchTab('chain');
      });
    }
  }

  function buildSparkline(points, isUp) {
    const min = Math.min(...points);
    const max = Math.max(...points);
    const span = max - min || 1;
    const coords = points
      .map((val, i) => ((i / (points.length - 1)) * 60 + 2).toFixed(1) + ',' + (18 - ((val - min) / span) * 14).toFixed(1))
      .join(' ');
    const stroke = isUp ? 'var(--positive)' : 'var(--negative)';
    return '<svg width="64" height="20" viewBox="0 0 64 20" aria-hidden="true"><polyline fill="none" stroke="' + stroke + '" stroke-width="1.6" points="' + coords + '" /></svg>';
  }

  function renderWatchlist() {
    const tbody = document.getElementById('watchlist-body');
    if (!tbody) return;
    const q = state.search.trim().toLowerCase();
    const rows = EQUITIES.filter(
      (e) =>
        (state.heatmapGroup === 'all' || e.group === state.heatmapGroup) &&
        (!q || e.ticker.toLowerCase().includes(q) || e.company.toLowerCase().includes(q))
    );

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6">No equities match your search.</td></tr>';
      return;
    }

    tbody.innerHTML = rows
      .map((item) => {
        const up = item.changePct >= 0;
        const bias = item.netFlowM > 50 ? 'Accumulation' : item.netFlowM < -20 ? 'Distribution' : 'Neutral';
        const biasCls = item.netFlowM > 50 ? 'positive' : item.netFlowM < -20 ? 'negative' : '';
        return '<tr data-watch-ticker="' + escapeHtml(item.ticker) + '">' +
          '<td class="mono"><strong>' + escapeHtml(item.ticker) + '</strong></td>' +
          '<td class="num mono">$' + item.price.toFixed(2) + '</td>' +
          '<td class="num mono ' + (up ? 'positive' : 'negative') + '">' + (up ? '+' : '') + item.changePct.toFixed(2) + '%</td>' +
          '<td class="num mono">' + item.relVol.toFixed(2) + 'x</td>' +
          '<td class="' + biasCls + '">' + bias + '</td>' +
          '<td class="num">' + buildSparkline(item.spark, up) + '</td>' +
        '</tr>';
      })
      .join('');
  }

  function renderBigMoney() {
    const tbody = document.getElementById('big-money-body');
    if (!tbody) return;
    const rows = BIG_MONEY_DATA.filter((r) => {
      const typeOk = state.bmType === 'all' || r.kind === state.bmType;
      const sentOk = state.bmSentiment === 'all' || r.signal === state.bmSentiment;
      const sizeOk = r.notional >= state.bmMinSize;
      return typeOk && sentOk && sizeOk;
    });

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6">No institutional prints match your filters.</td></tr>';
      return;
    }

    tbody.innerHTML = rows
      .map((r) => {
        const cls = r.signal === 'Bullish' ? 'positive' : r.signal === 'Bearish' ? 'negative' : 'warning';
        return '<tr>' +
          '<td class="mono">' + escapeHtml(r.time) + '</td>' +
          '<td class="mono"><strong>' + escapeHtml(r.ticker) + '</strong></td>' +
          '<td class="mono">' + escapeHtml(r.venue) + '</td>' +
          '<td class="num mono">' + formatNotional(r.notional) + '</td>' +
          '<td class="' + cls + '">' + escapeHtml(r.signal) + '</td>' +
          '<td>' + escapeHtml(r.note) + '</td>' +
        '</tr>';
      })
      .join('');
  }

  function renderOptionsTab() {
    const tbody = document.getElementById('options-body');
    const splitHost = document.getElementById('options-split-bars');
    if (tbody) {
      const rows = OPTIONS_SWEEPS.filter((r) => state.optSide === 'all' || r.side === state.optSide);
      tbody.innerHTML = rows
        .map((r) => {
          const cls = r.bias === 'Bullish' ? 'positive' : 'negative';
          return '<tr>' +
            '<td class="mono">' + escapeHtml(r.time) + '</td>' +
            '<td class="mono"><strong>' + escapeHtml(r.ticker) + '</strong></td>' +
            '<td class="mono">' + escapeHtml(r.contract) + '</td>' +
            '<td class="num mono">' + formatNotional(r.premium) + '</td>' +
            '<td class="num mono">' + escapeHtml(r.volOi) + '</td>' +
            '<td class="' + cls + '">' + escapeHtml(r.bias) + '</td>' +
          '</tr>';
        })
        .join('');
    }
    if (splitHost) {
      splitHost.innerHTML = OPTION_SPLITS.map((s) =>
        '<div class="split-row">' +
          '<div class="split-labels"><strong class="mono">' + escapeHtml(s.ticker) + '</strong><span class="mono">Calls ' + escapeHtml(s.callM) + ' · Puts ' + escapeHtml(s.putM) + '</span></div>' +
          '<div class="split-track"><div class="split-call-fill" style="width:' + s.callPct + '%"></div></div>' +
        '</div>'
      ).join('');
    }
  }

  function computeBacktest() {
    const totalW = state.holdings.reduce((s, h) => s + Math.max(0, Number(h.weight) || 0), 0) || 1;
    const yearsMap = { '3M': 0.25, '6M': 0.5, '1Y': 1.0, '3Y': 3.0 };
    const yrs = yearsMap[state.horizon] || 1.0;

    let weightedAnn = 0;
    let weightedVol = 0;
    let weightedLiveDayPct = 0;
    for (const h of state.holdings) {
      const eq = EQUITIES.find((e) => e.ticker === h.ticker) || EQUITIES[0];
      const w = (Math.max(0, Number(h.weight) || 0)) / totalW;
      weightedAnn += w * (eq.annRet + (eq.changePct / 100) * 0.5);
      weightedVol += w * eq.vol;
      weightedLiveDayPct += w * eq.changePct;
    }

    const benchInfo = BENCHMARKS[state.benchmark] || BENCHMARKS.SPY;
    const benchAnn = benchInfo.annRet + (benchInfo.changePct / 100) * 0.5;

    const totalReturn = (Math.pow(1 + weightedAnn, yrs) - 1) * 100;
    const benchTotal = (Math.pow(1 + benchAnn, yrs) - 1) * 100;
    const maxDd = -(weightedVol * Math.sqrt(yrs) * 44);
    const sharpe = (weightedAnn - 0.04) / (weightedVol || 0.2);
    const alpha = totalReturn - benchTotal;

    const steps = 12;
    const portCurve = [];
    const benchCurve = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const wave = Math.sin(i * 1.15) * (weightedVol * 4.5 * Math.sin(t * Math.PI));
      const pVal = 100 + totalReturn * t + wave;
      const bVal = 100 + benchTotal * t + Math.sin(i * 0.9) * 2.2;
      portCurve.push(Number(pVal.toFixed(1)));
      benchCurve.push(Number(bVal.toFixed(1)));
    }

    return {
      todayLivePct: (weightedLiveDayPct >= 0 ? '+' : '') + weightedLiveDayPct.toFixed(2) + '%',
      todayPositive: weightedLiveDayPct >= 0,
      totalReturn: (totalReturn >= 0 ? '+' : '') + totalReturn.toFixed(1) + '%',
      cagr: (weightedAnn * 100).toFixed(1) + '%',
      maxDrawdown: maxDd.toFixed(1) + '%',
      sharpe: sharpe.toFixed(2),
      alpha: (alpha >= 0 ? '+' : '') + alpha.toFixed(1) + '%',
      portCurve,
      benchCurve
    };
  }

  function renderBacktest() {
    const addSelect = document.getElementById('bt-add-ticker');
    if (addSelect && addSelect.options.length === 0) {
      addSelect.innerHTML = EQUITIES.map((e) => '<option value="' + escapeHtml(e.ticker) + '">' + escapeHtml(e.ticker) + ' · ' + escapeHtml(e.company) + '</option>').join('');
    }

    const holdingsHost = document.getElementById('bt-holdings-list');
    if (holdingsHost) {
      holdingsHost.innerHTML = state.holdings
        .map((h, idx) => {
          const eq = EQUITIES.find((e) => e.ticker === h.ticker);
          const spotTag = eq ? ' · $' + eq.price.toFixed(2) : '';
          return '<div class="holding-row">' +
            '<strong class="mono">' + escapeHtml(h.ticker) + '<span style="font-weight:400;color:var(--text-muted);font-size:0.75rem">' + spotTag + '</span></strong>' +
            '<div class="holding-controls">' +
              '<input type="number" min="0" max="100" value="' + h.weight + '" data-holding-idx="' + idx + '" class="holding-weight-input" aria-label="Weight for ' + escapeHtml(h.ticker) + '" />' +
              '<span class="mono">%</span>' +
              '<button type="button" class="btn btn-secondary btn-sm remove-holding-btn" data-remove-idx="' + idx + '">Remove</button>' +
            '</div>' +
          '</div>';
        })
        .join('');
    }

    const bt = computeBacktest();
    const metricsHost = document.getElementById('bt-metrics');
    if (metricsHost) {
      metricsHost.innerHTML =
        '<div class="bt-stat"><span>Today (Live)</span><strong class="mono ' + (bt.todayPositive ? 'positive' : 'negative') + '">' + bt.todayLivePct + '</strong></div>' +
        '<div class="bt-stat"><span>Total Return (' + escapeHtml(state.horizon) + ')</span><strong class="mono positive">' + bt.totalReturn + '</strong></div>' +
        '<div class="bt-stat"><span>Alpha vs ' + escapeHtml(state.benchmark) + '</span><strong class="mono ' + (bt.alpha.startsWith('+') ? 'positive' : 'negative') + '">' + bt.alpha + '</strong></div>' +
        '<div class="bt-stat"><span>Sharpe / Max DD</span><strong class="mono">' + bt.sharpe + ' · ' + bt.maxDrawdown + '</strong></div>';
    }

    const chartHost = document.getElementById('bt-chart-host');
    if (chartHost) {
      const all = bt.portCurve.concat(bt.benchCurve);
      const min = Math.min(...all);
      const max = Math.max(...all);
      const span = max - min || 1;
      const w = 440;
      const h = 175;
      const pad = 22;
      const toPts = (arr) =>
        arr
          .map((v, i) => {
            const x = (pad + (i / (arr.length - 1)) * (w - pad * 2)).toFixed(1);
            const y = (h - pad - ((v - min) / span) * (h - pad * 2)).toFixed(1);
            return x + ',' + y;
          })
          .join(' ');

      const benchSpot = BENCHMARKS[state.benchmark] ? ' ($' + BENCHMARKS[state.benchmark].price.toFixed(2) + ')' : '';
      chartHost.innerHTML =
        '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Backtest curve vs benchmark">' +
          '<line x1="' + pad + '" y1="' + (h - pad) + '" x2="' + (w - pad) + '" y2="' + (h - pad) + '" stroke="var(--border)" />' +
          '<polyline fill="none" stroke="#64748b" stroke-width="1.8" stroke-dasharray="4 3" points="' + toPts(bt.benchCurve) + '" />' +
          '<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="' + toPts(bt.portCurve) + '" />' +
          '<text x="' + pad + '" y="14" fill="var(--accent)" font-size="10" font-weight="600" font-family="DM Sans, sans-serif">Portfolio (' + bt.totalReturn + ')</text>' +
          '<text x="' + (w - pad) + '" y="14" text-anchor="end" fill="#64748b" font-size="10" font-family="DM Sans, sans-serif">' + escapeHtml(state.benchmark) + benchSpot + ' Benchmark</text>' +
        '</svg>';
    }

    renderChatLog();
  }

  function renderChatLog() {
    const log = document.getElementById('gemini-chat-log');
    if (!log) return;
    const html = state.chatMessages
      .map((m) => {
        const cls = m.role === 'user' ? 'user' : m.role === 'error' ? 'error' : 'model';
        return '<div class="chat-msg ' + cls + '">' + formatMarkdownReply(m.text) + '</div>';
      })
      .join('');
    log.innerHTML = html + (state.chatLoading ? '<div class="chat-msg model">Analyzing live spots &amp; strike context…</div>' : '');
    log.scrollTop = log.scrollHeight;
  }

  async function sendGeminiQuestion(questionText) {
    const trimmed = questionText.trim();
    if (!trimmed || state.chatLoading) return;

    state.chatMessages.push({ role: 'user', text: trimmed });
    state.chatLoading = true;
    renderChatLog();

    const bt = computeBacktest();
    const greed = getLiveGreedData();

    const payloadMessages = state.chatMessages
      .filter((m) => m.role === 'user' || m.role === 'model')
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text }));

    const liveSpots = {};
    for (const eq of EQUITIES) {
      liveSpots[eq.ticker] = {
        price: eq.price,
        dayPct: eq.changePct,
        high: eq.high,
        low: eq.low
      };
    }

    try {
      const res = await fetch(resolveApiUrl('/api/gemini/backtest'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: payloadMessages,
          context: {
            quoteFeedStatus: state.feedStatus,
            lastSyncedAt: state.lastSyncedAt ? new Date(state.lastSyncedAt).toISOString() : null,
            portfolio: state.holdings,
            horizon: state.horizon,
            benchmark: state.benchmark,
            benchmarks: BENCHMARKS,
            liveSpots,
            backtestMetrics: {
              todayLivePct: bt.todayLivePct,
              totalReturn: bt.totalReturn,
              cagr: bt.cagr,
              maxDrawdown: bt.maxDrawdown,
              sharpe: bt.sharpe,
              alpha: bt.alpha,
            },
            moneyVestGreedIndex: greed,
            selectedChainTicker: state.chainTicker,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gemini request failed.');
      }
      state.chatMessages.push({ role: 'model', text: data.reply || 'No reply received.' });
    } catch (err) {
      state.chatMessages.push({
        role: 'error',
        text: err instanceof Error ? err.message : 'Unable to reach Gemini strategy service.',
      });
    } finally {
      state.chatLoading = false;
      renderChatLog();
    }
  }

  function renderPulse() {
    const series = ROTATION_SERIES[state.timeframe];
    const legendHost = document.getElementById('rotation-legend');
    const chartHost = document.getElementById('rotation-chart');
    if (series && legendHost && chartHost) {
      legendHost.innerHTML = series.cohorts
        .map((c) => '<span class="legend-item"><span class="legend-swatch" style="background:' + c.color + '"></span>' + escapeHtml(c.name) + '</span>')
        .join('');

      const vals = series.cohorts.flatMap((c) => c.points);
      const min = Math.min(...vals, 0);
      const max = Math.max(...vals, 1);
      const span = max - min || 1;
      const w = 480;
      const h = 195;
      const pad = 28;

      const lines = series.cohorts
        .map((c) => {
          const pts = c.points
            .map((v, i) => (pad + (i / (c.points.length - 1)) * (w - pad * 2)).toFixed(1) + ',' + (h - pad - ((v - min) / span) * (h - pad * 2)).toFixed(1))
            .join(' ');
          return '<polyline fill="none" stroke="' + c.color + '" stroke-width="2" points="' + pts + '" />';
        })
        .join('');

      chartHost.innerHTML =
        '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Sector rotation">' +
          '<line x1="' + pad + '" y1="' + (h - pad) + '" x2="' + (w - pad) + '" y2="' + (h - pad) + '" stroke="var(--border)" />' +
          lines +
        '</svg>';
    }

    const rulesList = document.getElementById('alert-rules-list');
    if (rulesList) {
      rulesList.innerHTML = state.rules
        .map((r) =>
          '<li class="rule-item">' +
            '<span><strong class="mono">' + escapeHtml(r.ticker) + '</strong> · ' + escapeHtml(r.kind) + ' ≥ $' + r.thresholdM.toFixed(1) + 'M</span>' +
            '<button type="button" class="btn btn-secondary btn-sm remove-rule-btn" data-rule-id="' + r.id + '">Remove</button>' +
          '</li>'
        )
        .join('');
    }

    const briefings = document.getElementById('briefings-list');
    if (briefings) {
      briefings.innerHTML = BRIEFINGS.map((b) =>
        '<article class="briefing-item">' +
          '<div class="briefing-meta">' + escapeHtml(b.time) + '</div>' +
          '<div class="briefing-title">' + escapeHtml(b.title) + '</div>' +
          '<p class="briefing-body">' + escapeHtml(b.body) + '</p>' +
        '</article>'
      ).join('');
    }
  }

  function getStrikeStep(price) {
    if (price >= 550) return 15;
    if (price >= 260) return 10;
    if (price >= 80) return 5;
    if (price >= 30) return 2.5;
    return 1;
  }

  function renderChain() {
    const tickerSelect = document.getElementById('chain-ticker');
    if (tickerSelect && tickerSelect.options.length === 0) {
      tickerSelect.innerHTML = EQUITIES.map((e) => '<option value="' + escapeHtml(e.ticker) + '">' + escapeHtml(e.ticker) + ' · ' + escapeHtml(e.company) + '</option>').join('');
      tickerSelect.value = state.chainTicker;
    }

    const eq = EQUITIES.find((e) => e.ticker === state.chainTicker) || EQUITIES[1];
    const spotBar = document.getElementById('chain-spot-bar');
    if (spotBar) {
      spotBar.innerHTML =
        '<span>Spot: <strong class="mono">$' + eq.price.toFixed(2) + '</strong></span>' +
        '<span>Day Range: <strong class="mono">$' + eq.low.toFixed(2) + ' – $' + eq.high.toFixed(2) + '</strong></span>' +
        '<span>Prev Close: <strong class="mono">$' + eq.prevClose.toFixed(2) + '</strong></span>' +
        '<span>Put/Call: <strong class="mono">' + eq.putCall.toFixed(2) + '</strong></span>' +
        '<span>Expiry: <strong class="mono">' + escapeHtml(state.chainExpiry) + '</strong></span>';
    }

    const tbody = document.getElementById('chain-body');
    if (!tbody) return;

    const step = getStrikeStep(eq.price);
    const baseStrike = Math.round(eq.price / step) * step;
    const offsets = [-3, -2, -1, 0, 1, 2, 3];
    const isCalls = state.chainSide === 'calls';

    tbody.innerHTML = offsets
      .map((off) => {
        const strike = Number((baseStrike + off * step).toFixed(2));
        const strikeLabelText = Number.isInteger(strike) ? String(strike) : strike.toFixed(2);
        const intrinsic = isCalls ? Math.max(0, eq.price - strike) : Math.max(0, strike - eq.price);
        const itm = intrinsic > 0;
        const timeVal = Math.max(0.8, eq.price * 0.032 - Math.abs(off) * (eq.price * 0.005));
        const mid = intrinsic + timeVal;
        const bid = Math.max(0.2, mid * 0.97).toFixed(2);
        const ask = (mid * 1.03).toFixed(2);
        const iv = (eq.vol * 100 + Math.abs(off) * 2.1).toFixed(1);
        const rawDelta = isCalls
          ? Math.max(0.12, Math.min(0.88, 0.52 - off * 0.11))
          : -Math.max(0.12, Math.min(0.88, 0.48 + off * 0.11));
        const delta = rawDelta.toFixed(2);
        const oi = Math.round((14 - Math.abs(off) * 2) * 1850);
        const label = strikeLabelText + (isCalls ? 'C' : 'P');

        return '<tr class="' + (itm ? 'itm-row' : '') + '">' +
          '<td class="num mono"><strong>$' + label + '</strong></td>' +
          '<td class="num mono">$' + bid + '</td>' +
          '<td class="num mono">$' + ask + '</td>' +
          '<td class="num mono">' + iv + '%</td>' +
          '<td class="num mono">' + delta + '</td>' +
          '<td class="num mono">' + oi.toLocaleString() + '</td>' +
          '<td class="num"><button type="button" class="btn btn-secondary btn-sm ask-strike-btn" data-strike-label="' + escapeHtml(label) + '" data-bid="' + bid + '" data-ask="' + ask + '" data-iv="' + iv + '" data-delta="' + delta + '">Ask Gemini</button></td>' +
        '</tr>';
      })
      .join('');
  }

  function wireEvents() {
    document.querySelectorAll('.tab-trigger, .bottom-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab');
        if (tab) switchTab(tab);
      });
    });

    const intervalSel = document.getElementById('refresh-interval');
    if (intervalSel) {
      intervalSel.addEventListener('change', (e) => {
        const nextSec = Number(e.target.value);
        state.refreshIntervalSec = [15, 20, 30, 0].includes(nextSec) ? nextSec : 20;
        const raw = readStorage(CACHE_KEY);
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            parsed.refreshIntervalSec = state.refreshIntervalSec;
            writeStorage(CACHE_KEY, JSON.stringify(parsed));
          } catch {
            // Ignore
          }
        }
        if (state.feedStatus === 'live' && state.lastSyncedAt) {
          const cadenceLabel = state.refreshIntervalSec > 0 ? 'Auto ' + state.refreshIntervalSec + 's' : 'Auto Off';
          state.syncNotice = 'Finnhub Live · Updated ' + formatClock(state.lastSyncedAt) + ' · ' + cadenceLabel;
        }
        updateSyncStatusUi();
        scheduleAutoRefresh();
      });
    }

    const manualRefreshBtn = document.getElementById('manual-refresh-btn');
    if (manualRefreshBtn) {
      manualRefreshBtn.addEventListener('click', () => {
        void fetchLiveQuotes(true);
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.refreshIntervalSec > 0) {
        const ageMs = Date.now() - (state.lastSyncedAt || 0);
        if (ageMs >= state.refreshIntervalSec * 1000) {
          void fetchLiveQuotes(false);
        }
      }
    });

    const viewToggle = document.getElementById('view-mode-toggle');
    if (viewToggle) {
      viewToggle.addEventListener('click', () => {
        state.viewMode = state.viewMode === 'mobile' ? 'pc' : 'mobile';
        document.documentElement.setAttribute('data-view', state.viewMode);
        viewToggle.textContent = state.viewMode === 'mobile' ? 'PC Mode' : 'Mobile Mode';
        renderTreemap();
      });
    }

    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', () => {
        const html = document.documentElement;
        const next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        html.setAttribute('data-theme', next);
        themeToggle.textContent = next === 'light' ? 'Dark' : 'Light';
        renderGreedIndex();
        renderTreemap();
      });
    }

    document.querySelectorAll('.greed-period-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.greed-period-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.greedPeriod = btn.getAttribute('data-period') || 'today';
        renderGreedIndex();
      });
    });

    document.querySelectorAll('.hm-filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.hm-filter-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.heatmapGroup = btn.getAttribute('data-group') || 'all';
        renderTreemap();
        renderWatchlist();
      });
    });

    const treemapHost = document.getElementById('treemap-host');
    if (treemapHost) {
      treemapHost.addEventListener('click', (e) => {
        const tile = e.target.closest('[data-hm-ticker]');
        if (!tile) return;
        state.selectedTicker = tile.getAttribute('data-hm-ticker') || 'NVDA';
        renderTreemap();
      });
    }

    const watchBody = document.getElementById('watchlist-body');
    if (watchBody) {
      watchBody.addEventListener('click', (e) => {
        const row = e.target.closest('[data-watch-ticker]');
        if (!row) return;
        state.selectedTicker = row.getAttribute('data-watch-ticker') || 'NVDA';
        renderTreemap();
      });
    }

    const searchInput = document.getElementById('watchlist-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.search = e.target.value || '';
        renderWatchlist();
      });
    }

    document.querySelectorAll('.bm-type-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.bm-type-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.bmType = btn.getAttribute('data-bm-type') || 'all';
        renderBigMoney();
      });
    });

    const bmSent = document.getElementById('bm-sentiment');
    if (bmSent) {
      bmSent.addEventListener('change', (e) => {
        state.bmSentiment = e.target.value;
        renderBigMoney();
      });
    }

    const bmSize = document.getElementById('bm-min-size');
    if (bmSize) {
      bmSize.addEventListener('change', (e) => {
        state.bmMinSize = Number(e.target.value) || 0;
        renderBigMoney();
      });
    }

    document.querySelectorAll('.opt-side-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.opt-side-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.optSide = btn.getAttribute('data-side') || 'all';
        renderOptionsTab();
      });
    });

    const btHorizon = document.getElementById('bt-horizon');
    if (btHorizon) {
      btHorizon.addEventListener('change', (e) => {
        state.horizon = e.target.value;
        renderBacktest();
      });
    }

    const btBench = document.getElementById('bt-benchmark');
    if (btBench) {
      btBench.addEventListener('change', (e) => {
        state.benchmark = e.target.value;
        renderBacktest();
      });
    }

    const btHoldings = document.getElementById('bt-holdings-list');
    if (btHoldings) {
      btHoldings.addEventListener('input', (e) => {
        const input = e.target.closest('[data-holding-idx]');
        if (!input) return;
        const idx = Number(input.getAttribute('data-holding-idx'));
        if (state.holdings[idx]) {
          state.holdings[idx].weight = Math.max(0, Number(input.value) || 0);
          const bt = computeBacktest();
          const metricsHost = document.getElementById('bt-metrics');
          if (metricsHost) {
            metricsHost.innerHTML =
              '<div class="bt-stat"><span>Today (Live)</span><strong class="mono ' + (bt.todayPositive ? 'positive' : 'negative') + '">' + bt.todayLivePct + '</strong></div>' +
              '<div class="bt-stat"><span>Total Return (' + escapeHtml(state.horizon) + ')</span><strong class="mono positive">' + bt.totalReturn + '</strong></div>' +
              '<div class="bt-stat"><span>Alpha vs ' + escapeHtml(state.benchmark) + '</span><strong class="mono ' + (bt.alpha.startsWith('+') ? 'positive' : 'negative') + '">' + bt.alpha + '</strong></div>' +
              '<div class="bt-stat"><span>Sharpe / Max DD</span><strong class="mono">' + bt.sharpe + ' · ' + bt.maxDrawdown + '</strong></div>';
          }
        }
      });

      btHoldings.addEventListener('click', (e) => {
        const rm = e.target.closest('[data-remove-idx]');
        if (!rm || state.holdings.length <= 1) return;
        const idx = Number(rm.getAttribute('data-remove-idx'));
        state.holdings.splice(idx, 1);
        renderBacktest();
      });
    }

    const btAddBtn = document.getElementById('bt-add-btn');
    if (btAddBtn) {
      btAddBtn.addEventListener('click', () => {
        const sel = document.getElementById('bt-add-ticker');
        const wt = document.getElementById('bt-add-weight');
        const ticker = sel ? sel.value : 'NVDA';
        const weight = Math.max(1, Number(wt ? wt.value : 10) || 10);
        const existing = state.holdings.find((h) => h.ticker === ticker);
        if (existing) {
          existing.weight += weight;
        } else {
          state.holdings.push({ ticker, weight });
        }
        renderBacktest();
      });
    }

    const btNormBtn = document.getElementById('bt-normalize-btn');
    if (btNormBtn) {
      btNormBtn.addEventListener('click', () => {
        const sum = state.holdings.reduce((s, h) => s + (Number(h.weight) || 0), 0) || 1;
        state.holdings = state.holdings.map((h) => ({
          ticker: h.ticker,
          weight: Math.round(((Number(h.weight) || 0) / sum) * 100),
        }));
        renderBacktest();
      });
    }

    const quickPrompts = document.getElementById('gemini-quick-prompts');
    if (quickPrompts) {
      quickPrompts.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-prompt]');
        if (!chip) return;
        const prompt = chip.getAttribute('data-prompt') || '';
        void sendGeminiQuestion(prompt);
      });
    }

    const chatForm = document.getElementById('gemini-chat-form');
    if (chatForm) {
      chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('gemini-chat-input');
        const text = input ? input.value : '';
        if (!text.trim()) return;
        if (input) input.value = '';
        void sendGeminiQuestion(text);
      });
    }

    document.querySelectorAll('.tf-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tf-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.timeframe = btn.getAttribute('data-tf') || '1D';
        renderPulse();
      });
    });

    const alertForm = document.getElementById('alert-form');
    if (alertForm) {
      alertForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const tickerEl = document.getElementById('alert-ticker');
        const kindEl = document.getElementById('alert-kind');
        const threshEl = document.getElementById('alert-threshold');
        const ticker = (tickerEl.value || '').trim().toUpperCase();
        const thresholdM = Number(threshEl.value);
        if (!ticker || !Number.isFinite(thresholdM) || thresholdM <= 0) return;
        state.rules.unshift({ id: Date.now(), ticker, kind: kindEl.value, thresholdM, active: true });
        tickerEl.value = '';
        renderPulse();
      });
    }

    const rulesList = document.getElementById('alert-rules-list');
    if (rulesList) {
      rulesList.addEventListener('click', (e) => {
        const rm = e.target.closest('.remove-rule-btn');
        if (!rm) return;
        const id = Number(rm.getAttribute('data-rule-id'));
        state.rules = state.rules.filter((r) => r.id !== id);
        renderPulse();
      });
    }

    const chainTicker = document.getElementById('chain-ticker');
    if (chainTicker) {
      chainTicker.addEventListener('change', (e) => {
        state.chainTicker = e.target.value;
        renderChain();
      });
    }

    const chainExpiry = document.getElementById('chain-expiry');
    if (chainExpiry) {
      chainExpiry.addEventListener('change', (e) => {
        state.chainExpiry = e.target.value;
        renderChain();
      });
    }

    document.querySelectorAll('.chain-side-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.chain-side-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.chainSide = btn.getAttribute('data-chain-side') || 'calls';
        renderChain();
      });
    });

    const chainBody = document.getElementById('chain-body');
    if (chainBody) {
      chainBody.addEventListener('click', (e) => {
        const askBtn = e.target.closest('.ask-strike-btn');
        if (!askBtn) return;
        const label = askBtn.getAttribute('data-strike-label') || '';
        const bid = askBtn.getAttribute('data-bid') || '';
        const ask = askBtn.getAttribute('data-ask') || '';
        const iv = askBtn.getAttribute('data-iv') || '';
        const delta = askBtn.getAttribute('data-delta') || '';
        const input = document.getElementById('gemini-chat-input');
        if (input) {
          const spotEq = EQUITIES.find((eq) => eq.ticker === state.chainTicker);
          const spotStr = spotEq ? ' with spot at $' + spotEq.price.toFixed(2) : '';
          input.value =
            'Should I buy or sell the ' + state.chainTicker + ' ' + state.chainExpiry + ' $' + label +
            spotStr + ' (Bid $' + bid + ' / Ask $' + ask + ', IV ' + iv + '%, Delta ' + delta + ') given my current portfolio?';
          switchTab('backtest');
          input.focus();
        }
      });
    }
  }

  hydrateCachedQuotes();
  wireEvents();
  updateSyncStatusUi();
  renderLiveAffectedViews();
  renderBigMoney();
  renderOptionsTab();
  renderPulse();
  scheduleAutoRefresh();
  void fetchLiveQuotes(false);
})();
