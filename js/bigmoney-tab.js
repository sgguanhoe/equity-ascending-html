/* js/bigmoney-tab.js — Institutional & Congressional Trackers + Dark Pool Ledger */
(() => {
  'use strict';

  const EA = window.EquityAscending;
  const { EQUITIES, BENCHMARKS, BIG_MONEY_FUNDS, BIG_MONEY_DATA, state, escapeHtml, formatNotional } = EA;

  function renderBigMoney() {
    const semisMeta = document.getElementById('kpi-semis-meta');
    if (semisMeta) {
      const spread = BENCHMARKS.SOXX.changePct - BENCHMARKS.SPY.changePct;
      semisMeta.textContent = 'SOXX ' + (spread >= 0 ? '+' : '') + spread.toFixed(2) + '% vs SPY';
    }

    const fund = BIG_MONEY_FUNDS[state.selectedFund] || BIG_MONEY_FUNDS.pelosi;
    document.querySelectorAll('.fund-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-fund-id') === fund.id);
    });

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
            '<td>' + escapeHtml(h.note) + '</td>' +
          '</tr>';
        })
        .join('');
    }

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

  function wireBigMoneyEvents() {
    const fundSelector = document.getElementById('fund-selector');
    if (fundSelector) {
      fundSelector.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-fund-id]');
        if (!btn) return;
        state.selectedFund = btn.getAttribute('data-fund-id') || 'pelosi';
        renderBigMoney();
      });
    }

    const cloneFundBtn = document.getElementById('clone-fund-btn');
    if (cloneFundBtn) {
      cloneFundBtn.addEventListener('click', () => {
        const fund = BIG_MONEY_FUNDS[state.selectedFund] || BIG_MONEY_FUNDS.pelosi;
        const rawHoldings = fund.holdings.map((h) => ({ ticker: h.ticker, weight: h.weight }));
        if (typeof EA.enforceHoldingsCap === 'function') {
          const capped = EA.enforceHoldingsCap(rawHoldings, state.maxStocks || 5);
          state.holdings = capped.holdings;
          state.capNotice =
            capped.trimmedTickers.length > 0
              ? 'Trimmed ' + capped.trimmedTickers.join(', ') + ' to fit Max ' + (state.maxStocks || 5) + ' stocks + Cash.'
              : '';
        } else {
          state.holdings = rawHoldings.slice(0, state.maxStocks || 5);
        }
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
  }

  EA.renderBigMoney = renderBigMoney;
  EA.wireBigMoneyEvents = wireBigMoneyEvents;
})();
