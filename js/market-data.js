/* js/market-data.js — Baseline Market Universe, Shared State & Helpers */
(() => {
  'use strict';

  const IMPORTED_FOCUS = [];
  const DEFAULT_API_BASE = "https://ais-pre-i3ayhx4gebbp5se3pi3r6o-428007836869.asia-east1.run.app";

  const CONFIG = {
    IMPORTED_FOCUS,
    DEFAULT_API_BASE,
    CACHE_KEY: 'equity_ascending_quote_cache_v1',
    HISTORY_CACHE_KEY: 'equity_ascending_history_cache_v1',
    NEWS_CACHE_KEY: 'equity_ascending_news_cache_v1',
    FINNHUB_SESSION_KEY: 'equity_ascending_finnhub_session_v1',
    FINNHUB_TOKEN_KEY: 'equity_ascending_finnhub_token_v1',
    PROXY_URL_KEY: 'equity_ascending_proxy_url_v1',
  };

  const EQUITIES = [
    { ticker: 'AAPL', company: 'Apple Inc', group: 'mag7', baseCapB: 5190, capB: 5190, basePrice: 345.87, price: 345.87, prevClose: 346.85, open: 349.76, high: 350.92, low: 344.27, changePct: -0.28, relVol: 1.02, netFlowM: 215.4, vwap: 347.02, darkPoolPct: 41.0, putCall: 0.67, ivRank: 32, catalyst: 'Services Margin Mix', annRet: 0.24, vol: 0.21, spark: [346.85, 349.76, 344.27, 350.92, 345.87] },
    { ticker: 'NVDA', company: 'NVIDIA Corp', group: 'semis', baseCapB: 3390, capB: 3390, basePrice: 138.81, price: 138.81, prevClose: 150.57, open: 140.05, high: 141.18, low: 136.51, changePct: -7.81, relVol: 1.72, netFlowM: 485.0, vwap: 138.83, darkPoolPct: 47.4, putCall: 0.48, ivRank: 64, catalyst: 'Blackwell Rack Ramp', annRet: 0.68, vol: 0.44, spark: [150.57, 140.05, 136.51, 141.18, 138.81] },
    { ticker: 'MSFT', company: 'Microsoft Corp', group: 'mag7', baseCapB: 3340, capB: 3340, basePrice: 450.00, price: 450.00, prevClose: 467.11, open: 457.95, high: 459.16, low: 446.20, changePct: -3.66, relVol: 1.24, netFlowM: 312.0, vwap: 451.79, darkPoolPct: 42.1, putCall: 0.58, ivRank: 38, catalyst: 'Azure CapEx Guide', annRet: 0.28, vol: 0.22, spark: [467.11, 457.95, 446.20, 459.16, 450.00] },
    { ticker: 'GOOGL', company: 'Alphabet Inc', group: 'mag7', baseCapB: 3480, capB: 3480, basePrice: 285.39, price: 285.39, prevClose: 291.71, open: 289.53, high: 294.42, low: 283.34, changePct: -2.17, relVol: 1.09, netFlowM: 94.2, vwap: 287.72, darkPoolPct: 39.8, putCall: 0.72, ivRank: 41, catalyst: 'Gemini Cloud Growth', annRet: 0.26, vol: 0.25, spark: [291.71, 289.53, 283.34, 294.42, 285.39] },
    { ticker: 'AMZN', company: 'Amazon.com Inc', group: 'mag7', baseCapB: 2690, capB: 2690, basePrice: 254.52, price: 254.52, prevClose: 258.78, open: 255.93, high: 259.42, low: 252.33, changePct: -1.65, relVol: 1.18, netFlowM: 268.6, vwap: 255.42, darkPoolPct: 40.6, putCall: 0.54, ivRank: 36, catalyst: 'AWS Trainium2 Adoption', annRet: 0.31, vol: 0.27, spark: [258.78, 255.93, 252.33, 259.42, 254.52] },
    { ticker: 'META', company: 'Meta Platforms', group: 'mag7', baseCapB: 1580, capB: 1580, basePrice: 625.70, price: 625.70, prevClose: 627.51, open: 631.17, high: 651.29, low: 622.45, changePct: -0.29, relVol: 1.34, netFlowM: 374.8, vwap: 633.15, darkPoolPct: 43.9, putCall: 0.49, ivRank: 46, catalyst: 'Ad Yield & Llama Spend', annRet: 0.42, vol: 0.33, spark: [627.51, 631.17, 622.45, 651.29, 625.70] },
    { ticker: 'TSLA', company: 'Tesla Inc', group: 'mag7', baseCapB: 1315, capB: 1315, basePrice: 410.65, price: 410.65, prevClose: 424.76, open: 420.31, high: 424.57, low: 408.36, changePct: -3.32, relVol: 1.41, netFlowM: -144.2, vwap: 414.53, darkPoolPct: 46.5, putCall: 0.96, ivRank: 69, catalyst: 'Delivery Margin Print', annRet: 0.19, vol: 0.52, spark: [424.76, 420.31, 408.36, 424.57, 410.65] },
    { ticker: 'TSM', company: 'TSMC ADR', group: 'semis', baseCapB: 1855, capB: 1855, basePrice: 358.41, price: 358.41, prevClose: 376.05, open: 360.42, high: 363.93, low: 356.34, changePct: -4.69, relVol: 1.44, netFlowM: 224.7, vwap: 359.56, darkPoolPct: 44.3, putCall: 0.47, ivRank: 55, catalyst: 'CoWoS Capacity Expansion', annRet: 0.39, vol: 0.29, spark: [376.05, 360.42, 356.34, 363.93, 358.41] },
    { ticker: 'AVGO', company: 'Broadcom Inc', group: 'semis', baseCapB: 1485, capB: 1485, basePrice: 317.18, price: 317.18, prevClose: 344.08, open: 328.03, high: 328.92, low: 312.81, changePct: -7.82, relVol: 1.56, netFlowM: 318.2, vwap: 319.64, darkPoolPct: 45.8, putCall: 0.51, ivRank: 61, catalyst: 'Custom AI ASIC Orders', annRet: 0.49, vol: 0.34, spark: [344.08, 328.03, 312.81, 328.92, 317.18] },
    { ticker: 'ASML', company: 'ASML Holding', group: 'semis', baseCapB: 525, capB: 525, basePrice: 1323.35, price: 1323.35, prevClose: 1368.22, open: 1348.06, high: 1348.82, low: 1318.23, changePct: -3.28, relVol: 1.12, netFlowM: 89.3, vwap: 1330.13, darkPoolPct: 38.7, putCall: 0.69, ivRank: 44, catalyst: 'High-NA EUV Bookings', annRet: 0.24, vol: 0.30, spark: [1368.22, 1348.06, 1318.23, 1348.82, 1323.35] },
    { ticker: 'AMD', company: 'AMD Inc', group: 'semis', baseCapB: 732, capB: 732, basePrice: 451.14, price: 451.14, prevClose: 490.49, open: 465.19, high: 465.25, low: 441.35, changePct: -8.02, relVol: 1.49, netFlowM: 112.9, vwap: 452.58, darkPoolPct: 43.1, putCall: 0.62, ivRank: 67, catalyst: 'MI350 Cloud Ramp', annRet: 0.34, vol: 0.41, spark: [490.49, 465.19, 441.35, 465.25, 451.14] },
    { ticker: 'QCOM', company: 'Qualcomm Inc', group: 'semis', baseCapB: 180, capB: 180, basePrice: 161.97, price: 161.97, prevClose: 169.03, open: 162.96, high: 167.73, low: 161.84, changePct: -4.18, relVol: 0.94, netFlowM: 28.5, vwap: 163.85, darkPoolPct: 37.4, putCall: 0.74, ivRank: 42, catalyst: 'Edge AI Handset Cycle', annRet: 0.16, vol: 0.28, spark: [169.03, 162.96, 161.84, 167.73, 161.97] },
    { ticker: 'ARM', company: 'Arm Holdings', group: 'semis', baseCapB: 170, capB: 170, basePrice: 161.39, price: 161.39, prevClose: 179.63, open: 164.77, high: 165.36, low: 159.62, changePct: -10.15, relVol: 1.38, netFlowM: -19.8, vwap: 162.12, darkPoolPct: 40.9, putCall: 0.83, ivRank: 72, catalyst: 'v9 Royalty Mix', annRet: 0.32, vol: 0.46, spark: [179.63, 164.77, 159.62, 165.36, 161.39] },
    { ticker: 'MU', company: 'Micron Tech', group: 'semis', baseCapB: 810, capB: 810, basePrice: 727.08, price: 727.08, prevClose: 761.10, open: 719.50, high: 743.43, low: 705.63, changePct: -4.47, relVol: 1.35, netFlowM: 164.6, vwap: 725.38, darkPoolPct: 42.8, putCall: 0.56, ivRank: 63, catalyst: 'HBM4 Supply Ramp', annRet: 0.46, vol: 0.39, spark: [761.10, 719.50, 705.63, 743.43, 727.08] },
    { ticker: 'MRVL', company: 'Marvell Tech', group: 'semis', baseCapB: 131, capB: 131, basePrice: 151.91, price: 151.91, prevClose: 161.45, open: 152.26, high: 155.09, low: 147.83, changePct: -5.91, relVol: 1.62, netFlowM: 138.4, vwap: 151.61, darkPoolPct: 46.1, putCall: 0.42, ivRank: 66, catalyst: '800G Optical DSP Demand', annRet: 0.44, vol: 0.42, spark: [161.45, 152.26, 147.83, 155.09, 151.91] }
  ];

  const BENCHMARKS = {
    SPY: { price: 728.08, changePct: -1.50, annRet: 0.14 },
    QQQ: { price: 654.41, changePct: -1.74, annRet: 0.21 },
    SOXX: { price: 137.60, changePct: -6.58, annRet: 0.31 }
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

  const BIG_MONEY_FUNDS = {
    pelosi: {
      id: 'pelosi',
      name: 'Nancy Pelosi',
      subtitle: 'Congressional STOCK Act Tracker · Tech & Deep-ITM Call LEAPS',
      filing: 'Recent PTR Disclosures',
      holdings: [
        { ticker: 'NVDA', weight: 32, action: 'Core', note: 'Exercised & held long-dated AI compute exposure' },
        { ticker: 'AVGO', weight: 22, action: 'Added', note: 'Deep-ITM call LEAPS & custom silicon stake' },
        { ticker: 'MSFT', weight: 18, action: 'Core', note: 'Enterprise AI software & Azure core block' },
        { ticker: 'AAPL', weight: 15, action: 'Trimmed', note: 'Partial trim ahead of device refresh cycle' },
        { ticker: 'GOOGL', weight: 13, action: 'New', note: 'Added 2026 call contracts + common shares' }
      ]
    },
    coatue: {
      id: 'coatue',
      name: 'Coatue Management',
      subtitle: 'Philippe Laffont · TMT & AI Infrastructure Concentrator',
      filing: '13F Q3/Q4 Filing',
      holdings: [
        { ticker: 'META', weight: 26, action: 'Core', note: 'Largest mega-cap social & AI ad yield holding' },
        { ticker: 'AMZN', weight: 22, action: 'Added', note: 'AWS margin expansion & custom Trainium build' },
        { ticker: 'TSM', weight: 20, action: 'Added', note: 'Foundry bottleneck & CoWoS packaging conviction' },
        { ticker: 'NVDA', weight: 18, action: 'Trimmed', note: 'Rebalanced after multi-quarter AI rally' },
        { ticker: 'MRVL', weight: 14, action: 'New', note: 'Optical interconnect & custom ASIC growth sleeve' }
      ]
    },
    duquesne: {
      id: 'duquesne',
      name: 'Duquesne Family Office',
      subtitle: 'Stanley Druckenmiller · High-Conviction Macro & Semis Rotation',
      filing: '13F Q3/Q4 Filing',
      holdings: [
        { ticker: 'MSFT', weight: 28, action: 'Core', note: 'Cloud hyperscaler secular compounding anchor' },
        { ticker: 'NVDA', weight: 22, action: 'Added', note: 'Re-entered AI GPU compute cycle on pullback' },
        { ticker: 'MRVL', weight: 20, action: 'New', note: '800G optical DSP & hyperscale switching leader' },
        { ticker: 'TSM', weight: 16, action: 'Added', note: 'Leading-edge wafer monopoly exposure' },
        { ticker: 'MU', weight: 14, action: 'New', note: 'HBM4 high-bandwidth memory cycle allocation' }
      ]
    },
    berkshire: {
      id: 'berkshire',
      name: 'Berkshire Hathaway',
      subtitle: 'Warren Buffett · Concentrated Cash-Flow Fortress',
      filing: '13F Q3/Q4 Filing',
      holdings: [
        { ticker: 'AAPL', weight: 72, action: 'Trimmed', note: 'Remains dominant anchor equity despite trims' },
        { ticker: 'AMZN', weight: 16, action: 'Core', note: 'Long-term e-commerce & cloud cash generator' },
        { ticker: 'GOOGL', weight: 12, action: 'Added', note: 'Value-tilted search & cloud infrastructure sleeve' }
      ]
    },
    tiger: {
      id: 'tiger',
      name: 'Tiger Global',
      subtitle: 'Chase Coleman · Secular Software & AI Platform Compounders',
      filing: '13F Q3/Q4 Filing',
      holdings: [
        { ticker: 'META', weight: 28, action: 'Core', note: 'Top conviction consumer AI monetization bet' },
        { ticker: 'MSFT', weight: 24, action: 'Core', note: 'Enterprise Copilot & Azure seat expansion' },
        { ticker: 'NVDA', weight: 20, action: 'Added', note: 'Data center inference demand thesis' },
        { ticker: 'AMZN', weight: 16, action: 'Core', note: 'Cloud & retail margin leverage' },
        { ticker: 'ARM', weight: 12, action: 'New', note: 'Royalty-rate step-up in AI edge silicon' }
      ]
    },
    bridgewater: {
      id: 'bridgewater',
      name: 'Bridgewater Associates',
      subtitle: 'Ray Dalio · Diversified Systematic Quality Allocation',
      filing: '13F Q3/Q4 Filing',
      holdings: [
        { ticker: 'GOOGL', weight: 26, action: 'Added', note: 'Top systematic value-growth overweight' },
        { ticker: 'NVDA', weight: 22, action: 'Added', note: 'Momentum + earnings revision factor leader' },
        { ticker: 'MSFT', weight: 20, action: 'Core', note: 'Low-beta quality mega-cap anchor' },
        { ticker: 'META', weight: 16, action: 'Core', note: 'Strong FCF margin & buyback yield' },
        { ticker: 'AMD', weight: 16, action: 'New', note: 'Diversified data-center accelerator sleeve' }
      ]
    }
  };

  const BIG_MONEY_DATA = [
    { time: '15:41:12', ticker: 'MSFT', kind: 'darkpool', venue: 'EDGX Dark · 12,000 sh', notional: 5400000, signal: 'Bullish', note: 'Closing cross institutional accumulation' },
    { time: '15:39:04', ticker: 'AVGO', kind: 'darkpool', venue: 'FINRA ADF · 18,500 sh', notional: 5867830, signal: 'Bullish', note: 'Above-VWAP institutional block print' },
    { time: '15:35:22', ticker: 'NVDA', kind: 'block', venue: 'BATS Sweep · 44,000 sh', notional: 6107640, signal: 'Bullish', note: 'Ask-side institutional sweep into close' },
    { time: '15:24:10', ticker: 'GOOGL', kind: 'darkpool', venue: 'FINRA TRF · 22,400 sh', notional: 6392736, signal: 'Neutral', note: 'Mid-spread institutional rebalance' },
    { time: '15:11:45', ticker: 'AMZN', kind: 'darkpool', venue: 'FINRA ADF · 19,000 sh', notional: 4835880, signal: 'Bullish', note: 'Print at offer · institutional absorption' },
    { time: '14:54:08', ticker: 'TSLA', kind: 'block', venue: 'ARCA Block · 9,200 sh', notional: 3777980, signal: 'Bearish', note: 'Below-bid institutional distribution' },
    { time: '14:38:19', ticker: 'MRVL', kind: 'darkpool', venue: 'IEX Dark · 24,500 sh', notional: 3721795, signal: 'Bullish', note: 'Optical DSP accumulation block' }
  ];

  const OPTIONS_SWEEPS = [
    { time: '15:42:18', ticker: 'NVDA', side: 'CALL', contract: '145C · Jan 27', premium: 6420000, volOi: '4.2x', bias: 'Bullish' },
    { time: '15:34:51', ticker: 'META', side: 'CALL', contract: '630C · Feb 27', premium: 3810000, volOi: '3.1x', bias: 'Bullish' },
    { time: '15:28:12', ticker: 'TSLA', side: 'PUT', contract: '400P · Jan 27', premium: 3150000, volOi: '2.8x', bias: 'Bearish' },
    { time: '15:16:09', ticker: 'MRVL', side: 'CALL', contract: '160C · Mar 27', premium: 1840000, volOi: '5.4x', bias: 'Bullish' },
    { time: '14:58:20', ticker: 'TSM', side: 'CALL', contract: '370C · Feb 27', premium: 2690000, volOi: '2.6x', bias: 'Bullish' },
    { time: '14:47:15', ticker: 'MU', side: 'PUT', contract: '700P · Jan 27', premium: 1190000, volOi: '2.3x', bias: 'Bearish' },
    { time: '14:22:40', ticker: 'AVGO', side: 'CALL', contract: '330C · Feb 27', premium: 2950000, volOi: '3.7x', bias: 'Bullish' }
  ];

  const OPTION_SPLITS = [
    { ticker: 'NVDA', callPct: 71, callM: '$248M', putM: '$101M' },
    { ticker: 'AVGO', callPct: 68, callM: '$94M', putM: '$44M' },
    { ticker: 'META', callPct: 66, callM: '$112M', putM: '$58M' },
    { ticker: 'MSFT', callPct: 63, callM: '$89M', putM: '$52M' },
    { ticker: 'TSLA', callPct: 44, callM: '$76M', putM: '$97M' },
    { ticker: 'ARM', callPct: 41, callM: '$24M', putM: '$35M' }
  ];

  const nowTs = Date.now();
  const BASE_MARKET_NEWS = [
    {
      id: 'desk-1',
      ticker: 'NVDA',
      headline: 'Blackwell Rack shipments accelerate into hyperscaler AI clusters',
      summary: 'Hyperscaler CapEx budgets maintain GPU and CoWoS demand tightness while near-term call sweeps remain active.',
      source: 'Institutional Desk',
      url: '',
      publishedAt: nowTs - 35 * 60000,
      sentiment: 'Bullish',
      category: 'Semis'
    },
    {
      id: 'desk-2',
      ticker: 'AVGO',
      headline: 'Custom AI ASIC programs expand across top cloud providers',
      summary: 'Networking and custom accelerator visibility supports stronger semiconductor gross margin guidance.',
      source: 'Institutional Desk',
      url: '',
      publishedAt: nowTs - 80 * 60000,
      sentiment: 'Bullish',
      category: 'Semis'
    },
    {
      id: 'desk-3',
      ticker: 'AAPL',
      headline: 'Services margin mix offsets cautious hardware upgrade pacing',
      summary: 'Latest 13F filings show selective mega-cap trims balanced by long-term cash-flow compounder positioning.',
      source: '13F Wire',
      url: '',
      publishedAt: nowTs - 140 * 60000,
      sentiment: 'Neutral',
      category: '13F & Policy'
    },
    {
      id: 'desk-4',
      ticker: 'TSLA',
      headline: 'Implied volatility climbs ahead of delivery and margin checkpoints',
      summary: 'Options desk reports defensive put hedging as traders price near-term automotive margin uncertainty.',
      source: 'Options Desk',
      url: '',
      publishedAt: nowTs - 195 * 60000,
      sentiment: 'Bearish',
      category: 'Company'
    },
    {
      id: 'desk-5',
      ticker: 'MSFT',
      headline: 'Azure enterprise AI workloads anchor cloud infrastructure spending',
      summary: 'Off-exchange dark pool accumulation prints cluster near institutional VWAP levels.',
      source: 'Macro Wire',
      url: '',
      publishedAt: nowTs - 250 * 60000,
      sentiment: 'Bullish',
      category: 'Macro'
    }
  ];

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

  function removeStorage(key) {
    try {
      if (window.localStorage) window.localStorage.removeItem(key);
    } catch {
      // Ignore storage errors
    }
  }

  function readSessionStorage(key) {
    try {
      return window.sessionStorage ? window.sessionStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  function writeSessionStorage(key, value) {
    try {
      if (window.sessionStorage) window.sessionStorage.setItem(key, value);
    } catch {
      // Ignore session storage errors inside sandboxed iframes
    }
  }

  function removeSessionStorage(key) {
    try {
      if (window.sessionStorage) window.sessionStorage.removeItem(key);
    } catch {
      // Ignore session storage errors
    }
  }

  const state = {
    activeTab: 'markets',
    viewMode: 'mobile',
    greedPeriod: 'today',
    heatmapGroup: 'all',
    selectedTicker: CONFIG.IMPORTED_FOCUS[0] || 'NVDA',
    stockChartHorizon: '1Y',
    stockChartHoverIdx: null,
    watchlistSubTab: 'tape',
    watchlistSortKey: 'capB',
    watchlistSortDir: 'desc',
    search: '',
    refreshIntervalSec: 20,
    lastSyncedAt: 0,
    feedStatus: 'loading',
    feedSourceLabel: 'Syncing',
    syncNotice: 'Syncing live market quotes…',
    isRefreshing: false,
    sparkHistory: {},
    bmSubTab: 'trackers',
    selectedFund: 'pelosi',
    bmType: 'all',
    bmSentiment: 'all',
    bmMinSize: 0,
    newsArticles: BASE_MARKET_NEWS.slice(),
    newsSource: 'Baseline Desk Wire',
    newsLoading: false,
    newsCategory: 'all',
    newsTicker: 'ALL',
    newsSentiment: 'all',
    optSubTab: 'all-flow',
    optFlowFilter: 'all',
    optSide: 'all',
    btSubTab: 'matrix',
    matrixRange: '3Y',
    matrixHoverIdx: null,
    maxStocks: 5,
    pnlFocus: 'cap',
    clonedFundId: null,
    pnlHoverIdx: null,
    horizon: 'YTD',
    benchmark: 'SPY',
    historyData: null,
    chatMessages: [
      {
        role: 'model',
        text: 'Ready to review your Mag7 & Semis strategies on a $100,000 baseline using 3-year weekly closes and live spot prices. Ask about Cap-Weight vs Equal-Weight vs 6M Momentum, drawdown causes, Rebalance Digest, or specific call & put strikes.'
      }
    ],
    chatLoading: false,
    strikeDrawerOpen: false,
    chainTicker: 'NVDA',
    chainExpiry: '2027-01-15',
    chainSide: 'calls'
  };

  let bridgeSeq = 0;
  const pendingBridgeCalls = new Map();

  function isEmbeddedPreview() {
    try {
      return (
        window.parent &&
        window.parent !== window &&
        (window.location.origin === 'null' ||
          window.location.protocol === 'about:' ||
          window.location.protocol === 'srcdoc:')
      );
    } catch {
      return false;
    }
  }

  function isStandaloneStaticHost() {
    if (isEmbeddedPreview()) return false;
    const host = window.location.hostname || '';
    if (host.endsWith('.run.app') || host === 'localhost' || host === '127.0.0.1') {
      return false;
    }
    return true;
  }

  window.addEventListener('message', (event) => {
    const msg = event.data;
    if (!msg || msg.type !== 'EA_API_RESPONSE' || typeof msg.id !== 'string') return;
    const pending = pendingBridgeCalls.get(msg.id);
    if (!pending) return;
    pendingBridgeCalls.delete(msg.id);
    window.clearTimeout(pending.timer);
    pending.resolve({
      ok: Boolean(msg.ok),
      status: Number(msg.status) || 500,
      data: msg.data || null,
    });
  });

  function bridgeRequest(path, options) {
    return new Promise((resolve, reject) => {
      const id = 'ea_' + Date.now() + '_' + (++bridgeSeq);
      const method = options && options.method === 'POST' ? 'POST' : 'GET';
      let parsedBody;
      if (options && typeof options.body === 'string') {
        try {
          parsedBody = JSON.parse(options.body);
        } catch {
          parsedBody = undefined;
        }
      }

      const timer = window.setTimeout(() => {
        pendingBridgeCalls.delete(id);
        reject(new Error('Live Preview proxy request timed out.'));
      }, 15000);

      pendingBridgeCalls.set(id, { resolve, reject, timer });
      window.parent.postMessage(
        { type: 'EA_API_PROXY', id, path, method, body: parsedBody },
        '*'
      );
    });
  }

  function getEffectiveProxyBaseUrl() {
    const stored = readStorage(CONFIG.PROXY_URL_KEY);
    if (stored && /^https?:\/\//i.test(stored.trim())) {
      return stored.trim().replace(/\/+$/, '');
    }
    return CONFIG.DEFAULT_API_BASE.replace(/\/+$/, '');
  }

  function setSavedProxyBaseUrl(url) {
    const clean = typeof url === 'string' ? url.trim().replace(/\/+$/, '') : '';
    if (clean && /^https?:\/\//i.test(clean)) {
      writeStorage(CONFIG.PROXY_URL_KEY, clean);
      return clean;
    }
    removeStorage(CONFIG.PROXY_URL_KEY);
    return CONFIG.DEFAULT_API_BASE.replace(/\/+$/, '');
  }

  function resolveApiUrl(path) {
    if (!isStandaloneStaticHost() && window.location.origin && window.location.origin !== 'null') {
      return path;
    }
    return getEffectiveProxyBaseUrl() + path;
  }

  async function apiRequest(path, options) {
    if (isEmbeddedPreview()) {
      return bridgeRequest(path, options);
    }
    const res = await fetch(resolveApiUrl(path), options);
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data };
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

  function formatClock(ts) {
    if (!ts) return '—';
    try {
      return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return '—';
    }
  }

  const EA = (window.EquityAscending = window.EquityAscending || {});
  EA.CONFIG = CONFIG;
  EA.EQUITIES = EQUITIES;
  EA.BENCHMARKS = BENCHMARKS;
  EA.GREED_DATA = GREED_DATA;
  EA.BIG_MONEY_FUNDS = BIG_MONEY_FUNDS;
  EA.BIG_MONEY_DATA = BIG_MONEY_DATA;
  EA.OPTIONS_SWEEPS = OPTIONS_SWEEPS;
  EA.OPTION_SPLITS = OPTION_SPLITS;
  EA.BASE_MARKET_NEWS = BASE_MARKET_NEWS;
  EA.state = state;

  EA.readStorage = readStorage;
  EA.writeStorage = writeStorage;
  EA.removeStorage = removeStorage;
  EA.readSessionStorage = readSessionStorage;
  EA.writeSessionStorage = writeSessionStorage;
  EA.removeSessionStorage = removeSessionStorage;
  EA.isEmbeddedPreview = isEmbeddedPreview;
  EA.isStandaloneStaticHost = isStandaloneStaticHost;
  EA.getEffectiveProxyBaseUrl = getEffectiveProxyBaseUrl;
  EA.setSavedProxyBaseUrl = setSavedProxyBaseUrl;
  EA.resolveApiUrl = resolveApiUrl;
  EA.apiRequest = apiRequest;
  EA.escapeHtml = escapeHtml;
  EA.formatMarkdownReply = formatMarkdownReply;
  EA.formatNotional = formatNotional;
  EA.formatClock = formatClock;

  EA.renderAllLiveViews = function renderAllLiveViews() {
    if (typeof EA.renderBenchmarks === 'function') EA.renderBenchmarks();
    if (typeof EA.renderGreedIndex === 'function') EA.renderGreedIndex();
    if (typeof EA.renderTreemap === 'function') EA.renderTreemap();
    if (typeof EA.renderStockChart === 'function') EA.renderStockChart();
    if (typeof EA.renderWatchlist === 'function') EA.renderWatchlist();
    if (typeof EA.renderBigMoney === 'function') EA.renderBigMoney();
    if (typeof EA.renderOptionsTab === 'function') EA.renderOptionsTab();
    if (typeof EA.renderBacktest === 'function') EA.renderBacktest();
    if (typeof EA.renderChain === 'function') EA.renderChain();
  };
})();
