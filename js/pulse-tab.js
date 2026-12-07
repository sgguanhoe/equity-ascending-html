/* js/pulse-tab.js — Sector Rotation SVG, Alert Rules, Tab Navigation & Bootloader */
(() => {
  'use strict';

  const EA = window.EquityAscending;
  const { ROTATION_SERIES, BRIEFINGS, CONFIG, state, escapeHtml } = EA;

  function switchTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    const target = document.getElementById('tab-' + tabId);
    if (target) target.classList.add('active');

    document.querySelectorAll('.tab-trigger, .bottom-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
    });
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
            '<span><strong class="mono">' + escapeHtml(r.ticker) + '</strong> · ' + escapeHtml(r.kind) + ' ≥ $' + Number(r.thresholdM).toFixed(1) + 'M</span>' +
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

  function wireShellAndPulseEvents() {
    document.querySelectorAll('.tab-trigger, .bottom-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab');
        if (tab) switchTab(tab);
      });
    });

    const viewToggle = document.getElementById('view-mode-toggle');
    if (viewToggle) {
      viewToggle.addEventListener('click', () => {
        state.viewMode = state.viewMode === 'mobile' ? 'pc' : 'mobile';
        document.documentElement.setAttribute('data-view', state.viewMode);
        viewToggle.textContent = state.viewMode === 'mobile' ? 'PC Mode' : 'Mobile Mode';
        if (typeof EA.renderTreemap === 'function') EA.renderTreemap();
      });
    }

    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', () => {
        const html = document.documentElement;
        const next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        html.setAttribute('data-theme', next);
        themeToggle.textContent = next === 'light' ? 'Dark' : 'Light';
        if (typeof EA.renderGreedIndex === 'function') EA.renderGreedIndex();
        if (typeof EA.renderTreemap === 'function') EA.renderTreemap();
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
        EA.writeStorage(CONFIG.RULES_STORAGE_KEY, JSON.stringify(state.rules));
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
        EA.writeStorage(CONFIG.RULES_STORAGE_KEY, JSON.stringify(state.rules));
        renderPulse();
      });
    }
  }

  EA.switchTab = switchTab;
  EA.renderPulse = renderPulse;

  function boot() {
    if (typeof EA.hydrateCachedQuotes === 'function') EA.hydrateCachedQuotes();
    if (typeof EA.wireStandaloneKeyControl === 'function') EA.wireStandaloneKeyControl();
    if (typeof EA.wirePriceFeedEvents === 'function') EA.wirePriceFeedEvents();
    if (typeof EA.wireMarketsEvents === 'function') EA.wireMarketsEvents();
    if (typeof EA.wireBigMoneyEvents === 'function') EA.wireBigMoneyEvents();
    if (typeof EA.wireOptionsEvents === 'function') EA.wireOptionsEvents();
    if (typeof EA.wireStrategyEvents === 'function') EA.wireStrategyEvents();
    wireShellAndPulseEvents();

    if (typeof EA.updateSyncStatusUi === 'function') EA.updateSyncStatusUi();
    EA.renderAllLiveViews();
    renderPulse();
    if (typeof EA.scheduleAutoRefresh === 'function') EA.scheduleAutoRefresh();
    if (typeof EA.fetchLiveQuotes === 'function') void EA.fetchLiveQuotes(false);
    if (typeof EA.fetchMarketHistory === 'function') void EA.fetchMarketHistory();
  }

  boot();
})();
