/* js/strategy-tab.js — 3-Sub-Tab Historical Backtest ($100K Baseline), Strategy Matrix & Gemini Advisor */
(() => {
  'use strict';

  const EA = window.EquityAscending;
  const { EQUITIES, BENCHMARKS, state, escapeHtml, formatMarkdownReply } = EA;

  const STARTING_USD = 100000;
  const STRATEGY_COLORS = {
    user: '#2563eb',
    cap: '#0ea5e9',
    equal: '#16a34a',
    momentum: '#d97706',
  };

  function formatUsd(val) {
    const r = Math.round(val);
    return (r < 0 ? '-$' : '$') + Math.abs(r).toLocaleString('en-US');
  }

  function formatSignedUsd(val) {
    const r = Math.round(val);
    return (r >= 0 ? '+$' : '-$') + Math.abs(r).toLocaleString('en-US');
  }

  function formatCompactK(val) {
    if (Math.abs(val) >= 1e6) return '$' + (val / 1e6).toFixed(2) + 'M';
    return '$' + Math.round(val / 1000) + 'K';
  }

  function buildFallbackWeeklySeries(sym, liveSpot, annRet, weekCount) {
    const spot = liveSpot > 0 ? liveSpot : 100;
    const weeklyDrift = Math.pow(1 + (annRet || 0.2), 1 / 52) - 1;
    let seed = 0;
    for (let i = 0; i < sym.length; i += 1) seed += sym.charCodeAt(i);
    const out = new Array(weekCount).fill(Number(spot.toFixed(2)));
    for (let i = weekCount - 2; i >= 0; i -= 1) {
      const wave = Math.sin((i + seed) * 0.29) * 0.014 + Math.cos((i * 2 + seed) * 0.13) * 0.008;
      out[i] = Number((out[i + 1] / (1 + weeklyDrift + wave)).toFixed(2));
    }
    return out;
  }

  function resolveEffectiveHistory() {
    const hd = state.historyData;
    let dates = [];
    const rawSeries = {};
    let source = 'fallback';

    if (hd && Array.isArray(hd.dates) && hd.dates.length >= 20) {
      dates = hd.dates.slice();
      source = hd.source || 'yahoo-weekly';
      const keys = Object.keys(hd.series || {});
      for (let i = 0; i < keys.length; i += 1) {
        const sym = keys[i];
        const arr = hd.series[sym];
        if (Array.isArray(arr) && arr.length === dates.length) {
          rawSeries[sym] = arr.slice();
        }
      }
    } else {
      const weeks = 156;
      const now = new Date();
      const utcDay = now.getUTCDay();
      const diffToMon = utcDay === 0 ? -6 : 1 - utcDay;
      const endMon = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffToMon));
      for (let i = weeks - 1; i >= 0; i -= 1) {
        dates.push(new Date(endMon.getTime() - i * 7 * 86400000).toISOString().slice(0, 10));
      }
    }

    const len = dates.length;
    const series = {};

    for (let i = 0; i < EQUITIES.length; i += 1) {
      const eq = EQUITIES[i];
      const existing = rawSeries[eq.ticker];
      if (existing && existing.length === len) {
        const next = existing.slice();
        if (eq.price > 0) next[len - 1] = Number(eq.price.toFixed(2));
        series[eq.ticker] = next;
      } else {
        series[eq.ticker] = buildFallbackWeeklySeries(eq.ticker, eq.price, eq.annRet, len);
      }
    }

    const bmKeys = Object.keys(BENCHMARKS);
    for (let i = 0; i < bmKeys.length; i += 1) {
      const sym = bmKeys[i];
      const bm = BENCHMARKS[sym];
      const existing = rawSeries[sym];
      if (existing && existing.length === len) {
        const next = existing.slice();
        if (bm.price > 0) next[len - 1] = Number(bm.price.toFixed(2));
        series[sym] = next;
      } else {
        series[sym] = buildFallbackWeeklySeries(sym, bm.price, bm.annRet, len);
      }
    }

    return { source, dates, series };
  }

  function findHorizonStartIndex(dates, horizon) {
    const len = dates.length;
    if (len <= 2) return 0;
    const endIdx = len - 1;
    if (horizon === '3M') return Math.max(0, endIdx - 13);
    if (horizon === '6M') return Math.max(0, endIdx - 26);
    if (horizon === '1Y') return Math.max(0, endIdx - 52);
    if (horizon === '3Y') return 0;

    const latestYear = Number(dates[endIdx].slice(0, 4));
    const yearStartIso = latestYear + '-01-01';
    for (let i = endIdx; i >= 0; i -= 1) {
      if (dates[i] < yearStartIso) return i;
    }
    return Math.max(0, endIdx - 48);
  }

  function simulateHistoricalRange(holdingsList, history, startIdx, endIdx) {
    const clean = holdingsList.filter((h) => Math.max(0, Number(h.weight) || 0) > 0);
    const list = clean.length > 0 ? clean : [{ ticker: 'SPY', weight: 100 }];
    const totalW = list.reduce((s, h) => s + Math.max(0, Number(h.weight) || 0), 0) || 1;
    const norm = list.map((h) => ({ ticker: h.ticker, weight: Math.max(0, Number(h.weight) || 0) / totalW }));

    const sliceDates = history.dates.slice(startIdx, endIdx + 1);
    const count = sliceDates.length;
    const values = new Array(count).fill(STARTING_USD);

    let topTicker = norm[0] ? norm[0].ticker : 'NVDA';
    let topContrib = -Infinity;

    for (let i = 0; i < count; i += 1) {
      const absIdx = startIdx + i;
      let totalVal = 0;
      for (let j = 0; j < norm.length; j += 1) {
        const h = norm[j];
        const arr = history.series[h.ticker];
        if (!arr || arr.length <= absIdx || arr[startIdx] <= 0) {
          totalVal += STARTING_USD * h.weight;
          continue;
        }
        const ratio = arr[absIdx] / arr[startIdx];
        totalVal += STARTING_USD * h.weight * ratio;
        if (i === count - 1) {
          const contrib = h.weight * (ratio - 1);
          if (contrib > topContrib) {
            topContrib = contrib;
            topTicker = h.ticker;
          }
        }
      }
      values[i] = Number(totalVal.toFixed(2));
    }

    const endingUsd = values[count - 1] || STARTING_USD;
    const gainUsd = endingUsd - STARTING_USD;
    const totalReturnPct = ((endingUsd / STARTING_USD) - 1) * 100;

    let peak = values[0] || STARTING_USD;
    let maxDdPct = 0;
    const weeklyReturns = [];
    for (let i = 0; i < count; i += 1) {
      const v = values[i];
      if (v > peak) peak = v;
      const dd = ((v - peak) / peak) * 100;
      if (dd < maxDdPct) maxDdPct = dd;
      if (i > 0 && values[i - 1] > 0) {
        weeklyReturns.push((v - values[i - 1]) / values[i - 1]);
      }
    }

    const years = Math.max(1 / 52, (count - 1) / 52);
    const cagrPct = (Math.pow(Math.max(0.01, endingUsd / STARTING_USD), 1 / years) - 1) * 100;

    let sharpe = 0;
    if (weeklyReturns.length >= 2) {
      const mean = weeklyReturns.reduce((s, r) => s + r, 0) / weeklyReturns.length;
      const variance = weeklyReturns.reduce((s, r) => s + Math.pow(r - mean, 2), 0) / (weeklyReturns.length - 1);
      const annVol = Math.sqrt(Math.max(0, variance)) * Math.sqrt(52);
      const annMean = mean * 52;
      sharpe = annVol > 0.005 ? (annMean - 0.04) / annVol : 0;
    }

    return {
      dates: sliceDates,
      values,
      endingUsd,
      gainUsd,
      totalReturnPct,
      cagrPct,
      sharpe,
      maxDdPct,
      topDriver: topTicker,
    };
  }

  function computeLiveDayPct(holdingsList) {
    const totalW = holdingsList.reduce((s, h) => s + Math.max(0, Number(h.weight) || 0), 0) || 1;
    let day = 0;
    for (let i = 0; i < holdingsList.length; i += 1) {
      const h = holdingsList[i];
      const eq = EQUITIES.find((e) => e.ticker === h.ticker);
      if (eq) day += (Math.max(0, Number(h.weight) || 0) / totalW) * eq.changePct;
    }
    return day;
  }

  function computeBacktest() {
    const history = resolveEffectiveHistory();
    const endIdx = history.dates.length - 1;
    const startIdx = findHorizonStartIndex(history.dates, state.horizon);

    const portStats = simulateHistoricalRange(state.holdings, history, startIdx, endIdx);
    const benchStats = simulateHistoricalRange([{ ticker: state.benchmark, weight: 100 }], history, startIdx, endIdx);

    const todayRaw = computeLiveDayPct(state.holdings);
    const alphaRaw = portStats.totalReturnPct - benchStats.totalReturnPct;

    return {
      historySource: history.source,
      startingUsd: STARTING_USD,
      endingUsd: portStats.endingUsd,
      gainUsd: portStats.gainUsd,
      todayLivePct: (todayRaw >= 0 ? '+' : '') + todayRaw.toFixed(2) + '%',
      todayPositive: todayRaw >= 0,
      totalReturn: (portStats.totalReturnPct >= 0 ? '+' : '') + portStats.totalReturnPct.toFixed(1) + '%',
      totalReturnPositive: portStats.totalReturnPct >= 0,
      cagr: (portStats.cagrPct >= 0 ? '+' : '') + portStats.cagrPct.toFixed(1) + '%',
      maxDrawdown: portStats.maxDdPct.toFixed(1) + '%',
      sharpe: portStats.sharpe.toFixed(2),
      alpha: (alphaRaw >= 0 ? '+' : '') + alphaRaw.toFixed(1) + '%',
      alphaPositive: alphaRaw >= 0,
      dates: portStats.dates,
      portCurve: portStats.values,
      benchCurve: benchStats.values,
    };
  }

  function computeRebalanceDigest() {
    const totalW = state.holdings.reduce((s, h) => s + Math.max(0, Number(h.weight) || 0), 0) || 1;
    const n = state.holdings.length || 1;
    const maxSingleCap = Math.min(28, Math.max(20, Math.round(100 / Math.max(3, n) + 8)));

    const rawTargets = state.holdings.map((h) => {
      const eq = EQUITIES.find((e) => e.ticker === h.ticker) || EQUITIES[0];
      const curPct = (Math.max(0, Number(h.weight) || 0) / totalW) * 100;
      const invVol = 1 / Math.max(0.18, eq.vol);
      return { ticker: h.ticker, curPct, invVol };
    });

    const sumInvVol = rawTargets.reduce((s, r) => s + r.invVol, 0) || 1;
    let allocated = 0;
    const items = rawTargets.map((r, idx) => {
      let target = Math.min(maxSingleCap, Math.max(5, Math.round((r.invVol / sumInvVol) * 100)));
      if (idx === rawTargets.length - 1) {
        target = Math.max(5, 100 - allocated);
      }
      allocated += target;
      const curRounded = Math.round(r.curPct);
      const drift = curRounded - target;
      const action = Math.abs(drift) <= 2 ? 'On Target' : drift > 0 ? 'Trim' : 'Add';
      return {
        ticker: r.ticker,
        curPct: curRounded,
        targetPct: target,
        drift,
        action,
      };
    });

    const sumDrift = items.reduce((s, x) => s + Math.abs(x.drift), 0) / 2;
    const semisWeight = state.holdings.reduce((s, h) => {
      const eq = EQUITIES.find((e) => e.ticker === h.ticker);
      return eq && eq.group === 'semis' ? s + (Math.max(0, Number(h.weight) || 0) / totalW) * 100 : s;
    }, 0);

    return {
      items,
      turnoverPct: Math.round(sumDrift),
      semisWeightPct: Math.round(semisWeight),
      mag7WeightPct: Math.round(100 - semisWeight),
    };
  }

  function buildStrategyPresets(history) {
    const endIdx = history.dates.length - 1;
    const sixMoIdx = findHorizonStartIndex(history.dates, '6M');

    const totalCap = EQUITIES.reduce((s, e) => s + e.capB, 0) || 1;
    const capWeights = EQUITIES.map((e) => ({
      ticker: e.ticker,
      weight: Math.max(1, Number(((e.capB / totalCap) * 100).toFixed(1))),
    }));

    const eqWeight = Number((100 / EQUITIES.length).toFixed(1));
    const equalWeights = EQUITIES.map((e) => ({
      ticker: e.ticker,
      weight: eqWeight,
    }));

    const topMom = EQUITIES.map((e) => {
      const arr = history.series[e.ticker];
      let mom6m = e.changePct;
      if (arr && arr.length > sixMoIdx && arr[sixMoIdx] > 0) {
        mom6m = ((arr[endIdx] / arr[sixMoIdx]) - 1) * 100;
      }
      return { eq: e, mom6m };
    })
      .sort((a, b) => b.mom6m - a.mom6m)
      .slice(0, 5);
    const momPcts = [30, 25, 20, 15, 10];
    const momentumWeights = topMom.map((item, i) => ({
      ticker: item.eq.ticker,
      weight: momPcts[i] || 10,
    }));

    return [
      { id: 'user', name: 'Your Portfolio', holdings: state.holdings, isUser: true },
      { id: 'cap', name: 'Cap-Weight (15)', holdings: capWeights, isUser: false },
      { id: 'equal', name: 'Equal-Weight (15)', holdings: equalWeights, isUser: false },
      { id: 'momentum', name: '6M Momentum (Top 5)', holdings: momentumWeights, isUser: false },
    ];
  }

  function computeStrategyMatrix() {
    const history = resolveEffectiveHistory();
    const endIdx = history.dates.length - 1;
    const ytdIdx = findHorizonStartIndex(history.dates, 'YTD');
    const oneYrIdx = findHorizonStartIndex(history.dates, '1Y');
    const threeYrIdx = 0;

    const presets = buildStrategyPresets(history);
    const rows = presets.map((preset) => {
      const ytdStats = simulateHistoricalRange(preset.holdings, history, ytdIdx, endIdx);
      const oneYrStats = simulateHistoricalRange(preset.holdings, history, oneYrIdx, endIdx);
      const threeYrStats = simulateHistoricalRange(preset.holdings, history, threeYrIdx, endIdx);
      return {
        id: preset.id,
        name: preset.name,
        isUser: preset.isUser,
        holdings: preset.holdings,
        todayPct: computeLiveDayPct(preset.holdings),
        ytdPct: ytdStats.totalReturnPct,
        ytdGainUsd: ytdStats.gainUsd,
        threeYrPct: threeYrStats.totalReturnPct,
        threeYrGainUsd: threeYrStats.gainUsd,
        sharpe: threeYrStats.sharpe,
        maxDd: threeYrStats.maxDdPct,
        topDriver: threeYrStats.topDriver,
        ytdCurve: ytdStats.values,
        oneYrCurve: oneYrStats.values,
        threeYrCurve: threeYrStats.values,
      };
    });

    return {
      source: history.source,
      rows,
      ytdDates: history.dates.slice(ytdIdx, endIdx + 1),
      oneYrDates: history.dates.slice(oneYrIdx, endIdx + 1),
      threeYrDates: history.dates.slice(threeYrIdx, endIdx + 1),
    };
  }

  function switchBacktestSubTab(subTabId) {
    state.btSubTab = subTabId;
    document.querySelectorAll('.bt-subtab-btn').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-bt-subtab') === subTabId);
    });
    document.querySelectorAll('.bt-subpanel').forEach((p) => {
      p.classList.remove('active');
    });
    const target = document.getElementById('bt-subpanel-' + subTabId);
    if (target) target.classList.add('active');
  }

  function renderBacktestMetricsAndDigest() {
    const bt = computeBacktest();
    const matrixBundle = computeStrategyMatrix();

    const histBadge = document.getElementById('bt-history-status');
    if (histBadge) {
      histBadge.textContent =
        matrixBundle.source === 'yahoo-weekly'
          ? 'Yahoo 3Y Weekly Closes · Live Stitch'
          : matrixBundle.source === 'partial-fallback'
            ? 'Weekly Historical + Baseline · Live Stitch'
            : 'Calibrated 3Y Weekly Baseline · Live Stitch';
    }

    // Sub-Tab 1: Strategy Matrix first table
    const matrixBody = document.getElementById('bt-matrix-body');
    if (matrixBody) {
      matrixBody.innerHTML = matrixBundle.rows
        .map((r) => {
          const dayUp = r.todayPct >= 0;
          const ytdUp = r.ytdPct >= 0;
          const y3Up = r.threeYrPct >= 0;
          const dotColor = STRATEGY_COLORS[r.id] || '#2563eb';
          const actionCell = r.isUser
            ? '<span class="matrix-active-tag">Active</span>'
            : '<button type="button" class="btn btn-secondary btn-sm load-strategy-btn" data-strategy-id="' + escapeHtml(r.id) + '">Load</button>';
          return '<tr>' +
            '<td><span class="bt-strat-name"><span class="bt-strat-dot" style="background:' + dotColor + '"></span><strong>' + escapeHtml(r.name) + '</strong></span></td>' +
            '<td class="num mono ' + (dayUp ? 'positive' : 'negative') + '">' + (dayUp ? '+' : '') + r.todayPct.toFixed(2) + '%</td>' +
            '<td class="num mono ' + (ytdUp ? 'positive' : 'negative') + '"><strong>' + (ytdUp ? '+' : '') + r.ytdPct.toFixed(1) + '%</strong><div class="bt-subvalue">' + formatSignedUsd(r.ytdGainUsd) + '</div></td>' +
            '<td class="num mono ' + (y3Up ? 'positive' : 'negative') + '"><strong>' + (y3Up ? '+' : '') + r.threeYrPct.toFixed(1) + '%</strong><div class="bt-subvalue">' + formatSignedUsd(r.threeYrGainUsd) + '</div></td>' +
            '<td class="num mono">' + r.sharpe.toFixed(2) + ' · ' + r.maxDd.toFixed(1) + '%</td>' +
            '<td class="mono">' + escapeHtml(r.topDriver) + '</td>' +
            '<td class="num">' + actionCell + '</td>' +
          '</tr>';
        })
        .join('');
    }

    // Sub-Tab 1: 4-Curve Overlay Chart
    const overlayTitle = document.getElementById('bt-overlay-title');
    if (overlayTitle) overlayTitle.textContent = '$100,000 Strategy Growth Overlay (' + state.matrixRange + ')';
    const activeDates =
      state.matrixRange === 'YTD'
        ? matrixBundle.ytdDates
        : state.matrixRange === '1Y'
          ? matrixBundle.oneYrDates
          : matrixBundle.threeYrDates;
    const overlaySub = document.getElementById('bt-overlay-sub');
    if (overlaySub && activeDates.length > 0) {
      overlaySub.textContent = 'Weekly cumulative value from ' + activeDates[0] + ' through ' + activeDates[activeDates.length - 1];
    }

    const overlayReadout = document.getElementById('bt-matrix-readout');
    if (overlayReadout) {
      const itemsHtml = matrixBundle.rows
        .map((r) => {
          const curve = state.matrixRange === 'YTD' ? r.ytdCurve : state.matrixRange === '1Y' ? r.oneYrCurve : r.threeYrCurve;
          const endV = curve[curve.length - 1] || STARTING_USD;
          const pct = ((endV / STARTING_USD) - 1) * 100;
          const cls = pct >= 0 ? 'positive' : 'negative';
          return '<span class="bt-readout-item">' +
            '<span class="bt-strat-dot" style="background:' + (STRATEGY_COLORS[r.id] || '#2563eb') + '"></span>' +
            '<span>' + escapeHtml(r.name) + ':</span>' +
            '<strong>' + formatUsd(endV) + '</strong>' +
            '<span class="' + cls + '">(' + (pct >= 0 ? '+' : '') + pct.toFixed(1) + '%)</span>' +
          '</span>';
        })
        .join('');
      overlayReadout.innerHTML = '<span>As of <strong>' + escapeHtml(activeDates[activeDates.length - 1] || '—') + '</strong></span><div class="bt-readout-items">' + itemsHtml + '</div>';
    }

    const matrixChartHost = document.getElementById('bt-matrix-chart-host');
    if (matrixChartHost) {
      const curves = matrixBundle.rows.map((r) => ({
        id: r.id,
        color: STRATEGY_COLORS[r.id] || '#2563eb',
        values: state.matrixRange === 'YTD' ? r.ytdCurve : state.matrixRange === '1Y' ? r.oneYrCurve : r.threeYrCurve,
      }));
      const all = curves.flatMap((c) => c.values).concat([STARTING_USD]);
      const min = Math.min(...all);
      const max = Math.max(...all);
      const span = max - min || 1;
      const w = 640;
      const h = 220;
      const padL = 54;
      const padR = 14;
      const padT = 16;
      const padB = 26;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;
      const toPts = (arr) =>
        arr
          .map((v, i) => {
            const x = (padL + (i / Math.max(1, arr.length - 1)) * plotW).toFixed(1);
            const y = (padT + plotH - ((v - min) / span) * plotH).toFixed(1);
            return x + ',' + y;
          })
          .join(' ');
      const midVal = (min + max) / 2;
      const midY = padT + plotH - ((midVal - min) / span) * plotH;
      const baseY = padT + plotH - ((STARTING_USD - min) / span) * plotH;

      const polylines = curves
        .map((c) => '<polyline fill="none" stroke="' + c.color + '" stroke-width="' + (c.id === 'user' ? '2.6' : '1.9') + '" points="' + toPts(c.values) + '" />')
        .join('');

      matrixChartHost.innerHTML =
        '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Multi-strategy $100,000 growth comparison">' +
          '<line x1="' + padL + '" y1="' + padT + '" x2="' + (w - padR) + '" y2="' + padT + '" stroke="var(--border)" stroke-dasharray="3 3" />' +
          '<line x1="' + padL + '" y1="' + midY.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + midY.toFixed(1) + '" stroke="var(--border)" stroke-dasharray="3 3" />' +
          '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (w - padR) + '" y2="' + (padT + plotH) + '" stroke="var(--border)" />' +
          '<line x1="' + padL + '" y1="' + baseY.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + baseY.toFixed(1) + '" stroke="#94a3b8" stroke-dasharray="5 4" />' +
          '<text x="' + (padL - 6) + '" y="' + (padT + 4) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + formatCompactK(max) + '</text>' +
          '<text x="' + (padL - 6) + '" y="' + (midY + 4).toFixed(1) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + formatCompactK(midVal) + '</text>' +
          '<text x="' + (padL - 6) + '" y="' + (padT + plotH + 4) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + formatCompactK(min) + '</text>' +
          polylines +
          '<text x="' + padL + '" y="' + (h - 7) + '" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(activeDates[0] || '') + '</text>' +
          '<text x="' + (padL + plotW / 2) + '" y="' + (h - 7) + '" text-anchor="middle" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(activeDates[Math.floor(activeDates.length / 2)] || '') + '</text>' +
          '<text x="' + (w - padR) + '" y="' + (h - 7) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(activeDates[activeDates.length - 1] || '') + '</text>' +
        '</svg>';
    }

    // Sub-Tab 2: Portfolio PnL metrics + SVG chart
    const pnlTitle = document.getElementById('bt-pnl-title');
    if (pnlTitle) pnlTitle.textContent = 'Portfolio Historical PnL (' + state.horizon + ')';

    const metricsHost = document.getElementById('bt-metrics');
    if (metricsHost) {
      metricsHost.innerHTML =
        '<div class="bt-stat"><span>Value · $100K PnL</span><strong class="mono">' + formatUsd(bt.endingUsd) + '</strong><span class="mono ' + (bt.gainUsd >= 0 ? 'positive' : 'negative') + '">' + formatSignedUsd(bt.gainUsd) + '</span></div>' +
        '<div class="bt-stat"><span>' + escapeHtml(state.horizon) + ' Return · Alpha</span><strong class="mono ' + (bt.totalReturnPositive ? 'positive' : 'negative') + '">' + bt.totalReturn + '</strong><span class="mono ' + (bt.alphaPositive ? 'positive' : 'negative') + '">' + bt.alpha + ' vs ' + escapeHtml(state.benchmark) + '</span></div>' +
        '<div class="bt-stat"><span>CAGR · Today (Live)</span><strong class="mono">' + bt.cagr + '</strong><span class="mono ' + (bt.todayPositive ? 'positive' : 'negative') + '">Today ' + bt.todayLivePct + '</span></div>' +
        '<div class="bt-stat"><span>Sharpe · Max DD</span><strong class="mono">' + bt.sharpe + ' · ' + bt.maxDrawdown + '</strong><span class="mono">Realized weekly</span></div>';
    }

    const pnlReadout = document.getElementById('bt-pnl-readout');
    if (pnlReadout) {
      const lastDate = bt.dates[bt.dates.length - 1] || '—';
      const portLast = bt.portCurve[bt.portCurve.length - 1] || STARTING_USD;
      const benchLast = bt.benchCurve[bt.benchCurve.length - 1] || STARTING_USD;
      pnlReadout.innerHTML =
        '<span>Week: <strong>' + escapeHtml(lastDate) + '</strong></span>' +
        '<div class="bt-readout-items">' +
          '<span>Portfolio: <strong>' + formatUsd(portLast) + '</strong></span>' +
          '<span>' + escapeHtml(state.benchmark) + ': <strong>' + formatUsd(benchLast) + '</strong></span>' +
        '</div>';
    }

    const chartHost = document.getElementById('bt-chart-host');
    if (chartHost) {
      const all = bt.portCurve.concat(bt.benchCurve).concat([STARTING_USD]);
      const min = Math.min(...all);
      const max = Math.max(...all);
      const span = max - min || 1;
      const w = 560;
      const h = 215;
      const padL = 54;
      const padR = 14;
      const padT = 16;
      const padB = 26;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;
      const toPts = (arr) =>
        arr
          .map((v, i) => {
            const x = (padL + (i / Math.max(1, arr.length - 1)) * plotW).toFixed(1);
            const y = (padT + plotH - ((v - min) / span) * plotH).toFixed(1);
            return x + ',' + y;
          })
          .join(' ');
      const midVal = (min + max) / 2;
      const midY = padT + plotH - ((midVal - min) / span) * plotH;
      const baseY = padT + plotH - ((STARTING_USD - min) / span) * plotH;

      chartHost.innerHTML =
        '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Backtest historical PnL curve vs benchmark">' +
          '<line x1="' + padL + '" y1="' + padT + '" x2="' + (w - padR) + '" y2="' + padT + '" stroke="var(--border)" stroke-dasharray="3 3" />' +
          '<line x1="' + padL + '" y1="' + midY.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + midY.toFixed(1) + '" stroke="var(--border)" stroke-dasharray="3 3" />' +
          '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (w - padR) + '" y2="' + (padT + plotH) + '" stroke="var(--border)" />' +
          '<line x1="' + padL + '" y1="' + baseY.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + baseY.toFixed(1) + '" stroke="#94a3b8" stroke-dasharray="5 4" />' +
          '<text x="' + (padL - 6) + '" y="' + (padT + 4) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + formatCompactK(max) + '</text>' +
          '<text x="' + (padL - 6) + '" y="' + (midY + 4).toFixed(1) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + formatCompactK(midVal) + '</text>' +
          '<text x="' + (padL - 6) + '" y="' + (padT + plotH + 4) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + formatCompactK(min) + '</text>' +
          '<polyline fill="none" stroke="#64748b" stroke-width="1.8" stroke-dasharray="4 3" points="' + toPts(bt.benchCurve) + '" />' +
          '<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="' + toPts(bt.portCurve) + '" />' +
          '<text x="' + padL + '" y="' + (h - 7) + '" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(bt.dates[0] || '') + '</text>' +
          '<text x="' + (padL + plotW / 2) + '" y="' + (h - 7) + '" text-anchor="middle" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(bt.dates[Math.floor(bt.dates.length / 2)] || '') + '</text>' +
          '<text x="' + (w - padR) + '" y="' + (h - 7) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(bt.dates[bt.dates.length - 1] || '') + '</text>' +
        '</svg>';
    }

    // Sub-Tab 3: Rebalance Digest
    const digest = computeRebalanceDigest();
    const rebSummary = document.getElementById('bt-rebalance-summary');
    if (rebSummary) {
      rebSummary.innerHTML =
        '<div><strong>Split:</strong> <span class="mono">Semis ' + digest.semisWeightPct + '% · Mag7 ' + digest.mag7WeightPct + '%</span></div>' +
        '<div class="mono">Suggested Turnover: <strong>' + digest.turnoverPct + '%</strong></div>';
    }

    const rebList = document.getElementById('bt-rebalance-list');
    if (rebList) {
      rebList.innerHTML = digest.items
        .map((item) => {
          const actCls = item.action === 'Trim' ? 'negative' : item.action === 'Add' ? 'positive' : '';
          const driftTxt = (item.drift > 0 ? '+' : '') + item.drift + '%';
          return '<div class="rebalance-row">' +
            '<div><strong class="mono">' + escapeHtml(item.ticker) + '</strong> <span class="rebalance-meta mono">' + item.curPct + '% -> ' + item.targetPct + '%</span></div>' +
            '<div class="mono ' + actCls + '">' + escapeHtml(item.action) + ' (' + driftTxt + ')</div>' +
          '</div>';
        })
        .join('');
    }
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

    switchBacktestSubTab(state.btSubTab || 'matrix');
    renderBacktestMetricsAndDigest();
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
    log.innerHTML = html + (state.chatLoading ? '<div class="chat-msg model">Analyzing live spots, strategy matrix &amp; strike context…</div>' : '');
    log.scrollTop = log.scrollHeight;
  }

  async function sendGeminiQuestion(questionText) {
    const trimmed = questionText.trim();
    if (!trimmed || state.chatLoading) return;

    switchBacktestSubTab('rebalance-ai');
    state.chatMessages.push({ role: 'user', text: trimmed });
    state.chatLoading = true;
    renderChatLog();

    const bt = computeBacktest();
    const greed = typeof EA.getLiveGreedData === 'function' ? EA.getLiveGreedData() : {};
    const rebalanceDigest = computeRebalanceDigest();
    const matrixBundle = computeStrategyMatrix();
    const strategyMatrix = matrixBundle.rows.map((r) => ({
      name: r.name,
      todayPct: Number(r.todayPct.toFixed(2)),
      ytdPct: Number(r.ytdPct.toFixed(1)),
      ytdGainUsd: Math.round(r.ytdGainUsd),
      threeYrPct: Number(r.threeYrPct.toFixed(1)),
      threeYrGainUsd: Math.round(r.threeYrGainUsd),
      sharpe: Number(r.sharpe.toFixed(2)),
      maxDdPct: Number(r.maxDd.toFixed(1)),
      topDriver: r.topDriver,
    }));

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
      const res = await EA.apiRequest('/api/gemini/backtest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: payloadMessages,
          context: {
            startingPortfolioUsd: STARTING_USD,
            quoteFeedStatus: state.feedStatus,
            historySource: bt.historySource,
            lastSyncedAt: state.lastSyncedAt ? new Date(state.lastSyncedAt).toISOString() : null,
            portfolio: state.holdings,
            horizon: state.horizon,
            benchmark: state.benchmark,
            benchmarks: BENCHMARKS,
            liveSpots,
            backtestMetrics: {
              endingUsd: Math.round(bt.endingUsd),
              gainUsd: Math.round(bt.gainUsd),
              todayLivePct: bt.todayLivePct,
              totalReturn: bt.totalReturn,
              cagr: bt.cagr,
              maxDrawdown: bt.maxDrawdown,
              sharpe: bt.sharpe,
              alpha: bt.alpha,
            },
            rebalanceDigest,
            strategyComparisonMatrix: strategyMatrix,
            moneyVestGreedIndex: greed,
            selectedChainTicker: state.chainTicker,
          },
        }),
      });

      const data = res.data;
      if (!res.ok) {
        throw new Error((data && data.error) || 'Gemini request failed.');
      }
      state.chatMessages.push({ role: 'model', text: (data && data.reply) || 'No reply received.' });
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

  function wireStrategyEvents() {
    document.querySelectorAll('.bt-subtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const subId = btn.getAttribute('data-bt-subtab') || 'matrix';
        switchBacktestSubTab(subId);
      });
    });

    const editWeightsBtn = document.getElementById('bt-edit-weights-btn');
    if (editWeightsBtn) {
      editWeightsBtn.addEventListener('click', () => {
        switchBacktestSubTab('pnl');
      });
    }

    document.querySelectorAll('.bt-matrix-range-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.bt-matrix-range-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.matrixRange = btn.getAttribute('data-matrix-range') || '3Y';
        renderBacktestMetricsAndDigest();
      });
    });

    document.querySelectorAll('.bt-horizon-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.bt-horizon-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.horizon = btn.getAttribute('data-horizon') || 'YTD';
        renderBacktestMetricsAndDigest();
      });
    });

    const btBench = document.getElementById('bt-benchmark');
    if (btBench) {
      btBench.addEventListener('change', (e) => {
        state.benchmark = e.target.value;
        renderBacktestMetricsAndDigest();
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
          renderBacktestMetricsAndDigest();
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
        let remaining = 100;
        state.holdings = state.holdings.map((h, i) => {
          if (i === state.holdings.length - 1) {
            return { ticker: h.ticker, weight: Math.max(0, remaining) };
          }
          const w = Math.round(((Number(h.weight) || 0) / sum) * 100);
          remaining -= w;
          return { ticker: h.ticker, weight: w };
        });
        renderBacktest();
      });
    }

    const applyRebalBtn = document.getElementById('bt-apply-rebalance-btn');
    if (applyRebalBtn) {
      applyRebalBtn.addEventListener('click', () => {
        const digest = computeRebalanceDigest();
        state.holdings = digest.items.map((item) => ({
          ticker: item.ticker,
          weight: item.targetPct,
        }));
        renderBacktest();
      });
    }

    const askRebalBtn = document.getElementById('bt-ask-rebalance-btn');
    if (askRebalBtn) {
      askRebalBtn.addEventListener('click', () => {
        void sendGeminiQuestion(
          'Review my Rebalance Digest and current Mag7/Semis split. Should I trim or add right now, and which option strikes complement this rebalance?'
        );
      });
    }

    const matrixBody = document.getElementById('bt-matrix-body');
    if (matrixBody) {
      matrixBody.addEventListener('click', (e) => {
        const btn = e.target.closest('.load-strategy-btn');
        if (!btn) return;
        const id = btn.getAttribute('data-strategy-id');
        const history = resolveEffectiveHistory();
        const preset = buildStrategyPresets(history).find((p) => p.id === id);
        if (!preset) return;
        state.holdings = preset.holdings.map((h) => ({ ticker: h.ticker, weight: Math.round(h.weight) }));
        switchBacktestSubTab('pnl');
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
  }

  EA.renderBacktest = renderBacktest;
  EA.switchBacktestSubTab = switchBacktestSubTab;
  EA.wireStrategyEvents = wireStrategyEvents;
})();
