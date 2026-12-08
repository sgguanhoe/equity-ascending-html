/* js/markets-tab.js — Benchmarks, Greed Index, Treemap, Stock Price Chart & Watchlist / PCR */
(() => {
  'use strict';

  const EA = window.EquityAscending;
  const { EQUITIES, BENCHMARKS, BIG_MONEY_FUNDS, GREED_DATA, state, escapeHtml } = EA;

  function clampFive(val) {
    return Number(Math.max(-5, Math.min(5, val)).toFixed(1));
  }

  function renderBenchmarks() {
    const host = document.getElementById('benchmarks-strip');
    if (!host) return;
    const syms = ['SPY', 'QQQ', 'SOXX'];
    host.innerHTML = syms
      .map((sym) => {
        const bm = BENCHMARKS[sym] || { price: 0, changePct: 0 };
        const up = bm.changePct >= 0;
        const cls = up ? 'positive' : 'negative';
        return '<div class="bm-pill">' +
          '<span class="bm-pill-sym">' + sym + '</span>' +
          '<span class="bm-pill-price">$' + bm.price.toFixed(2) + '</span>' +
          '<span class="bm-pill-chg ' + cls + '">' + (up ? '+' : '') + bm.changePct.toFixed(2) + '%</span>' +
        '</div>';
      })
      .join('');
  }

  function getLiveGreedData() {
    if (state.greedPeriod !== 'today') {
      return GREED_DATA[state.greedPeriod] || GREED_DATA.today;
    }
    const hasSyncedLive = state.feedStatus !== 'loading' && Boolean(state.lastSyncedAt);
    const advancers = EQUITIES.filter((e) => e.changePct > 0).length;
    const avgPct = EQUITIES.reduce((s, e) => s + e.changePct, 0) / Math.max(1, EQUITIES.length);
    const avgPutCall = EQUITIES.reduce((s, e) => s + e.putCall, 0) / Math.max(1, EQUITIES.length);
    const avgIv = EQUITIES.reduce((s, e) => s + e.ivRank, 0) / Math.max(1, EQUITIES.length);
    const semiSpread = BENCHMARKS.SOXX.changePct - BENCHMARKS.SPY.changePct;

    if (!hasSyncedLive) {
      const baselineScore = Math.max(18, Math.min(82, Math.round(48 + avgPct * 5 + semiSpread * 2)));
      const label = baselineScore >= 75 ? 'Extreme Greed' : baselineScore >= 58 ? 'Greed' : baselineScore <= 25 ? 'Extreme Fear' : baselineScore <= 42 ? 'Fear' : 'Neutral';
      return {
        score: baselineScore,
        label,
        factors: [
          { name: 'Breadth (15 Names)', val: advancers + '/' + EQUITIES.length + ' Advancing' },
          { name: 'Put / Call Demand', val: avgPutCall.toFixed(2) + ' · ' + (avgPutCall < 0.65 ? 'Call Skew' : 'Hedged') },
          { name: 'SOXX vs SPY', val: (semiSpread >= 0 ? '+' : '') + semiSpread.toFixed(2) + '% Spread' },
          { name: 'Mean IV Rank', val: Math.round(avgIv) + '% · ' + (avgIv > 55 ? 'Elevated' : 'Calm') }
        ]
      };
    }

    const breadthScore = Math.round((advancers / Math.max(1, EQUITIES.length)) * 100);
    const momentumScore = Math.max(10, Math.min(95, Math.round(52 + avgPct * 8)));
    const riskAppetiteScore = Math.max(15, Math.min(95, Math.round(54 + semiSpread * 7)));
    const composite = Math.max(8, Math.min(96, Math.round(breadthScore * 0.35 + momentumScore * 0.4 + riskAppetiteScore * 0.25)));
    const label = composite >= 75 ? 'Extreme Greed' : composite >= 58 ? 'Greed' : composite <= 25 ? 'Extreme Fear' : composite <= 42 ? 'Fear' : 'Neutral';

    return {
      score: composite,
      label,
      factors: [
        { name: 'Live Breadth', val: advancers + '/' + EQUITIES.length + ' Advancing' },
        { name: 'Session Momentum', val: (avgPct >= 0 ? '+' : '') + avgPct.toFixed(2) + '% Avg' },
        { name: 'SOXX vs SPY', val: (semiSpread >= 0 ? '+' : '') + semiSpread.toFixed(2) + '% Spread' },
        { name: 'Put / Call Demand', val: avgPutCall.toFixed(2) + ' · ' + (avgPutCall < 0.65 ? 'Call Bias' : 'Put Hedge') }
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
        '<div><span>Put/Call</span><strong class="mono">' + sel.putCall.toFixed(2) + '</strong></div>' +
        '<div><span>Dark Pool</span><strong class="mono">' + sel.darkPoolPct.toFixed(1) + '%</strong></div>' +
      '</div>' +
      '<button type="button" class="btn btn-primary btn-sm" id="jump-to-chain">Open ' + escapeHtml(sel.ticker) + ' Strikes</button>';

    const jumpBtn = document.getElementById('jump-to-chain');
    if (jumpBtn) {
      jumpBtn.addEventListener('click', () => {
        if (typeof EA.openStrikeDrawer === 'function') {
          EA.openStrikeDrawer(sel.ticker);
        }
      });
    }
  }

  function buildFallbackWeeklySeries(sym, liveSpot, annRet, weekCount) {
    const spot = liveSpot > 0 ? liveSpot : 100;
    const weeklyDrift = Math.pow(1 + annRet, 1 / 52) - 1;
    let seed = 0;
    for (let i = 0; i < sym.length; i += 1) seed += sym.charCodeAt(i);
    const out = new Array(weekCount).fill(Number(spot.toFixed(2)));
    for (let i = weekCount - 2; i >= 0; i -= 1) {
      const wave = Math.sin((i + seed) * 0.29) * 0.014 + Math.cos((i * 2 + seed) * 0.13) * 0.008;
      out[i] = Number((out[i + 1] / (1 + weeklyDrift + wave)).toFixed(2));
    }
    return out;
  }

  function buildEquityPriceSeries(ticker, horizon) {
    let dates = [];
    let fullSeries = null;
    let source = 'fallback';
    const hd = state.historyData;

    if (hd && Array.isArray(hd.dates) && hd.dates.length >= 20 && hd.series && Array.isArray(hd.series[ticker]) && hd.series[ticker].length === hd.dates.length) {
      dates = hd.dates.slice();
      fullSeries = hd.series[ticker].slice();
      source = hd.source || 'yahoo-weekly';
    } else {
      const weeks = 156;
      const now = new Date();
      const utcDay = now.getUTCDay();
      const diffToMon = utcDay === 0 ? -6 : 1 - utcDay;
      const endMon = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffToMon));
      for (let i = weeks - 1; i >= 0; i -= 1) {
        dates.push(new Date(endMon.getTime() - i * 7 * 86400000).toISOString().slice(0, 10));
      }
      const eq = EQUITIES.find((e) => e.ticker === ticker) || EQUITIES[0];
      fullSeries = buildFallbackWeeklySeries(eq.ticker, eq.price, eq.annRet, weeks);
    }

    const len = dates.length;
    const endIdx = len - 1;
    let startIdx = 0;
    if (horizon === '1M') startIdx = Math.max(0, endIdx - 5);
    else if (horizon === '3M') startIdx = Math.max(0, endIdx - 13);
    else if (horizon === '6M') startIdx = Math.max(0, endIdx - 26);
    else if (horizon === '1Y') startIdx = Math.max(0, endIdx - 52);
    else if (horizon === '3Y') startIdx = 0;
    else {
      const latestYear = dates[endIdx].slice(0, 4);
      const yearStartIso = latestYear + '-01-01';
      let prevIdx = -1;
      for (let i = endIdx; i >= 0; i -= 1) {
        if (dates[i] < yearStartIso) {
          prevIdx = i;
          break;
        }
      }
      startIdx = prevIdx >= 0 ? prevIdx : Math.max(0, endIdx - 48);
    }

    const sliceDates = dates.slice(startIdx, endIdx + 1);
    const prices = fullSeries.slice(startIdx, endIdx + 1);
    const eq = EQUITIES.find((e) => e.ticker === ticker) || EQUITIES[0];
    const spot = eq.price > 0 ? eq.price : (prices[prices.length - 1] || 100);
    if (prices.length > 0 && eq.price > 0) {
      prices[prices.length - 1] = Number(eq.price.toFixed(2));
    }
    const startPrice = prices[0] || spot;
    const high = prices.length > 0 ? Math.max(...prices) : spot;
    const low = prices.length > 0 ? Math.min(...prices) : spot;
    const periodReturnPct = startPrice > 0 ? ((spot / startPrice) - 1) * 100 : 0;

    return { ticker, dates: sliceDates, prices, spot, startPrice, high, low, periodReturnPct, source };
  }

  function renderStockChart() {
    const tickerSel = document.getElementById('stock-chart-ticker');
    const spotEl = document.getElementById('stock-chart-spot');
    const kpisEl = document.getElementById('stock-chart-kpis');
    const svgHost = document.getElementById('stock-chart-svg-host');
    if (!tickerSel || !spotEl || !kpisEl || !svgHost) return;

    if (tickerSel.options.length === 0) {
      tickerSel.innerHTML = EQUITIES.map((e) => '<option value="' + escapeHtml(e.ticker) + '">' + escapeHtml(e.ticker) + ' · ' + escapeHtml(e.company) + '</option>').join('');
    }
    const eq = EQUITIES.find((e) => e.ticker === state.selectedTicker) || EQUITIES[0];
    tickerSel.value = eq.ticker;

    document.querySelectorAll('.stock-horizon-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-stock-horizon') === state.stockChartHorizon);
    });

    const series = buildEquityPriceSeries(eq.ticker, state.stockChartHorizon);
    const dayUp = eq.changePct >= 0;
    spotEl.innerHTML =
      '<span>$' + eq.price.toFixed(2) + '</span>' +
      '<span class="' + (dayUp ? 'positive' : 'negative') + '">' + (dayUp ? '+' : '') + eq.changePct.toFixed(2) + '% Today</span>';

    const alpha = typeof EA.computeAlphaScore === 'function' ? EA.computeAlphaScore(eq) : 70;
    const retUp = series.periodReturnPct >= 0;
    const updateKpis = (hoverIdx) => {
      const idx = typeof hoverIdx === 'number' && hoverIdx >= 0 && hoverIdx < series.prices.length ? hoverIdx : null;
      const hoverBlock = idx !== null
        ? '<span>Point (' + escapeHtml(series.dates[idx]) + ')</span><strong class="mono">$' + series.prices[idx].toFixed(2) + '</strong>'
        : '<span>Put/Call · Alpha</span><strong class="mono">' + eq.putCall.toFixed(2) + ' · Score ' + alpha + '</strong>';
      kpisEl.innerHTML =
        '<div class="stock-chart-kpi"><span>' + escapeHtml(state.stockChartHorizon) + ' Return</span><strong class="mono ' + (retUp ? 'positive' : 'negative') + '">' + (retUp ? '+' : '') + series.periodReturnPct.toFixed(1) + '%</strong></div>' +
        '<div class="stock-chart-kpi"><span>Period High</span><strong class="mono">$' + series.high.toFixed(2) + '</strong></div>' +
        '<div class="stock-chart-kpi"><span>Period Low</span><strong class="mono">$' + series.low.toFixed(2) + '</strong></div>' +
        '<div class="stock-chart-kpi" id="stock-kpi-hover">' + hoverBlock + '</div>';
    };

    updateKpis(null);

    const prices = series.prices;
    const dates = series.dates;
    if (prices.length < 2) {
      svgHost.innerHTML = '';
      return;
    }

    const W = 640;
    const H = 220;
    const padL = 50;
    const padR = 14;
    const padT = 16;
    const padB = 28;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const minP = Math.min(...prices) * 0.985;
    const maxP = Math.max(...prices) * 1.015;
    const span = Math.max(0.01, maxP - minP);
    const xAt = (i) => padL + (i / Math.max(1, prices.length - 1)) * innerW;
    const yAt = (p) => padT + innerH - ((p - minP) / span) * innerH;

    const linePts = prices.map((p, i) => xAt(i).toFixed(1) + ',' + yAt(p).toFixed(1));
    const areaPts = [padL + ',' + (padT + innerH)].concat(linePts).concat([(padL + innerW) + ',' + (padT + innerH)]).join(' ');
    const strokeCol = retUp ? '#16a34a' : '#dc2626';
    const fillCol = retUp ? 'rgba(22, 163, 74, 0.14)' : 'rgba(220, 38, 38, 0.14)';

    const gridYs = [0, 0.5, 1].map((t) => {
      const y = padT + innerH * (1 - t);
      const val = minP + span * t;
      return '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="var(--border)" stroke-dasharray="3 3" />' +
        '<text x="' + (padL - 6) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">$' + Math.round(val) + '</text>';
    }).join('');

    const midIdx = Math.floor(dates.length / 2);
    svgHost.innerHTML =
      '<svg id="stock-chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + escapeHtml(eq.ticker) + ' price chart">' +
        gridYs +
        '<polygon points="' + areaPts + '" fill="' + fillCol + '" />' +
        '<polyline fill="none" stroke="' + strokeCol + '" stroke-width="2.2" points="' + linePts.join(' ') + '" />' +
        '<circle cx="' + xAt(prices.length - 1).toFixed(1) + '" cy="' + yAt(prices[prices.length - 1]).toFixed(1) + '" r="3.5" fill="' + strokeCol + '" />' +
        '<text x="' + padL + '" y="' + (H - 8) + '" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(dates[0]) + '</text>' +
        '<text x="' + xAt(midIdx).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(dates[midIdx]) + '</text>' +
        '<text x="' + (W - padR) + '" y="' + (H - 8) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(dates[dates.length - 1]) + '</text>' +
        '<g id="stock-hover-group" style="display:none">' +
          '<line id="stock-hover-line" x1="0" y1="' + padT + '" x2="0" y2="' + (padT + innerH) + '" stroke="var(--text-muted)" stroke-width="1" stroke-dasharray="3 3" />' +
          '<circle id="stock-hover-dot" cx="0" cy="0" r="4.5" fill="var(--surface)" stroke="' + strokeCol + '" stroke-width="2.2" />' +
        '</g>' +
      '</svg>';

    const svgEl = document.getElementById('stock-chart-svg');
    const hoverGroup = document.getElementById('stock-hover-group');
    const hoverLine = document.getElementById('stock-hover-line');
    const hoverDot = document.getElementById('stock-hover-dot');
    if (svgEl && hoverGroup && hoverLine && hoverDot) {
      const handlePoint = (clientX) => {
        const rect = svgEl.getBoundingClientRect();
        if (!rect.width) return;
        const svgX = ((clientX - rect.left) / rect.width) * W;
        const rel = Math.max(0, Math.min(1, (svgX - padL) / innerW));
        const idx = Math.round(rel * (prices.length - 1));
        const cx = xAt(idx).toFixed(1);
        const cy = yAt(prices[idx]).toFixed(1);
        hoverGroup.style.display = 'inline';
        hoverLine.setAttribute('x1', cx);
        hoverLine.setAttribute('x2', cx);
        hoverDot.setAttribute('cx', cx);
        hoverDot.setAttribute('cy', cy);
        updateKpis(idx);
      };
      svgEl.addEventListener('mousemove', (e) => handlePoint(e.clientX));
      svgEl.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches[0]) handlePoint(e.touches[0].clientX);
      }, { passive: true });
      svgEl.addEventListener('mouseleave', () => {
        hoverGroup.style.display = 'none';
        updateKpis(null);
      });
    }
  }

  function computePcrAndSentiment() {
    const semiSpread = BENCHMARKS.SOXX.changePct - BENCHMARKS.SPY.changePct;
    const qqqSpread = BENCHMARKS.QQQ.changePct - BENCHMARKS.SPY.changePct;
    const fundsList = Object.values(BIG_MONEY_FUNDS);
    const newsList = Array.isArray(state.newsArticles) ? state.newsArticles : [];

    return EQUITIES.map((eq) => {
      const pcr = Number(Math.max(0.25, eq.putCall).toFixed(2));
      const estCallVolK = Math.max(14, Math.round((Math.sqrt(Math.max(50, eq.capB)) * 3.1 + Math.abs(eq.netFlowM) * 0.22) * eq.relVol));
      const estPutVolK = Math.max(6, Math.round(estCallVolK * pcr));
      const pcrVerdict = pcr <= 0.62 ? 'Call Skew' : pcr >= 0.8 ? 'Put Hedge' : 'Balanced';

      let fundScore = 0;
      for (const fund of fundsList) {
        const h = fund.holdings.find((x) => x.ticker === eq.ticker);
        if (!h) continue;
        const actionMult = h.action === 'New' ? 1.35 : h.action === 'Added' ? 1.15 : h.action === 'Trimmed' ? -0.85 : 0.75;
        fundScore += (h.weight / 20) * actionMult;
      }
      const pillar13f = clampFive(fundScore * 0.85 + eq.netFlowM / 130 + (eq.darkPoolPct - 40.5) * 0.32);

      const skewCore = (0.68 - pcr) * 11.5;
      const ivAdj = eq.ivRank > 65 ? -0.45 : eq.ivRank < 40 ? 0.35 : 0;
      const pillarDeltaSkew = clampFive(skewCore + ivAdj);

      const volBoost = (eq.relVol - 1.05) * 2.4 * (eq.changePct >= 0 ? 1 : -0.75);
      const momScore = eq.changePct * 0.42;
      const callHeat = pcr < 0.6 ? 0.9 : pcr > 0.82 ? -0.9 : 0;
      const pillarRetailHood = clampFive(volBoost + momScore + callHeat);

      const matchedNews = newsList.filter((n) => n.ticker === eq.ticker || (n.ticker === 'MACRO' && eq.group === 'mag7'));
      let newsBias = 0;
      for (let i = 0; i < Math.min(4, matchedNews.length); i += 1) {
        const art = matchedNews[i];
        newsBias += art.sentiment === 'Bullish' ? 0.85 : art.sentiment === 'Bearish' ? -0.85 : 0;
      }
      const macroTail = eq.group === 'semis' ? semiSpread * 0.25 : qqqSpread * 0.35;
      const growthAnchor = (eq.annRet - 0.24) * 5.2;
      const pillarNewsMacro = clampFive(newsBias + macroTail + growthAnchor);

      const compositeScore = clampFive(pillar13f * 0.3 + pillarDeltaSkew * 0.3 + pillarRetailHood * 0.2 + pillarNewsMacro * 0.2);
      const verdict = compositeScore >= 2.2 ? 'Strong Bullish' : compositeScore >= 0.7 ? 'Bullish' : compositeScore <= -2.2 ? 'Strong Bearish' : compositeScore <= -0.7 ? 'Bearish' : 'Neutral';

      return {
        ticker: eq.ticker,
        company: eq.company,
        group: eq.group,
        price: eq.price,
        changePct: eq.changePct,
        estCallVolK,
        estPutVolK,
        pcr,
        pcrVerdict,
        pillar13f,
        pillarDeltaSkew,
        pillarRetailHood,
        pillarNewsMacro,
        compositeScore,
        verdict
      };
    });
  }

  function buildSparkline(points, isUp) {
    const min = Math.min(...points);
    const max = Math.max(...points);
    const span = max - min || 1;
    const coords = points
      .map((val, i) => ((i / Math.max(1, points.length - 1)) * 60 + 2).toFixed(1) + ',' + (18 - ((val - min) / span) * 14).toFixed(1))
      .join(' ');
    const stroke = isUp ? 'var(--positive)' : 'var(--negative)';
    return '<svg width="64" height="20" viewBox="0 0 64 20" aria-hidden="true"><polyline fill="none" stroke="' + stroke + '" stroke-width="1.6" points="' + coords + '" /></svg>';
  }

  function scoreCls(val) {
    return val >= 0.7 ? 'positive' : val <= -0.7 ? 'negative' : '';
  }

  function fmtSignedScore(val) {
    return (val > 0 ? '+' : '') + val.toFixed(1);
  }

  function renderWatchlist() {
    document.querySelectorAll('.wl-subtab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-wl-subtab') === state.watchlistSubTab);
    });
    const tapePanel = document.getElementById('wl-panel-tape');
    const pcrPanel = document.getElementById('wl-panel-pcr');
    if (tapePanel) tapePanel.hidden = state.watchlistSubTab !== 'tape';
    if (pcrPanel) pcrPanel.hidden = state.watchlistSubTab !== 'pcr-sentiment';

    const q = state.search.trim().toLowerCase();

    const tbody = document.getElementById('watchlist-body');
    if (tbody) {
      const sortKey = state.watchlistSortKey || 'capB';
      const dirMult = state.watchlistSortDir === 'asc' ? 1 : -1;
      const rows = EQUITIES.filter(
        (e) =>
          (state.heatmapGroup === 'all' || e.group === state.heatmapGroup) &&
          (!q || e.ticker.toLowerCase().includes(q) || e.company.toLowerCase().includes(q))
      )
        .slice()
        .sort((a, b) => {
          if (sortKey === 'ticker') return a.ticker.localeCompare(b.ticker) * dirMult;
          return ((a[sortKey] || 0) - (b[sortKey] || 0)) * dirMult;
        });

      if (rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9">No equities match your search.</td></tr>';
      } else {
        tbody.innerHTML = rows
          .map((item) => {
            const up = item.changePct >= 0;
            const bias = item.netFlowM > 50 ? 'Accumulation' : item.netFlowM < -20 ? 'Distribution' : 'Neutral';
            const biasCls = item.netFlowM > 50 ? 'positive' : item.netFlowM < -20 ? 'negative' : '';
            const pcCls = item.putCall <= 0.62 ? 'positive' : item.putCall >= 0.8 ? 'negative' : '';
            const selCls = item.ticker === state.selectedTicker ? 'itm-row' : '';
            return '<tr class="' + selCls + '" data-watch-ticker="' + escapeHtml(item.ticker) + '">' +
              '<td class="mono"><strong>' + escapeHtml(item.ticker) + '</strong> <span class="col-lg" style="color:var(--text-muted);font-size:0.75rem;font-family:var(--font-sans)">' + escapeHtml(item.company) + '</span></td>' +
              '<td class="num mono">$' + item.price.toFixed(2) + '</td>' +
              '<td class="num mono ' + (up ? 'positive' : 'negative') + '">' + (up ? '+' : '') + item.changePct.toFixed(2) + '%</td>' +
              '<td class="num mono ' + pcCls + '">' + item.putCall.toFixed(2) + '</td>' +
              '<td class="num mono col-md">$' + item.capB.toLocaleString() + 'B</td>' +
              '<td class="num mono col-md">' + item.relVol.toFixed(2) + 'x</td>' +
              '<td class="col-lg ' + biasCls + '">' + bias + '</td>' +
              '<td class="num col-sm">' + buildSparkline(item.spark, up) + '</td>' +
              '<td class="num"><button type="button" class="btn btn-secondary btn-sm wl-strikes-btn" data-chain-ticker="' + escapeHtml(item.ticker) + '">Strikes</button></td>' +
            '</tr>';
          })
          .join('');
      }
    }

    const pcrStrip = document.getElementById('pcr-summary-strip');
    const pcrBody = document.getElementById('pcr-sentiment-body');
    if (pcrStrip && pcrBody) {
      const pcrRows = computePcrAndSentiment().filter(
        (r) =>
          (state.heatmapGroup === 'all' || r.group === state.heatmapGroup) &&
          (!q || r.ticker.toLowerCase().includes(q) || r.company.toLowerCase().includes(q))
      );

      const count = Math.max(1, pcrRows.length);
      const meanPcr = pcrRows.reduce((s, r) => s + r.pcr, 0) / count;
      const callSkewCount = pcrRows.filter((r) => r.pcr <= 0.62).length;
      const putHedgeCount = pcrRows.filter((r) => r.pcr >= 0.8).length;
      const meanComp = pcrRows.reduce((s, r) => s + r.compositeScore, 0) / count;

      pcrStrip.innerHTML =
        '<div class="bt-stat"><span class="kpi-label">Mean PCR</span><strong class="mono">' + meanPcr.toFixed(2) + '</strong></div>' +
        '<div class="bt-stat"><span class="kpi-label">Call Skew (≤0.62)</span><strong class="mono positive">' + callSkewCount + ' names</strong></div>' +
        '<div class="bt-stat"><span class="kpi-label">Put Hedge (≥0.80)</span><strong class="mono negative">' + putHedgeCount + ' names</strong></div>' +
        '<div class="bt-stat"><span class="kpi-label">4-Pillar Mean (-5/+5)</span><strong class="mono ' + scoreCls(meanComp) + '">' + fmtSignedScore(meanComp) + '</strong></div>';

      if (pcrRows.length === 0) {
        pcrBody.innerHTML = '<tr><td colspan="8">No equities match your search.</td></tr>';
      } else {
        pcrBody.innerHTML = pcrRows
          .slice()
          .sort((a, b) => b.compositeScore - a.compositeScore)
          .map((r) => {
            const pcCls = r.pcr <= 0.62 ? 'positive' : r.pcr >= 0.8 ? 'negative' : '';
            return '<tr data-watch-ticker="' + escapeHtml(r.ticker) + '">' +
              '<td class="mono"><strong>' + escapeHtml(r.ticker) + '</strong></td>' +
              '<td class="num mono col-sm">' + r.estCallVolK + 'K / ' + r.estPutVolK + 'K</td>' +
              '<td class="num mono ' + pcCls + '"><strong>' + r.pcr.toFixed(2) + '</strong> <span class="col-md" style="font-size:0.68rem">' + escapeHtml(r.pcrVerdict) + '</span></td>' +
              '<td class="num mono col-md ' + scoreCls(r.pillar13f) + '">' + fmtSignedScore(r.pillar13f) + '</td>' +
              '<td class="num mono col-md ' + scoreCls(r.pillarDeltaSkew) + '">' + fmtSignedScore(r.pillarDeltaSkew) + '</td>' +
              '<td class="num mono col-lg ' + scoreCls(r.pillarRetailHood) + '">' + fmtSignedScore(r.pillarRetailHood) + '</td>' +
              '<td class="num mono col-lg ' + scoreCls(r.pillarNewsMacro) + '">' + fmtSignedScore(r.pillarNewsMacro) + '</td>' +
              '<td class="num mono ' + scoreCls(r.compositeScore) + '"><strong>' + fmtSignedScore(r.compositeScore) + '</strong> <span style="font-size:0.7rem">' + escapeHtml(r.verdict) + '</span></td>' +
            '</tr>';
          })
          .join('');
      }
    }
  }

  function wireMarketsEvents() {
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
        renderStockChart();
        renderWatchlist();
      });
    }

    const chartTickerSel = document.getElementById('stock-chart-ticker');
    if (chartTickerSel) {
      chartTickerSel.addEventListener('change', (e) => {
        state.selectedTicker = e.target.value || 'NVDA';
        renderTreemap();
        renderStockChart();
        renderWatchlist();
      });
    }

    document.querySelectorAll('.stock-horizon-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.stockChartHorizon = btn.getAttribute('data-stock-horizon') || '1Y';
        renderStockChart();
      });
    });

    document.querySelectorAll('.wl-subtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.watchlistSubTab = btn.getAttribute('data-wl-subtab') || 'tape';
        renderWatchlist();
      });
    });

    document.querySelectorAll('.sort-col-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-sort-key') || 'capB';
        if (state.watchlistSortKey === key) {
          state.watchlistSortDir = state.watchlistSortDir === 'desc' ? 'asc' : 'desc';
        } else {
          state.watchlistSortKey = key;
          state.watchlistSortDir = key === 'ticker' ? 'asc' : 'desc';
        }
        renderWatchlist();
      });
    });

    const watchBody = document.getElementById('watchlist-body');
    if (watchBody) {
      watchBody.addEventListener('click', (e) => {
        const strikeBtn = e.target.closest('.wl-strikes-btn');
        if (strikeBtn) {
          e.stopPropagation();
          const sym = strikeBtn.getAttribute('data-chain-ticker') || 'NVDA';
          if (typeof EA.openStrikeDrawer === 'function') EA.openStrikeDrawer(sym);
          return;
        }
        const row = e.target.closest('[data-watch-ticker]');
        if (!row) return;
        state.selectedTicker = row.getAttribute('data-watch-ticker') || 'NVDA';
        renderTreemap();
        renderStockChart();
        renderWatchlist();
        const chartCard = document.getElementById('ea-stock-chart');
        if (chartCard && typeof chartCard.scrollIntoView === 'function') {
          chartCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    }

    const pcrBody = document.getElementById('pcr-sentiment-body');
    if (pcrBody) {
      pcrBody.addEventListener('click', (e) => {
        const row = e.target.closest('[data-watch-ticker]');
        if (!row) return;
        state.selectedTicker = row.getAttribute('data-watch-ticker') || 'NVDA';
        renderTreemap();
        renderStockChart();
      });
    }

    const searchInput = document.getElementById('watchlist-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.search = e.target.value || '';
        renderWatchlist();
      });
    }
  }

  EA.renderBenchmarks = renderBenchmarks;
  EA.getLiveGreedData = getLiveGreedData;
  EA.renderGreedIndex = renderGreedIndex;
  EA.renderTreemap = renderTreemap;
  EA.renderStockChart = renderStockChart;
  EA.computePcrAndSentiment = computePcrAndSentiment;
  EA.renderWatchlist = renderWatchlist;
  EA.wireMarketsEvents = wireMarketsEvents;
})();
