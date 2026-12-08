/* js/options-tab.js — 1D/1W Options Flow Velocity, Whale Sweeps & Strike Drawer */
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

  function computeOptionsFlowMetrics() {
    return EQUITIES.map((eq) => {
      const alpha = computeAlphaScore(eq);
      const bias = eq.putCall <= 0.62 ? 'Calls' : eq.putCall >= 0.8 ? 'Puts' : 'Neutral';

      const skewTilt = (0.68 - eq.putCall) * 140;
      const dayMod = 1 + Math.max(-0.35, Math.min(0.45, (eq.relVol - 1) * 0.4 + eq.changePct * 0.025));
      const oneDayFlowM = Number((eq.netFlowM * dayMod + skewTilt * 0.35).toFixed(1));

      let sweepBonusM = 0;
      for (let i = 0; i < OPTIONS_SWEEPS.length; i += 1) {
        const s = OPTIONS_SWEEPS[i];
        if (s.ticker === eq.ticker) {
          sweepBonusM += (s.side === 'CALL' ? s.premium / 1e6 : -s.premium / 1e6) * 1.8;
        }
      }

      const baseDailyAvg = eq.netFlowM * 0.88 + skewTilt * 0.22;
      const oneWeekFlowM = Number((baseDailyAvg * 5 + oneDayFlowM * 0.35 + sweepBonusM).toFixed(1));
      const dailyAvg5dM = Number((oneWeekFlowM / 5).toFixed(1));

      const denom = Math.max(15, Math.abs(dailyAvg5dM));
      const rawRatio = (Math.abs(oneDayFlowM) - Math.abs(dailyAvg5dM)) / denom;
      const signAligned = oneDayFlowM * dailyAvg5dM >= 0;
      const accelDeltaPct = Number(((signAligned ? rawRatio : -Math.abs(rawRatio) - 0.15) * 100).toFixed(0));

      let flowTrend = 'Steady';
      if (!signAligned || accelDeltaPct <= -12 || (oneDayFlowM < 0 && eq.relVol > 1.25)) {
        flowTrend = 'Decelerating';
      } else if (accelDeltaPct >= 12 || (eq.relVol >= 1.3 && oneDayFlowM > 0)) {
        flowTrend = 'Accelerating';
      }

      return { eq, alpha, bias, oneDayFlowM, oneWeekFlowM, dailyAvg5dM, accelDeltaPct, flowTrend };
    });
  }

  function formatFlowM(val) {
    return (val >= 0 ? '+$' : '-$') + Math.abs(val).toFixed(1) + 'M';
  }

  function renderOptionsTab() {
    const metrics = computeOptionsFlowMetrics();
    const total1d = metrics.reduce((s, r) => s + r.oneDayFlowM, 0);
    const total1w = metrics.reduce((s, r) => s + r.oneWeekFlowM, 0);
    const accelCount = metrics.filter((r) => r.flowTrend === 'Accelerating').length;
    const decelCount = metrics.filter((r) => r.flowTrend === 'Decelerating').length;

    const k1d = document.getElementById('opt-kpi-1d');
    const k1w = document.getElementById('opt-kpi-1w');
    const kAcc = document.getElementById('opt-kpi-accel');
    const kDec = document.getElementById('opt-kpi-decel');
    if (k1d) {
      k1d.textContent = formatFlowM(total1d);
      k1d.className = 'kpi-value mono ' + (total1d >= 0 ? 'positive' : 'negative');
    }
    if (k1w) {
      k1w.textContent = formatFlowM(total1w);
      k1w.className = 'kpi-value mono ' + (total1w >= 0 ? 'positive' : 'negative');
    }
    if (kAcc) kAcc.textContent = accelCount + ' stocks';
    if (kDec) kDec.textContent = decelCount + ' stocks';

    document.querySelectorAll('.opt-subtab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-opt-subtab') === state.optSubTab);
    });
    ['all-flow', 'whale-prints'].forEach((sub) => {
      const panel = document.getElementById('opt-subpanel-' + sub);
      if (panel) panel.classList.toggle('active', state.optSubTab === sub);
    });

    const openDrawerBtn = document.getElementById('open-strike-drawer-btn');
    if (openDrawerBtn) {
      openDrawerBtn.textContent = 'Open ' + (state.chainTicker || 'NVDA') + ' Strike Drawer';
    }

    document.querySelectorAll('.opt-alpha-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-alpha-filter') === state.optFlowFilter);
    });

    const screenerBody = document.getElementById('options-screener-body');
    if (screenerBody) {
      const filtered = metrics
        .filter((row) => {
          if (state.optFlowFilter === 'accel') return row.flowTrend === 'Accelerating';
          if (state.optFlowFilter === 'decel') return row.flowTrend === 'Decelerating';
          if (state.optFlowFilter === 'high') return row.alpha >= 75;
          if (state.optFlowFilter === 'calls') return row.bias === 'Calls';
          if (state.optFlowFilter === 'puts') return row.bias === 'Puts';
          return true;
        })
        .sort((a, b) => Math.abs(b.oneDayFlowM) - Math.abs(a.oneDayFlowM));

      if (filtered.length === 0) {
        screenerBody.innerHTML = '<tr><td colspan="8">No tracked equities match this flow filter.</td></tr>';
      } else {
        screenerBody.innerHTML = filtered
          .map((item) => {
            const eq = item.eq;
            const up = eq.changePct >= 0;
            const f1Cls = item.oneDayFlowM >= 0 ? 'positive' : 'negative';
            const f1wCls = item.oneWeekFlowM >= 0 ? 'positive' : 'negative';
            const trendCls = item.flowTrend === 'Accelerating' ? 'positive' : item.flowTrend === 'Decelerating' ? 'warning' : '';
            const alphaCls = item.alpha >= 75 ? 'positive' : item.alpha <= 45 ? 'negative' : 'warning';
            const pcCls = eq.putCall <= 0.62 ? 'positive' : eq.putCall >= 0.8 ? 'negative' : '';
            const paceTxt = (item.accelDeltaPct >= 0 ? '+' : '') + item.accelDeltaPct + '% vs 5D';
            return '<tr>' +
              '<td class="mono"><strong>' + escapeHtml(eq.ticker) + '</strong> <span style="color:var(--text-muted);font-size:0.72rem">' + escapeHtml(item.bias) + '</span></td>' +
              '<td class="num mono col-md">$' + eq.price.toFixed(2) + ' <span class="' + (up ? 'positive' : 'negative') + '">' + (up ? '+' : '') + eq.changePct.toFixed(2) + '%</span></td>' +
              '<td class="num mono ' + f1Cls + '"><strong>' + formatFlowM(item.oneDayFlowM) + '</strong></td>' +
              '<td class="num mono ' + f1wCls + '">' + formatFlowM(item.oneWeekFlowM) + '</td>' +
              '<td class="' + trendCls + '"><strong>' + escapeHtml(item.flowTrend) + '</strong> <span class="col-sm mono" style="font-size:0.7rem;color:var(--text-muted)">(' + paceTxt + ')</span></td>' +
              '<td class="num mono alpha-score col-sm ' + alphaCls + '">' + item.alpha + '</td>' +
              '<td class="num mono col-lg ' + pcCls + '">' + eq.ivRank + '% · ' + eq.putCall.toFixed(2) + '</td>' +
              '<td class="num"><button type="button" class="btn btn-secondary btn-sm opt-chain-jump" data-chain-ticker="' + escapeHtml(eq.ticker) + '">Strikes</button></td>' +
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
          return '<tr data-sweep-ticker="' + escapeHtml(r.ticker) + '">' +
            '<td class="mono col-sm">' + escapeHtml(r.time) + '</td>' +
            '<td class="mono"><strong>' + escapeHtml(r.ticker) + '</strong></td>' +
            '<td class="mono">' + escapeHtml(r.contract) + '</td>' +
            '<td class="num mono">' + formatNotional(r.premium) + '</td>' +
            '<td class="num mono col-sm">' + escapeHtml(r.volOi) + '</td>' +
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

  function buildOptionChainRows(eq, expiry) {
    const step = getStrikeStep(eq.price);
    const baseStrike = Math.round(eq.price / step) * step;
    const dteMultiplier = expiry === '2027-03-19' ? 1.55 : expiry === '2027-02-19' ? 1.28 : 1.0;
    const offsets = [-4, -3, -2, -1, 0, 1, 2, 3, 4];

    const rows = offsets.map((off) => {
      const strike = Number((baseStrike + off * step).toFixed(2));
      const strikeLabel = Number.isInteger(strike) ? String(strike) : strike.toFixed(2);
      const callIntrinsic = Math.max(0, eq.price - strike);
      const putIntrinsic = Math.max(0, strike - eq.price);
      const timeVal = Math.max(0.75, eq.price * 0.032 - Math.abs(off) * (eq.price * 0.0045)) * dteMultiplier;
      const callMid = callIntrinsic + timeVal;
      const putMid = putIntrinsic + timeVal * (0.94 + eq.putCall * 0.12);

      return {
        strike,
        strikeLabel,
        callLabel: strikeLabel + 'C',
        putLabel: strikeLabel + 'P',
        callBid: Math.max(0.15, callMid * 0.97).toFixed(2),
        callAsk: (callMid * 1.03).toFixed(2),
        callDelta: Math.max(0.09, Math.min(0.91, 0.52 - off * 0.1)).toFixed(2),
        callOi: Math.round((16 - Math.abs(off) * 2) * (eq.putCall < 0.6 ? 2150 : 1650)),
        callItm: callIntrinsic > 0,
        putBid: Math.max(0.15, putMid * 0.97).toFixed(2),
        putAsk: (putMid * 1.03).toFixed(2),
        putDelta: (-Math.max(0.09, Math.min(0.91, 0.48 + off * 0.1))).toFixed(2),
        putOi: Math.round((15 - Math.abs(off) * 2) * (eq.putCall >= 0.65 ? 2100 : 1420)),
        putItm: putIntrinsic > 0,
        iv: (eq.vol * 100 + Math.abs(off) * 2.1).toFixed(1)
      };
    });

    const maxPainOffset = eq.putCall < 0.6 ? 1 : eq.putCall > 0.78 ? -1 : 0;
    const maxPain = Number((baseStrike + maxPainOffset * step).toFixed(2));
    const netGammaLabel = eq.putCall < 0.6 ? 'Positive Call Wall' : eq.putCall > 0.78 ? 'Defensive Put Hedge' : 'Balanced Pin';
    return { rows, maxPain, netGammaLabel };
  }

  function renderChain() {
    const tickerSelect = document.getElementById('chain-ticker');
    if (tickerSelect && tickerSelect.options.length === 0) {
      tickerSelect.innerHTML = EQUITIES.map((e) => '<option value="' + escapeHtml(e.ticker) + '">' + escapeHtml(e.ticker) + ' · ' + escapeHtml(e.company) + '</option>').join('');
    }
    const eq = EQUITIES.find((e) => e.ticker === state.chainTicker) || EQUITIES[1];
    if (tickerSelect) tickerSelect.value = eq.ticker;

    const drawerTitle = document.getElementById('strike-drawer-title');
    if (drawerTitle) drawerTitle.textContent = eq.ticker + ' Strike Ladder (' + state.chainExpiry + ')';

    document.querySelectorAll('.chain-side-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-chain-side') === state.chainSide);
    });

    const chain = buildOptionChainRows(eq, state.chainExpiry);
    const spotBar = document.getElementById('chain-spot-bar');
    if (spotBar) {
      spotBar.innerHTML =
        '<span>Spot: <strong class="mono">$' + eq.price.toFixed(2) + '</strong></span>' +
        '<span>Put/Call: <strong class="mono">' + eq.putCall.toFixed(2) + '</strong></span>' +
        '<span>Max Pain: <strong class="mono">$' + chain.maxPain.toFixed(2) + '</strong></span>' +
        '<span>Gamma: <strong class="mono">' + escapeHtml(chain.netGammaLabel) + '</strong></span>';
    }

    const thead = document.getElementById('chain-head');
    const tbody = document.getElementById('chain-body');
    if (!thead || !tbody) return;

    if (state.chainSide === 'straddle') {
      thead.innerHTML =
        '<tr>' +
          '<th class="num">Call Bid/Ask</th>' +
          '<th class="num col-sm">Call Δ</th>' +
          '<th class="num">Call AI</th>' +
          '<th class="num">Strike</th>' +
          '<th class="num col-sm">IV</th>' +
          '<th class="num">Put Bid/Ask</th>' +
          '<th class="num col-sm">Put Δ</th>' +
          '<th class="num">Put AI</th>' +
        '</tr>';
      tbody.innerHTML = chain.rows
        .map((r) =>
          '<tr class="' + (r.callItm || r.putItm ? 'itm-row' : '') + '">' +
            '<td class="num mono">$' + r.callBid + ' / ' + r.callAsk + '</td>' +
            '<td class="num mono col-sm">' + r.callDelta + '</td>' +
            '<td class="num"><button type="button" class="btn btn-secondary btn-sm ask-strike-btn" data-strike-label="' + escapeHtml(r.callLabel) + '" data-bid="' + r.callBid + '" data-ask="' + r.callAsk + '" data-iv="' + r.iv + '" data-delta="' + r.callDelta + '">Ask Call</button></td>' +
            '<td class="num mono"><strong>$' + escapeHtml(r.strikeLabel) + '</strong></td>' +
            '<td class="num mono col-sm">' + r.iv + '%</td>' +
            '<td class="num mono">$' + r.putBid + ' / ' + r.putAsk + '</td>' +
            '<td class="num mono col-sm">' + r.putDelta + '</td>' +
            '<td class="num"><button type="button" class="btn btn-secondary btn-sm ask-strike-btn" data-strike-label="' + escapeHtml(r.putLabel) + '" data-bid="' + r.putBid + '" data-ask="' + r.putAsk + '" data-iv="' + r.iv + '" data-delta="' + r.putDelta + '">Ask Put</button></td>' +
          '</tr>'
        )
        .join('');
      return;
    }

    const isCalls = state.chainSide === 'calls';
    thead.innerHTML =
      '<tr>' +
        '<th class="num">Strike</th>' +
        '<th class="num">Bid</th>' +
        '<th class="num">Ask</th>' +
        '<th class="num col-sm">IV</th>' +
        '<th class="num">Delta</th>' +
        '<th class="num col-md">OI</th>' +
        '<th class="num">Ask Gemini</th>' +
      '</tr>';

    tbody.innerHTML = chain.rows
      .map((r) => {
        const itm = isCalls ? r.callItm : r.putItm;
        const label = isCalls ? r.callLabel : r.putLabel;
        const bid = isCalls ? r.callBid : r.putBid;
        const ask = isCalls ? r.callAsk : r.putAsk;
        const delta = isCalls ? r.callDelta : r.putDelta;
        const oi = isCalls ? r.callOi : r.putOi;
        return '<tr class="' + (itm ? 'itm-row' : '') + '">' +
          '<td class="num mono"><strong>$' + escapeHtml(label) + '</strong></td>' +
          '<td class="num mono">$' + bid + '</td>' +
          '<td class="num mono">$' + ask + '</td>' +
          '<td class="num mono col-sm">' + r.iv + '%</td>' +
          '<td class="num mono">' + delta + '</td>' +
          '<td class="num mono col-md">' + oi.toLocaleString() + '</td>' +
          '<td class="num"><button type="button" class="btn btn-secondary btn-sm ask-strike-btn" data-strike-label="' + escapeHtml(label) + '" data-bid="' + bid + '" data-ask="' + ask + '" data-iv="' + r.iv + '" data-delta="' + delta + '">Ask Gemini</button></td>' +
        '</tr>';
      })
      .join('');
  }

  function openStrikeDrawer(ticker) {
    if (ticker) state.chainTicker = ticker;
    state.strikeDrawerOpen = true;
    renderChain();
    renderOptionsTab();
    const backdrop = document.getElementById('strike-drawer-backdrop');
    if (backdrop) backdrop.hidden = false;
  }

  function closeStrikeDrawer() {
    state.strikeDrawerOpen = false;
    const backdrop = document.getElementById('strike-drawer-backdrop');
    if (backdrop) backdrop.hidden = true;
  }

  function wireOptionsEvents() {
    document.querySelectorAll('.opt-subtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.optSubTab = btn.getAttribute('data-opt-subtab') || 'all-flow';
        renderOptionsTab();
      });
    });

    const openDrawerBtn = document.getElementById('open-strike-drawer-btn');
    if (openDrawerBtn) {
      openDrawerBtn.addEventListener('click', () => openStrikeDrawer(state.chainTicker || 'NVDA'));
    }

    document.querySelectorAll('.opt-alpha-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.optFlowFilter = btn.getAttribute('data-alpha-filter') || 'all';
        renderOptionsTab();
      });
    });

    const screenerBody = document.getElementById('options-screener-body');
    if (screenerBody) {
      screenerBody.addEventListener('click', (e) => {
        const jumpBtn = e.target.closest('.opt-chain-jump');
        if (!jumpBtn) return;
        openStrikeDrawer(jumpBtn.getAttribute('data-chain-ticker') || 'NVDA');
      });
    }

    const whaleBody = document.getElementById('options-body');
    if (whaleBody) {
      whaleBody.addEventListener('click', (e) => {
        const row = e.target.closest('[data-sweep-ticker]');
        if (!row) return;
        openStrikeDrawer(row.getAttribute('data-sweep-ticker') || 'NVDA');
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

    const drawerBackdrop = document.getElementById('strike-drawer-backdrop');
    if (drawerBackdrop) {
      drawerBackdrop.addEventListener('click', (e) => {
        if (e.target === drawerBackdrop) closeStrikeDrawer();
      });
    }

    const drawerClose = document.getElementById('strike-drawer-close');
    if (drawerClose) {
      drawerClose.addEventListener('click', closeStrikeDrawer);
    }

    const chainTicker = document.getElementById('chain-ticker');
    if (chainTicker) {
      chainTicker.addEventListener('change', (e) => {
        state.chainTicker = e.target.value;
        renderChain();
        renderOptionsTab();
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
        closeStrikeDrawer();
        const input = document.getElementById('gemini-chat-input');
        if (input) {
          const spotEq = EQUITIES.find((eq) => eq.ticker === state.chainTicker);
          const spotStr = spotEq ? ' with spot at $' + spotEq.price.toFixed(2) : '';
          input.value =
            'Should I buy or sell the ' + state.chainTicker + ' ' + state.chainExpiry + ' $' + label +
            spotStr + ' (Bid $' + bid + ' / Ask $' + ask + ', IV ' + iv + '%, Delta ' + delta + ') given my current Max ' + (state.maxStocks || 5) + ' + Cash strategy sleeves?';
          if (typeof EA.switchBacktestSubTab === 'function') EA.switchBacktestSubTab('rebalance-ai');
          if (typeof EA.switchTab === 'function') EA.switchTab('backtest');
          input.focus();
        }
      });
    }
  }

  EA.computeAlphaScore = computeAlphaScore;
  EA.computeOptionsFlowMetrics = computeOptionsFlowMetrics;
  EA.renderOptionsTab = renderOptionsTab;
  EA.renderChain = renderChain;
  EA.openStrikeDrawer = openStrikeDrawer;
  EA.closeStrikeDrawer = closeStrikeDrawer;
  EA.wireOptionsEvents = wireOptionsEvents;
})();
