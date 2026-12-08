/* js/pulse-tab.js — 4-Tab Shell Navigation & Bootloader */
(() => {
  'use strict';

  const EA = window.EquityAscending;
  const { state } = EA;

  function switchTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    const target = document.getElementById('tab-' + tabId);
    if (target) target.classList.add('active');

    document.querySelectorAll('.tab-trigger, .bottom-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
    });
  }

  function wireShellEvents() {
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
        if (typeof EA.renderStockChart === 'function') EA.renderStockChart();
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

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.strikeDrawerOpen && typeof EA.closeStrikeDrawer === 'function') {
        EA.closeStrikeDrawer();
      }
    });
  }

  EA.switchTab = switchTab;

  function boot() {
    if (typeof EA.hydrateCachedQuotes === 'function') EA.hydrateCachedQuotes();
    if (typeof EA.hydrateCachedNews === 'function') EA.hydrateCachedNews();
    if (typeof EA.wireStandaloneKeyControl === 'function') EA.wireStandaloneKeyControl();
    if (typeof EA.wirePriceFeedEvents === 'function') EA.wirePriceFeedEvents();
    if (typeof EA.wireMarketsEvents === 'function') EA.wireMarketsEvents();
    if (typeof EA.wireBigMoneyEvents === 'function') EA.wireBigMoneyEvents();
    if (typeof EA.wireOptionsEvents === 'function') EA.wireOptionsEvents();
    if (typeof EA.wireStrategyEvents === 'function') EA.wireStrategyEvents();
    wireShellEvents();

    if (typeof EA.updateSyncStatusUi === 'function') EA.updateSyncStatusUi();
    EA.renderAllLiveViews();
    if (typeof EA.scheduleAutoRefresh === 'function') EA.scheduleAutoRefresh();
    if (typeof EA.fetchLiveQuotes === 'function') void EA.fetchLiveQuotes(false);
    if (typeof EA.fetchMarketHistory === 'function') void EA.fetchMarketHistory();
    if (typeof EA.fetchMarketNews === 'function') void EA.fetchMarketNews(false);
  }

  boot();
})();
