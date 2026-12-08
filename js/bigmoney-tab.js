/* js/bigmoney-tab.js — Institutional Trackers, Dark Pool Ledger & Live News Wire */
(() => {
  'use strict';

  const EA = window.EquityAscending;
  const { EQUITIES, BENCHMARKS, BIG_MONEY_FUNDS, BIG_MONEY_DATA, state, escapeHtml, formatNotional } = EA;

  function formatNewsClock(ts) {
    if (!ts) return '—';
    const diffMin = Math.max(1, Math.round((Date.now() - ts) / 60000));
    if (diffMin < 60) return diffMin + 'm ago';
    const diffHr = Math.round(diffMin / 60);
    if (diffHr < 24) return diffHr + 'h ago';
    return Math.round(diffHr / 24) + 'd ago';
  }

  function renderBigMoney() {
    const mag7List = EQUITIES.filter((e) => e.group === 'mag7');
    const semisList = EQUITIES.filter((e) => e.group === 'semis');
    const mag7Flow = mag7List.reduce((s, e) => s + e.netFlowM, 0) / 1000;
    const semisFlow = semisList.reduce((s, e) => s + e.netFlowM, 0) / 1000;
    const mag7Acc = mag7List.filter((e) => e.netFlowM > 0).length;
    const dpMean = EQUITIES.reduce((s, e) => s + e.darkPoolPct, 0) / Math.max(1, EQUITIES.length);

    const kpiMag7 = document.getElementById('kpi-mag7-flow');
    const kpiMag7Meta = document.getElementById('kpi-mag7-meta');
    const kpiSemis = document.getElementById('kpi-semis-flow');
    const kpiSemisMeta = document.getElementById('kpi-semis-meta');
    const kpiDpMean = document.getElementById('kpi-dp-mean');
    if (kpiMag7) {
      kpiMag7.textContent = (mag7Flow >= 0 ? '+$' : '-$') + Math.abs(mag7Flow).toFixed(2) + 'B';
      kpiMag7.className = 'kpi-value mono ' + (mag7Flow >= 0 ? 'positive' : 'negative');
    }
    if (kpiMag7Meta) kpiMag7Meta.textContent = mag7Acc + ' of ' + mag7List.length + ' net accumulation';
    if (kpiSemis) {
      kpiSemis.textContent = (semisFlow >= 0 ? '+$' : '-$') + Math.abs(semisFlow).toFixed(2) + 'B';
      kpiSemis.className = 'kpi-value mono ' + (semisFlow >= 0 ? 'positive' : 'negative');
    }
    if (kpiSemisMeta) {
      const spread = BENCHMARKS.SOXX.changePct - BENCHMARKS.SPY.changePct;
      kpiSemisMeta.textContent = 'SOXX ' + (spread >= 0 ? '+' : '') + spread.toFixed(2) + '% vs SPY';
    }
    if (kpiDpMean) kpiDpMean.textContent = dpMean.toFixed(1) + '%';

    document.querySelectorAll('.bm-subtab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-bm-subtab') === state.bmSubTab);
    });
    const newsBtn = document.getElementById('bm-news-tab-btn');
    if (newsBtn) newsBtn.textContent = 'News (' + (state.newsArticles || []).length + ')';

    ['trackers', 'dark-pool', 'news'].forEach((sub) => {
      const panel = document.getElementById('bm-subpanel-' + sub);
      if (panel) panel.classList.toggle('active', state.bmSubTab === sub);
    });

    const fund = BIG_MONEY_FUNDS[state.selectedFund] || BIG_MONEY_FUNDS.pelosi;
    document.querySelectorAll('.fund-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-fund-id') === fund.id);
    });
    const cloneBtn = document.getElementById('clone-fund-btn');
    if (cloneBtn) cloneBtn.textContent = 'Backtest ' + fund.name.split(' ')[0];

    let liveFundDayPct = 0;
    const fundTotalW = fund.holdings.reduce((s, h) => s + h.weight, 0) || 1;
    for (const h of fund.holdings) {
      const eq = EQUITIES.find((e) => e.ticker === h.ticker);
      if (eq) liveFundDayPct += (h.weight / fundTotalW) * eq.changePct;
    }

    const summaryBar = document.getElementById('fund-summary-bar');
    if (summaryBar) {
      const dayCls = liveFundDayPct >= 0 ? 'positive' : 'negative';
      summaryBar.innerHTML =
        '<div><strong>' + escapeHtml(fund.name) + '</strong> · <span>' + escapeHtml(fund.subtitle) + '</span></div>' +
        '<div class="mono">' + escapeHtml(fund.filing) + ' · Live Day <strong class="' + dayCls + '">' + (liveFundDayPct >= 0 ? '+' : '') + liveFundDayPct.toFixed(2) + '%</strong></div>';
    }

    const fundBody = document.getElementById('fund-holdings-body');
    if (fundBody) {
      fundBody.innerHTML = fund.holdings
        .map((h) => {
          const eq = EQUITIES.find((e) => e.ticker === h.ticker) || EQUITIES[0];
          const up = eq.changePct >= 0;
          const actCls = h.action === 'Trimmed' ? 'warning' : h.action === 'New' || h.action === 'Added' ? 'positive' : '';
          return '<tr>' +
            '<td class="mono"><strong>' + escapeHtml(h.ticker) + '</strong></td>' +
            '<td class="num mono">' + h.weight + '%</td>' +
            '<td class="' + actCls + '">' + escapeHtml(h.action) + '</td>' +
            '<td class="num mono">$' + eq.price.toFixed(2) + '</td>' +
            '<td class="num mono ' + (up ? 'positive' : 'negative') + '">' + (up ? '+' : '') + eq.changePct.toFixed(2) + '%</td>' +
            '<td class="col-md">' + escapeHtml(h.note) + '</td>' +
            '<td class="num"><button type="button" class="btn btn-secondary btn-sm bm-strikes-btn" data-chain-ticker="' + escapeHtml(h.ticker) + '">Strikes</button></td>' +
          '</tr>';
        })
        .join('');
    }

    const tbody = document.getElementById('big-money-body');
    if (tbody) {
      const rows = BIG_MONEY_DATA.filter((r) => {
        const typeOk = state.bmType === 'all' || r.kind === state.bmType;
        const sentOk = state.bmSentiment === 'all' || r.signal === state.bmSentiment;
        const sizeOk = r.notional >= state.bmMinSize;
        return typeOk && sentOk && sizeOk;
      });

      if (rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6">No institutional prints match your filters.</td></tr>';
      } else {
        tbody.innerHTML = rows
          .map((r) => {
            const cls = r.signal === 'Bullish' ? 'positive' : r.signal === 'Bearish' ? 'negative' : 'warning';
            return '<tr data-dp-ticker="' + escapeHtml(r.ticker) + '">' +
              '<td class="mono">' + escapeHtml(r.time) + '</td>' +
              '<td class="mono"><strong>' + escapeHtml(r.ticker) + '</strong></td>' +
              '<td class="mono col-sm">' + escapeHtml(r.venue) + '</td>' +
              '<td class="num mono">' + formatNotional(r.notional) + '</td>' +
              '<td class="' + cls + '">' + escapeHtml(r.signal) + '</td>' +
              '<td class="col-md">' + escapeHtml(r.note) + '</td>' +
            '</tr>';
          })
          .join('');
      }
    }

    const newsTickerSel = document.getElementById('news-ticker-filter');
    if (newsTickerSel && newsTickerSel.options.length === 0) {
      const opts = ['<option value="ALL">All Tickers</option>', '<option value="MACRO">MACRO</option>']
        .concat(EQUITIES.map((e) => '<option value="' + escapeHtml(e.ticker) + '">' + escapeHtml(e.ticker) + '</option>'));
      newsTickerSel.innerHTML = opts.join('');
      newsTickerSel.value = state.newsTicker;
    }

    document.querySelectorAll('.news-cat-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-news-cat') === state.newsCategory);
    });

    const refreshNewsBtn = document.getElementById('refresh-news-btn');
    if (refreshNewsBtn) {
      refreshNewsBtn.disabled = Boolean(state.newsLoading);
      refreshNewsBtn.textContent = state.newsLoading ? 'Refreshing…' : 'Refresh News';
    }

    const newsListEl = document.getElementById('news-wire-list');
    const newsSubEl = document.getElementById('news-wire-sub');
    if (newsListEl) {
      const filteredNews = (state.newsArticles || []).filter((n) => {
        const catOk = state.newsCategory === 'all' || n.category === state.newsCategory;
        const tickOk = state.newsTicker === 'ALL' || n.ticker === state.newsTicker;
        const sentOk = state.newsSentiment === 'all' || n.sentiment === state.newsSentiment;
        return catOk && tickOk && sentOk;
      });
      if (newsSubEl) {
        newsSubEl.textContent = (state.newsSource || 'Desk Wire') + ' · ' + filteredNews.length + ' articles · Feeds Markets PCR News Pillar';
      }
      if (filteredNews.length === 0) {
        newsListEl.innerHTML = '<div class="news-item"><p class="news-summary">No catalyst articles match the active filters.</p></div>';
      } else {
        newsListEl.innerHTML = filteredNews
          .map((art) => {
            const sentCls = art.sentiment === 'Bullish' ? 'positive' : art.sentiment === 'Bearish' ? 'negative' : 'warning';
            const titleHtml = art.url
              ? '<a class="news-title" href="' + escapeHtml(art.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(art.headline) + '</a>'
              : '<div class="news-title">' + escapeHtml(art.headline) + '</div>';
            return '<article class="news-item">' +
              '<div class="news-meta">' +
                '<div class="mono"><strong>' + escapeHtml(art.ticker) + '</strong> · ' + escapeHtml(art.category || 'Company') + ' · ' + escapeHtml(art.source || 'Desk') + '</div>' +
                '<div class="mono"><span class="' + sentCls + '"><strong>' + escapeHtml(art.sentiment || 'Neutral') + '</strong></span> · ' + formatNewsClock(art.publishedAt) + '</div>' +
              '</div>' +
              titleHtml +
              (art.summary ? '<p class="news-summary">' + escapeHtml(art.summary) + '</p>' : '') +
            '</article>';
          })
          .join('');
      }
    }
  }

  function wireBigMoneyEvents() {
    document.querySelectorAll('.bm-subtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.bmSubTab = btn.getAttribute('data-bm-subtab') || 'trackers';
        renderBigMoney();
      });
    });

    const fundSelector = document.getElementById('fund-selector');
    if (fundSelector) {
      fundSelector.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-fund-id]');
        if (!btn) return;
        state.selectedFund = btn.getAttribute('data-fund-id') || 'pelosi';
        renderBigMoney();
      });
    }

    const fundBody = document.getElementById('fund-holdings-body');
    if (fundBody) {
      fundBody.addEventListener('click', (e) => {
        const btn = e.target.closest('.bm-strikes-btn');
        if (!btn) return;
        const sym = btn.getAttribute('data-chain-ticker') || 'NVDA';
        if (typeof EA.openStrikeDrawer === 'function') EA.openStrikeDrawer(sym);
      });
    }

    const bmBody = document.getElementById('big-money-body');
    if (bmBody) {
      bmBody.addEventListener('click', (e) => {
        const row = e.target.closest('[data-dp-ticker]');
        if (!row) return;
        const sym = row.getAttribute('data-dp-ticker') || 'NVDA';
        if (typeof EA.openStrikeDrawer === 'function') EA.openStrikeDrawer(sym);
      });
    }

    const cloneFundBtn = document.getElementById('clone-fund-btn');
    if (cloneFundBtn) {
      cloneFundBtn.addEventListener('click', () => {
        const fund = BIG_MONEY_FUNDS[state.selectedFund] || BIG_MONEY_FUNDS.pelosi;
        state.clonedFundId = fund.id;
        state.pnlFocus = 'cloned';
        state.btSubTab = 'pnl';
        if (typeof EA.renderBacktest === 'function') EA.renderBacktest();
        if (typeof EA.switchTab === 'function') EA.switchTab('backtest');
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

    const refreshNewsBtn = document.getElementById('refresh-news-btn');
    if (refreshNewsBtn) {
      refreshNewsBtn.addEventListener('click', () => {
        if (typeof EA.fetchMarketNews === 'function') EA.fetchMarketNews(true);
      });
    }

    document.querySelectorAll('.news-cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.newsCategory = btn.getAttribute('data-news-cat') || 'all';
        renderBigMoney();
      });
    });

    const newsTick = document.getElementById('news-ticker-filter');
    if (newsTick) {
      newsTick.addEventListener('change', (e) => {
        state.newsTicker = e.target.value || 'ALL';
        renderBigMoney();
      });
    }

    const newsSent = document.getElementById('news-sentiment-filter');
    if (newsSent) {
      newsSent.addEventListener('change', (e) => {
        state.newsSentiment = e.target.value || 'all';
        renderBigMoney();
      });
    }
  }

  EA.renderBigMoney = renderBigMoney;
  EA.wireBigMoneyEvents = wireBigMoneyEvents;
})();
