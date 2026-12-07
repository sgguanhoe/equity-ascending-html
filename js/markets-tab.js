/* js/markets-tab.js — MoneyVest Greed Index, Market-Cap Treemap & Watchlist */
(() => {
  'use strict';

  const EA = window.EquityAscending;
  const { EQUITIES, BENCHMARKS, GREED_DATA, state, escapeHtml } = EA;

  function getLiveGreedData() {
    if (state.greedPeriod !== 'today' || state.feedStatus === 'loading') {
      return GREED_DATA[state.greedPeriod] || GREED_DATA.today;
    }
    const advancers = EQUITIES.filter((e) => e.changePct > 0).length;
    const avgPct = EQUITIES.reduce((s, e) => s + e.changePct, 0) / EQUITIES.length;
    const breadthScore = Math.round((advancers / EQUITIES.length) * 100);
    const momentumScore = Math.max(10, Math.min(95, Math.round(52 + avgPct * 8)));
    const semiSpread = BENCHMARKS.SOXX.changePct - BENCHMARKS.SPY.changePct;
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
        if (typeof EA.renderChain === 'function') EA.renderChain();
        if (typeof EA.switchTab === 'function') EA.switchTab('chain');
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
  }

  EA.getLiveGreedData = getLiveGreedData;
  EA.renderGreedIndex = renderGreedIndex;
  EA.renderTreemap = renderTreemap;
  EA.renderWatchlist = renderWatchlist;
  EA.wireMarketsEvents = wireMarketsEvents;
})();
