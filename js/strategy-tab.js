/* js/strategy-tab.js — Portfolio Backtest, Rebalance Digest, 3-Strategy Matrix & Gemini Advisor */
(() => {
  'use strict';

  const EA = window.EquityAscending;
  const { EQUITIES, BENCHMARKS, state, escapeHtml, formatMarkdownReply } = EA;

  function simulatePortfolioMetrics(holdingsList, yrs) {
    const totalW = holdingsList.reduce((s, h) => s + Math.max(0, Number(h.weight) || 0), 0) || 1;
    let weightedAnn = 0;
    let weightedVol = 0;
    let weightedLiveDayPct = 0;
    let topTicker = holdingsList[0] ? holdingsList[0].ticker : 'NVDA';
    let topImpact = -Infinity;

    for (const h of holdingsList) {
      const eq = EQUITIES.find((e) => e.ticker === h.ticker) || EQUITIES[0];
      const w = Math.max(0, Number(h.weight) || 0) / totalW;
      weightedAnn += w * (eq.annRet + (eq.changePct / 100) * 0.45);
      weightedVol += w * eq.vol;
      const dayContrib = w * eq.changePct;
      weightedLiveDayPct += dayContrib;
      if (Math.abs(dayContrib) > topImpact) {
        topImpact = Math.abs(dayContrib);
        topTicker = eq.ticker;
      }
    }

    const totalReturn = (Math.pow(1 + weightedAnn, yrs) - 1) * 100;
    const est1M = (Math.pow(1 + weightedAnn, 1 / 12) - 1) * 100;
    const maxDd = -(weightedVol * Math.sqrt(yrs) * 44);
    const sharpe = (weightedAnn - 0.04) / (weightedVol || 0.2);

    return {
      weightedAnn,
      weightedVol,
      weightedLiveDayPct,
      est1M,
      totalReturn,
      maxDd,
      sharpe,
      topTicker,
    };
  }

  function computeBacktest() {
    const yearsMap = { '3M': 0.25, '6M': 0.5, '1Y': 1.0, '3Y': 3.0 };
    const yrs = yearsMap[state.horizon] || 1.0;

    const portSim = simulatePortfolioMetrics(state.holdings, yrs);
    const benchInfo = BENCHMARKS[state.benchmark] || BENCHMARKS.SPY;
    const benchAnn = benchInfo.annRet + (benchInfo.changePct / 100) * 0.45;
    const benchTotal = (Math.pow(1 + benchAnn, yrs) - 1) * 100;
    const alpha = portSim.totalReturn - benchTotal;

    const steps = 12;
    const portCurve = [];
    const benchCurve = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const wave = Math.sin(i * 1.15) * (portSim.weightedVol * 4.5 * Math.sin(t * Math.PI));
      const pVal = 100 + portSim.totalReturn * t + wave;
      const bVal = 100 + benchTotal * t + Math.sin(i * 0.9) * 2.2;
      portCurve.push(Number(pVal.toFixed(1)));
      benchCurve.push(Number(bVal.toFixed(1)));
    }

    return {
      todayLivePct: (portSim.weightedLiveDayPct >= 0 ? '+' : '') + portSim.weightedLiveDayPct.toFixed(2) + '%',
      todayPositive: portSim.weightedLiveDayPct >= 0,
      totalReturn: (portSim.totalReturn >= 0 ? '+' : '') + portSim.totalReturn.toFixed(1) + '%',
      cagr: (portSim.weightedAnn * 100).toFixed(1) + '%',
      maxDrawdown: portSim.maxDd.toFixed(1) + '%',
      sharpe: portSim.sharpe.toFixed(2),
      alpha: (alpha >= 0 ? '+' : '') + alpha.toFixed(1) + '%',
      portCurve,
      benchCurve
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
      return { ticker: h.ticker, curPct, invVol, eq };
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

  function buildStrategyPresets() {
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

    const topMom = EQUITIES.slice()
      .sort((a, b) => b.changePct - a.changePct)
      .slice(0, 5);
    const momPcts = [30, 25, 20, 15, 10];
    const momentumWeights = topMom.map((e, i) => ({
      ticker: e.ticker,
      weight: momPcts[i] || 10,
    }));

    return [
      { id: 'user', name: 'Your Portfolio', holdings: state.holdings, isUser: true },
      { id: 'cap', name: 'Cap-Weight (15)', holdings: capWeights, isUser: false },
      { id: 'equal', name: 'Equal-Weight (15)', holdings: equalWeights, isUser: false },
      { id: 'momentum', name: 'Momentum (Top 5)', holdings: momentumWeights, isUser: false },
    ];
  }

  function computeStrategyMatrix() {
    const yearsMap = { '3M': 0.25, '6M': 0.5, '1Y': 1.0, '3Y': 3.0 };
    const yrs = yearsMap[state.horizon] || 1.0;

    return buildStrategyPresets().map((preset) => {
      const sim = simulatePortfolioMetrics(preset.holdings, yrs);
      return {
        id: preset.id,
        name: preset.name,
        isUser: preset.isUser,
        holdings: preset.holdings,
        todayPct: sim.weightedLiveDayPct,
        est1M: sim.est1M,
        horizonRet: sim.totalReturn,
        sharpe: sim.sharpe,
        maxDd: sim.maxDd,
        topDriver: sim.topTicker,
      };
    });
  }

  function renderBacktestMetricsAndDigest() {
    const bt = computeBacktest();
    const metricsHost = document.getElementById('bt-metrics');
    if (metricsHost) {
      metricsHost.innerHTML =
        '<div class="bt-stat"><span>Today (Live)</span><strong class="mono ' + (bt.todayPositive ? 'positive' : 'negative') + '">' + bt.todayLivePct + '</strong></div>' +
        '<div class="bt-stat"><span>Total Return (' + escapeHtml(state.horizon) + ')</span><strong class="mono positive">' + bt.totalReturn + '</strong></div>' +
        '<div class="bt-stat"><span>Alpha vs ' + escapeHtml(state.benchmark) + '</span><strong class="mono ' + (bt.alpha.startsWith('+') ? 'positive' : 'negative') + '">' + bt.alpha + '</strong></div>' +
        '<div class="bt-stat"><span>Sharpe / Max DD</span><strong class="mono">' + bt.sharpe + ' · ' + bt.maxDrawdown + '</strong></div>';
    }

    const chartHost = document.getElementById('bt-chart-host');
    if (chartHost) {
      const all = bt.portCurve.concat(bt.benchCurve);
      const min = Math.min(...all);
      const max = Math.max(...all);
      const span = max - min || 1;
      const w = 440;
      const h = 175;
      const pad = 22;
      const toPts = (arr) =>
        arr
          .map((v, i) => {
            const x = (pad + (i / (arr.length - 1)) * (w - pad * 2)).toFixed(1);
            const y = (h - pad - ((v - min) / span) * (h - pad * 2)).toFixed(1);
            return x + ',' + y;
          })
          .join(' ');

      const benchSpot = BENCHMARKS[state.benchmark] ? ' ($' + BENCHMARKS[state.benchmark].price.toFixed(2) + ')' : '';
      chartHost.innerHTML =
        '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Backtest curve vs benchmark">' +
          '<line x1="' + pad + '" y1="' + (h - pad) + '" x2="' + (w - pad) + '" y2="' + (h - pad) + '" stroke="var(--border)" />' +
          '<polyline fill="none" stroke="#64748b" stroke-width="1.8" stroke-dasharray="4 3" points="' + toPts(bt.benchCurve) + '" />' +
          '<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="' + toPts(bt.portCurve) + '" />' +
          '<text x="' + pad + '" y="14" fill="var(--accent)" font-size="10" font-weight="600" font-family="DM Sans, sans-serif">Portfolio (' + bt.totalReturn + ')</text>' +
          '<text x="' + (w - pad) + '" y="14" text-anchor="end" fill="#64748b" font-size="10" font-family="DM Sans, sans-serif">' + escapeHtml(state.benchmark) + benchSpot + ' Benchmark</text>' +
        '</svg>';
    }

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

    const horHead = document.getElementById('matrix-horizon-head');
    if (horHead) horHead.textContent = state.horizon + ' Est';

    const matrixBody = document.getElementById('bt-matrix-body');
    if (matrixBody) {
      const rows = computeStrategyMatrix();
      matrixBody.innerHTML = rows
        .map((r) => {
          const dayUp = r.todayPct >= 0;
          const mUp = r.est1M >= 0;
          const hUp = r.horizonRet >= 0;
          const actionCell = r.isUser
            ? '<span class="matrix-active-tag">Active</span>'
            : '<button type="button" class="btn btn-secondary btn-sm load-strategy-btn" data-strategy-id="' + escapeHtml(r.id) + '">Load</button>';
          return '<tr>' +
            '<td><strong>' + escapeHtml(r.name) + '</strong></td>' +
            '<td class="num mono ' + (dayUp ? 'positive' : 'negative') + '">' + (dayUp ? '+' : '') + r.todayPct.toFixed(2) + '%</td>' +
            '<td class="num mono ' + (mUp ? 'positive' : 'negative') + '">' + (mUp ? '+' : '') + r.est1M.toFixed(1) + '%</td>' +
            '<td class="num mono ' + (hUp ? 'positive' : 'negative') + '">' + (hUp ? '+' : '') + r.horizonRet.toFixed(1) + '%</td>' +
            '<td class="num mono">' + r.sharpe.toFixed(2) + ' · ' + r.maxDd.toFixed(1) + '%</td>' +
            '<td class="mono">' + escapeHtml(r.topDriver) + '</td>' +
            '<td class="num">' + actionCell + '</td>' +
          '</tr>';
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

    state.chatMessages.push({ role: 'user', text: trimmed });
    state.chatLoading = true;
    renderChatLog();

    const bt = computeBacktest();
    const greed = typeof EA.getLiveGreedData === 'function' ? EA.getLiveGreedData() : {};
    const rebalanceDigest = computeRebalanceDigest();
    const strategyMatrix = computeStrategyMatrix().map((r) => ({
      name: r.name,
      todayPct: Number(r.todayPct.toFixed(2)),
      horizonRet: Number(r.horizonRet.toFixed(1)),
      sharpe: Number(r.sharpe.toFixed(2)),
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
            quoteFeedStatus: state.feedStatus,
            lastSyncedAt: state.lastSyncedAt ? new Date(state.lastSyncedAt).toISOString() : null,
            portfolio: state.holdings,
            horizon: state.horizon,
            benchmark: state.benchmark,
            benchmarks: BENCHMARKS,
            liveSpots,
            backtestMetrics: {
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
    const btHorizon = document.getElementById('bt-horizon');
    if (btHorizon) {
      btHorizon.addEventListener('change', (e) => {
        state.horizon = e.target.value;
        renderBacktest();
      });
    }

    const btBench = document.getElementById('bt-benchmark');
    if (btBench) {
      btBench.addEventListener('change', (e) => {
        state.benchmark = e.target.value;
        renderBacktest();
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
        state.holdings = state.holdings.map((h) => ({
          ticker: h.ticker,
          weight: Math.round(((Number(h.weight) || 0) / sum) * 100),
        }));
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
        const preset = buildStrategyPresets().find((p) => p.id === id);
        if (!preset) return;
        state.holdings = preset.holdings.map((h) => ({ ticker: h.ticker, weight: Math.round(h.weight) }));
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
  EA.wireStrategyEvents = wireStrategyEvents;
})();
