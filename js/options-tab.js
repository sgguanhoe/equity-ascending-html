/* js/options-tab.js — Options Alpha Score (15 Stocks), Sweeps & Chain Ladder */
(() => {
  'use strict';

  const EA = window.EquityAscending;
  const { EQUITIES, OPTIONS_SWEEPS, OPTION_SPLITS, state, escapeHtml, formatNotional } = EA;

  function computeAlphaScore(eq) {
    const flowPts = Math.min(28, Math.max(-12, eq.netFlowM / 18));
    const skewPts = (1 - Math.min(1.1, eq.putCall)) * 34;
    const volPts = Math.min(18, Math.max(0, (eq.relVol - 0.75) * 18));
    const momentumPts = Math.min(18, Math.max(-12, eq.changePct * 2.2));
    const darkPts = Math.max(0, (eq.darkPoolPct - 36) * 1.1);
    const raw = Math.round(44 + flowPts + skewPts + volPts + momentumPts + darkPts);
    return Math.max(18, Math.min(98, raw));
  }

  function renderOptionsTab() {
    const screenerBody = document.getElementById('options-screener-body');
    if (screenerBody) {
      const enriched = EQUITIES.map((eq) => {
        const alpha = computeAlphaScore(eq);
        const bias = eq.putCall <= 0.62 ? 'Calls' : eq.putCall >= 0.80 ? 'Puts' : 'Neutral';
        return { eq, alpha, bias };
      })
        .filter((row) => {
          if (state.optAlphaFilter === 'high') return row.alpha >= 75;
          if (state.optAlphaFilter === 'calls') return row.bias === 'Calls';
          if (state.optAlphaFilter === 'puts') return row.bias === 'Puts';
          return true;
        })
        .sort((a, b) => b.alpha - a.alpha);

      if (enriched.length === 0) {
        screenerBody.innerHTML = '<tr><td colspan="7">No tracked equities match this options filter.</td></tr>';
      } else {
        screenerBody.innerHTML = enriched
          .map((item) => {
            const eq = item.eq;
            const up = eq.changePct >= 0;
            const alphaCls = item.alpha >= 75 ? 'positive' : item.alpha <= 45 ? 'negative' : 'warning';
            const pcCls = eq.putCall <= 0.62 ? 'positive' : eq.putCall >= 0.80 ? 'negative' : '';
            return '<tr>' +
              '<td class="mono"><strong>' + escapeHtml(eq.ticker) + '</strong> <span style="color:var(--text-muted);font-size:0.75rem">' + escapeHtml(item.bias) + '</span></td>' +
              '<td class="num mono">$' + eq.price.toFixed(2) + '</td>' +
              '<td class="num mono ' + (up ? 'positive' : 'negative') + '">' + (up ? '+' : '') + eq.changePct.toFixed(2) + '%</td>' +
              '<td class="num mono alpha-score ' + alphaCls + '">' + item.alpha + '</td>' +
              '<td class="num mono">' + eq.ivRank + '%</td>' +
              '<td class="num mono ' + pcCls + '">' + eq.putCall.toFixed(2) + '</td>' +
              '<td class="num"><button type="button" class="btn btn-secondary btn-sm opt-chain-jump" data-chain-ticker="' + escapeHtml(eq.ticker) + '">Chain</button></td>' +
            '</tr>';
          })
          .join('');
      }
    }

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

  function wireOptionsEvents() {
    document.querySelectorAll('.opt-alpha-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.opt-alpha-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.optAlphaFilter = btn.getAttribute('data-alpha-filter') || 'all';
        renderOptionsTab();
      });
    });

    const screenerBody = document.getElementById('options-screener-body');
    if (screenerBody) {
      screenerBody.addEventListener('click', (e) => {
        const jumpBtn = e.target.closest('.opt-chain-jump');
        if (!jumpBtn) return;
        const sym = jumpBtn.getAttribute('data-chain-ticker') || 'NVDA';
        state.chainTicker = sym;
        const selEl = document.getElementById('chain-ticker');
        if (selEl) selEl.value = sym;
        renderChain();
        if (typeof EA.switchTab === 'function') EA.switchTab('chain');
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
          if (typeof EA.switchBacktestSubTab === 'function') EA.switchBacktestSubTab('rebalance-ai');
          if (typeof EA.switchTab === 'function') EA.switchTab('backtest');
          input.focus();
        }
      });
    }
  }

  EA.computeAlphaScore = computeAlphaScore;
  EA.renderOptionsTab = renderOptionsTab;
  EA.renderChain = renderChain;
  EA.wireOptionsEvents = wireOptionsEvents;
})();
