/* js/strategy-tab.js — 3-Sub-Tab Historical Backtest ($100K Baseline, Max 5/7 + Cash), Strategy Matrix & Gemini Advisor */
(() => {
  'use strict';

  const EA = window.EquityAscending;
  const { EQUITIES, BENCHMARKS, state, escapeHtml, formatMarkdownReply } = EA;

  const STARTING_USD = 100000;
  const DEFAULT_CASH_RESERVE_PCT = 10;
  const CASH_ANNUAL_YIELD = 0.04;
  const CASH_WEEKLY_RET = Math.pow(1 + CASH_ANNUAL_YIELD, 1 / 52) - 1;
  const STRATEGY_COLORS = {
    cap: '#0ea5e9',
    equal: '#16a34a',
    momentum: '#d97706',
    cloned: '#7c3aed',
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

  function enforceHoldingsCap(holdingsList, maxStocks) {
    const cap = maxStocks === 7 ? 7 : 5;
    const merged = {};
    const order = [];

    for (let i = 0; i < holdingsList.length; i += 1) {
      const h = holdingsList[i];
      const sym = String(h && h.ticker ? h.ticker : '').trim().toUpperCase();
      if (!sym || sym === 'CASH') continue;
      const w = Math.max(0, Number(h.weight) || 0);
      if (!Object.prototype.hasOwnProperty.call(merged, sym)) {
        order.push(sym);
        merged[sym] = 0;
      }
      merged[sym] += w;
    }

    const deduped = order.map((ticker) => ({
      ticker,
      weight: Number(merged[ticker].toFixed(1)),
    }));

    let kept = deduped;
    let trimmedTickers = [];
    if (deduped.length > cap) {
      const ranked = deduped
        .map((item, idx) => ({ item, idx }))
        .sort((a, b) => b.item.weight - a.item.weight || a.idx - b.idx);
      const keepSet = new Set(ranked.slice(0, cap).map((x) => x.item.ticker));
      kept = deduped.filter((item) => keepSet.has(item.ticker));
      trimmedTickers = deduped.filter((item) => !keepSet.has(item.ticker)).map((item) => item.ticker);
    }

    const rawEquitySum = kept.reduce((s, h) => s + Math.max(0, h.weight), 0);
    if (rawEquitySum > 100) {
      const scale = 100 / rawEquitySum;
      let remaining = 100;
      const scaled = kept.map((h, i) => {
        if (i === kept.length - 1) {
          return { ticker: h.ticker, weight: Math.max(0, Number(remaining.toFixed(1))) };
        }
        const w = Number((h.weight * scale).toFixed(1));
        remaining -= w;
        return { ticker: h.ticker, weight: w };
      });
      return { holdings: scaled, equitySumPct: 100, cashPct: 0, trimmedTickers };
    }

    const equitySumPct = Number(rawEquitySum.toFixed(1));
    const cashPct = Number(Math.max(0, 100 - equitySumPct).toFixed(1));
    return { holdings: kept, equitySumPct, cashPct, trimmedTickers };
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

  function finalizeCurveStats(sliceDates, values, weeklyTickerPnl, totalTickerPnl, tickerWeightsPct, cashWeightPct, cashGainUsd, history, startIdx) {
    const count = sliceDates.length;
    const endingUsd = values[count - 1] || STARTING_USD;
    const gainUsd = endingUsd - STARTING_USD;
    const totalReturnPct = ((endingUsd / STARTING_USD) - 1) * 100;

    let runningPeak = values[0] || STARTING_USD;
    let runningPeakIdx = 0;
    let maxDdPct = 0;
    let ddPeakIdx = 0;
    let ddTroughIdx = 0;
    const weeklyReturns = [];

    for (let i = 0; i < count; i += 1) {
      const v = values[i];
      if (v > runningPeak) {
        runningPeak = v;
        runningPeakIdx = i;
      }
      const dd = runningPeak > 0 ? ((v - runningPeak) / runningPeak) * 100 : 0;
      if (dd < maxDdPct) {
        maxDdPct = dd;
        ddPeakIdx = runningPeakIdx;
        ddTroughIdx = i;
      }
      if (i > 0 && values[i - 1] > 0) {
        weeklyReturns.push((v - values[i - 1]) / values[i - 1]);
      }
    }

    const maxDdPeakDate = sliceDates[ddPeakIdx] || sliceDates[0] || '';
    const maxDdTroughDate = sliceDates[ddTroughIdx] || sliceDates[count - 1] || '';

    const equityTickers = Object.keys(totalTickerPnl).filter((t) => t !== 'CASH');
    let maxDdReason = 'Minimal pullback across window; steady upward compounding';
    if (maxDdPct < -0.1 && ddTroughIdx > ddPeakIdx) {
      const ddContributors = equityTickers
        .map((sym) => {
          const pnlArr = weeklyTickerPnl[sym] || [];
          let ddUsd = 0;
          for (let k = ddPeakIdx; k < ddTroughIdx; k += 1) {
            ddUsd += pnlArr[k] || 0;
          }
          const series = history.series[sym];
          const pPeak = series && series[startIdx + ddPeakIdx] > 0 ? series[startIdx + ddPeakIdx] : 0;
          const pTrough = series && series[startIdx + ddTroughIdx] > 0 ? series[startIdx + ddTroughIdx] : 0;
          const dropPct = pPeak > 0 && pTrough > 0 ? ((pTrough / pPeak) - 1) * 100 : 0;
          return { ticker: sym, ddUsd, dropPct };
        })
        .filter((d) => d.ddUsd < -1)
        .sort((a, b) => a.ddUsd - b.ddUsd);

      if (ddContributors.length > 0) {
        const topTwo = ddContributors
          .slice(0, 2)
          .map((d) => d.ticker + ' (' + d.dropPct.toFixed(1) + '%, ' + formatSignedUsd(d.ddUsd) + ')')
          .join(' & ');
        maxDdReason =
          cashWeightPct >= 5
            ? topTwo + ' led selloff; ' + cashWeightPct.toFixed(0) + '% Cash cushioned'
            : topTwo + ' led peak-to-trough selloff';
      } else if (cashWeightPct >= 99) {
        maxDdReason = '100% T-bill Cash reserve held steady (~4.0% APY)';
      }
    }

    const endIdx = startIdx + count - 1;
    const driverRows = equityTickers.map((sym) => {
      const series = history.series[sym];
      const pStart = series && series[startIdx] > 0 ? series[startIdx] : 0;
      const pEnd = series && series[endIdx] > 0 ? series[endIdx] : 0;
      const retPct = pStart > 0 && pEnd > 0 ? ((pEnd / pStart) - 1) * 100 : 0;
      return {
        ticker: sym,
        pnlUsd: Number((totalTickerPnl[sym] || 0).toFixed(0)),
        returnPct: Number(retPct.toFixed(1)),
        weightPct: Number((tickerWeightsPct[sym] || 0).toFixed(1)),
      };
    });

    const positiveDrivers = driverRows.filter((d) => d.pnlUsd > 0).sort((a, b) => b.pnlUsd - a.pnlUsd).slice(0, 3);
    const negativeDrivers = driverRows.filter((d) => d.pnlUsd < 0).sort((a, b) => a.pnlUsd - b.pnlUsd).slice(0, 3);
    const topDriver =
      (positiveDrivers[0] && positiveDrivers[0].ticker) ||
      (driverRows.slice().sort((a, b) => b.pnlUsd - a.pnlUsd)[0] && driverRows.slice().sort((a, b) => b.pnlUsd - a.pnlUsd)[0].ticker) ||
      (cashWeightPct > 0 ? 'CASH' : 'SPY');

    const years = Math.max(1 / 52, (count - 1) / 52);
    const cagrPct = (Math.pow(Math.max(0.01, endingUsd / STARTING_USD), 1 / years) - 1) * 100;

    let sharpe = 0;
    if (weeklyReturns.length >= 2) {
      const mean = weeklyReturns.reduce((s, r) => s + r, 0) / weeklyReturns.length;
      const variance = weeklyReturns.reduce((s, r) => s + Math.pow(r - mean, 2), 0) / (weeklyReturns.length - 1);
      const annVol = Math.sqrt(Math.max(0, variance)) * Math.sqrt(52);
      const annMean = mean * 52;
      sharpe = annVol > 0.005 ? (annMean - CASH_ANNUAL_YIELD) / annVol : 0;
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
      maxDdPeakDate,
      maxDdTroughDate,
      maxDdReason,
      topDriver,
      positiveDrivers,
      negativeDrivers,
      cashGainUsd: Number(cashGainUsd.toFixed(0)),
      cashWeightPct: Number(cashWeightPct.toFixed(1)),
    };
  }

  function simulateHistoricalRange(holdingsList, history, startIdx, endIdx, maxStocks, bypassCap) {
    const capped = bypassCap
      ? {
          holdings: holdingsList.filter((h) => Math.max(0, Number(h.weight) || 0) > 0),
          cashPct: Math.max(0, 100 - holdingsList.reduce((s, h) => s + Math.max(0, Number(h.weight) || 0), 0)),
        }
      : enforceHoldingsCap(holdingsList, maxStocks || 5);

    const activeEquities = capped.holdings.filter((h) => Math.max(0, Number(h.weight) || 0) > 0);
    const cashPct = capped.cashPct;
    const sliceDates = history.dates.slice(startIdx, endIdx + 1);
    const count = sliceDates.length;
    const values = new Array(count).fill(STARTING_USD);

    const weeklyTickerPnl = {};
    const totalTickerPnl = {};
    const tickerWeightsPct = {};
    const prevSleeveVal = {};

    for (let j = 0; j < activeEquities.length; j += 1) {
      const h = activeEquities[j];
      weeklyTickerPnl[h.ticker] = new Array(Math.max(0, count - 1)).fill(0);
      totalTickerPnl[h.ticker] = 0;
      tickerWeightsPct[h.ticker] = h.weight;
      prevSleeveVal[h.ticker] = STARTING_USD * (h.weight / 100);
    }

    let cashGainUsd = 0;
    let prevCashVal = STARTING_USD * (cashPct / 100);

    for (let i = 0; i < count; i += 1) {
      const absIdx = startIdx + i;
      let totalVal = 0;

      for (let j = 0; j < activeEquities.length; j += 1) {
        const h = activeEquities[j];
        const initSleeve = STARTING_USD * (h.weight / 100);
        const arr = history.series[h.ticker];
        const curSleeve =
          arr && arr.length > absIdx && arr[startIdx] > 0
            ? initSleeve * (arr[absIdx] / arr[startIdx])
            : initSleeve;
        totalVal += curSleeve;
        if (i > 0) {
          const delta = curSleeve - prevSleeveVal[h.ticker];
          weeklyTickerPnl[h.ticker][i - 1] = delta;
          totalTickerPnl[h.ticker] += delta;
          prevSleeveVal[h.ticker] = curSleeve;
        }
      }

      const curCash = STARTING_USD * (cashPct / 100) * Math.pow(1 + CASH_WEEKLY_RET, i);
      totalVal += curCash;
      if (i > 0) {
        cashGainUsd += curCash - prevCashVal;
        prevCashVal = curCash;
      }

      values[i] = Number(totalVal.toFixed(2));
    }

    return finalizeCurveStats(sliceDates, values, weeklyTickerPnl, totalTickerPnl, tickerWeightsPct, cashPct, cashGainUsd, history, startIdx);
  }

  function getMomentumWeightsTier(maxStocks) {
    return maxStocks === 7 ? [22, 18, 15, 12, 10, 7, 6] : [27, 22, 18, 13, 10];
  }

  function rankMomentumHoldingsAt(history, absIdx, maxStocks) {
    const cap = maxStocks === 7 ? 7 : 5;
    const lookback = Math.min(26, absIdx);
    const scored = EQUITIES.map((eq) => {
      if (lookback >= 4) {
        const arr = history.series[eq.ticker];
        const pNow = arr ? arr[absIdx] : 0;
        const pPrev = arr ? arr[absIdx - lookback] : 0;
        const mom = pNow > 0 && pPrev > 0 ? (pNow / pPrev) - 1 : eq.capB / 1e5;
        return { ticker: eq.ticker, score: mom };
      }
      return { ticker: eq.ticker, score: eq.capB };
    })
      .sort((a, b) => b.score - a.score)
      .slice(0, cap);

    const tiers = getMomentumWeightsTier(cap);
    return scored.map((item, idx) => ({
      ticker: item.ticker,
      weight: tiers[idx] || 6,
    }));
  }

  function simulateWalkForwardMomentum(history, startIdx, endIdx, maxStocks) {
    const cap = maxStocks === 7 ? 7 : 5;
    const sliceDates = history.dates.slice(startIdx, endIdx + 1);
    const count = sliceDates.length;
    const values = new Array(count).fill(STARTING_USD);
    const cashPct = DEFAULT_CASH_RESERVE_PCT;

    const weeklyTickerPnl = {};
    const totalTickerPnl = {};
    const ensureTickerSlots = (ticker) => {
      if (!weeklyTickerPnl[ticker]) {
        weeklyTickerPnl[ticker] = new Array(Math.max(0, count - 1)).fill(0);
      }
      if (totalTickerPnl[ticker] === undefined) {
        totalTickerPnl[ticker] = 0;
      }
    };

    let portVal = STARTING_USD;
    let activeHoldings = rankMomentumHoldingsAt(history, startIdx, cap);
    for (let j = 0; j < activeHoldings.length; j += 1) ensureTickerSlots(activeHoldings[j].ticker);

    let cashGainUsd = 0;

    for (let i = 0; i < count - 1; i += 1) {
      const absIdx = startIdx + i;
      if (i > 0 && i % 13 === 0) {
        activeHoldings = rankMomentumHoldingsAt(history, absIdx, cap);
        for (let j = 0; j < activeHoldings.length; j += 1) ensureTickerSlots(activeHoldings[j].ticker);
      }

      let weekEquityDeltaSum = 0;
      for (let j = 0; j < activeHoldings.length; j += 1) {
        const h = activeHoldings[j];
        const sleeveVal = portVal * (h.weight / 100);
        const arr = history.series[h.ticker];
        const pCur = arr ? arr[absIdx] : 0;
        const pNext = arr ? arr[absIdx + 1] : 0;
        const weekRet = pCur > 0 && pNext > 0 ? (pNext / pCur) - 1 : 0;
        const deltaUsd = sleeveVal * weekRet;
        weeklyTickerPnl[h.ticker][i] += deltaUsd;
        totalTickerPnl[h.ticker] += deltaUsd;
        weekEquityDeltaSum += deltaUsd;
      }

      const cashDelta = portVal * (cashPct / 100) * CASH_WEEKLY_RET;
      cashGainUsd += cashDelta;
      portVal = Math.max(1, portVal + weekEquityDeltaSum + cashDelta);
      values[i + 1] = Number(portVal.toFixed(2));
    }

    const latestHoldings = rankMomentumHoldingsAt(history, endIdx, cap);
    const tickerWeightsPct = {};
    for (let j = 0; j < latestHoldings.length; j += 1) {
      const h = latestHoldings[j];
      ensureTickerSlots(h.ticker);
      tickerWeightsPct[h.ticker] = h.weight;
    }

    const stats = finalizeCurveStats(sliceDates, values, weeklyTickerPnl, totalTickerPnl, tickerWeightsPct, cashPct, cashGainUsd, history, startIdx);
    return { stats, currentHoldings: latestHoldings };
  }

  function computeLiveDayPct(holdingsList, maxStocks) {
    const capped = enforceHoldingsCap(holdingsList, maxStocks || 5);
    const rawSum = capped.holdings.reduce((s, h) => s + Math.max(0, Number(h.weight) || 0), 0);
    const denom = rawSum > 100 ? rawSum : 100;
    let day = 0;
    for (let i = 0; i < capped.holdings.length; i += 1) {
      const h = capped.holdings[i];
      const eq = EQUITIES.find((e) => e.ticker === h.ticker);
      if (eq) day += (Math.max(0, Number(h.weight) || 0) / denom) * eq.changePct;
    }
    return day;
  }

  function buildConcentratedCapWeights(maxStocks) {
    const cap = maxStocks === 7 ? 7 : 5;
    const equityBudget = 100 - DEFAULT_CASH_RESERVE_PCT;
    const topByCap = EQUITIES.slice().sort((a, b) => b.capB - a.capB).slice(0, cap);
    const totalCap = topByCap.reduce((s, e) => s + e.capB, 0) || 1;
    let rem = equityBudget;
    return topByCap.map((e, idx) => {
      if (idx === topByCap.length - 1) {
        return { ticker: e.ticker, weight: Math.max(1, Number(rem.toFixed(1))) };
      }
      const w = Math.max(1, Number(((e.capB / totalCap) * equityBudget).toFixed(1)));
      rem -= w;
      return { ticker: e.ticker, weight: w };
    });
  }

  function buildConcentratedEqualWeights(maxStocks) {
    const cap = maxStocks === 7 ? 7 : 5;
    const equityBudget = 100 - DEFAULT_CASH_RESERVE_PCT;
    const topByCap = EQUITIES.slice().sort((a, b) => b.capB - a.capB).slice(0, cap);
    const each = Number((equityBudget / Math.max(1, topByCap.length)).toFixed(1));
    let rem = equityBudget;
    return topByCap.map((e, idx) => {
      if (idx === topByCap.length - 1) {
        return { ticker: e.ticker, weight: Math.max(1, Number(rem.toFixed(1))) };
      }
      rem -= each;
      return { ticker: e.ticker, weight: each };
    });
  }

  function getActiveSleeve(history, maxStocks) {
    const cap = maxStocks === 7 ? 7 : 5;
    if (state.pnlFocus === 'cloned' && state.clonedFundId && EA.BIG_MONEY_FUNDS && EA.BIG_MONEY_FUNDS[state.clonedFundId]) {
      const fund = EA.BIG_MONEY_FUNDS[state.clonedFundId];
      const capped = enforceHoldingsCap(fund.holdings || [], cap);
      return {
        id: 'cloned',
        name: fund.name + ' (13F Preview · Max ' + cap + ' + Cash)',
        shortName: '13F: ' + fund.name.split(' ')[0],
        holdings: capped.holdings,
        cashPct: capped.cashPct,
        isWalkForwardMom: false,
        isCloned: true,
        fund,
      };
    }

    if (state.pnlFocus === 'equal') {
      return {
        id: 'equal',
        name: 'Equal-Weight (Top ' + cap + ' + Cash)',
        shortName: 'Equal-Weight',
        holdings: buildConcentratedEqualWeights(cap),
        cashPct: DEFAULT_CASH_RESERVE_PCT,
        isWalkForwardMom: false,
        isCloned: false,
      };
    }

    if (state.pnlFocus === 'momentum') {
      const endIdx = Math.max(0, (history && history.dates ? history.dates.length : 1) - 1);
      return {
        id: 'momentum',
        name: '6M Momentum (Top ' + cap + ' + Cash)',
        shortName: '6M Momentum',
        holdings: rankMomentumHoldingsAt(history, endIdx, cap),
        cashPct: DEFAULT_CASH_RESERVE_PCT,
        isWalkForwardMom: true,
        isCloned: false,
      };
    }

    return {
      id: 'cap',
      name: 'Cap-Weight (Top ' + cap + ' + Cash)',
      shortName: 'Cap-Weight',
      holdings: buildConcentratedCapWeights(cap),
      cashPct: DEFAULT_CASH_RESERVE_PCT,
      isWalkForwardMom: false,
      isCloned: false,
    };
  }

  let lastMatrixView = null;
  let lastPnlView = null;

  function computeBacktest() {
    const maxStocks = state.maxStocks === 7 ? 7 : 5;
    const history = resolveEffectiveHistory();
    const endIdx = history.dates.length - 1;
    const startIdx = findHorizonStartIndex(history.dates, state.horizon);
    const sleeve = getActiveSleeve(history, maxStocks);

    let portStats;
    let activeHoldings = sleeve.holdings;
    if (sleeve.isWalkForwardMom) {
      const mom = simulateWalkForwardMomentum(history, startIdx, endIdx, maxStocks);
      portStats = mom.stats;
      activeHoldings = mom.currentHoldings;
    } else {
      portStats = simulateHistoricalRange(sleeve.holdings, history, startIdx, endIdx, maxStocks, false);
    }

    const benchStats = simulateHistoricalRange([{ ticker: state.benchmark, weight: 100 }], history, startIdx, endIdx, 7, true);
    const todayRaw = computeLiveDayPct(activeHoldings, maxStocks);
    const alphaRaw = portStats.totalReturnPct - benchStats.totalReturnPct;

    return {
      sleeve,
      activeHoldings,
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
      maxDdPeakDate: portStats.maxDdPeakDate,
      maxDdTroughDate: portStats.maxDdTroughDate,
      maxDdReason: portStats.maxDdReason,
      sharpe: portStats.sharpe.toFixed(2),
      alpha: (alphaRaw >= 0 ? '+' : '') + alphaRaw.toFixed(1) + '%',
      alphaPositive: alphaRaw >= 0,
      cashPct: portStats.cashWeightPct,
      cashGainUsd: portStats.cashGainUsd,
      positiveDrivers: portStats.positiveDrivers,
      negativeDrivers: portStats.negativeDrivers,
      dates: portStats.dates,
      portCurve: portStats.values,
      benchCurve: benchStats.values,
    };
  }

  function computeRebalanceDigest(holdingsList, maxStocks) {
    const cap = maxStocks === 7 ? 7 : 5;
    const capped = enforceHoldingsCap(holdingsList || [], cap);
    const active = capped.holdings;
    const equityBudget = Math.max(0, 100 - capped.cashPct);
    const totalW = active.reduce((s, h) => s + Math.max(0, Number(h.weight) || 0), 0) || 1;
    const n = active.length || 1;
    const maxSingleCap = Math.min(35, Math.max(20, Math.round(equityBudget / Math.max(2, n) + 8)));

    const rawTargets = active.map((h) => {
      const eq = EQUITIES.find((e) => e.ticker === h.ticker) || EQUITIES[0];
      const curPct = (Math.max(0, Number(h.weight) || 0) / totalW) * equityBudget;
      const invVol = 1 / Math.max(0.18, eq.vol);
      return { ticker: h.ticker, curPct, invVol };
    });

    const sumInvVol = rawTargets.reduce((s, r) => s + r.invVol, 0) || 1;
    let allocated = 0;
    const items = rawTargets.map((r, idx) => {
      let target = Math.min(maxSingleCap, Math.max(5, Math.round((r.invVol / sumInvVol) * equityBudget)));
      if (idx === rawTargets.length - 1) {
        target = Math.max(0, Math.round(equityBudget - allocated));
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
    const semisWeight = active.reduce((s, h) => {
      const eq = EQUITIES.find((e) => e.ticker === h.ticker);
      return eq && eq.group === 'semis' ? s + (Math.max(0, Number(h.weight) || 0) / totalW) * equityBudget : s;
    }, 0);

    return {
      items,
      turnoverPct: Math.round(sumDrift),
      semisWeightPct: Math.round(semisWeight),
      mag7WeightPct: Math.round(Math.max(0, equityBudget - semisWeight)),
      cashPct: Math.round(capped.cashPct),
    };
  }

  function computeStrategyMatrix() {
    const maxStocks = state.maxStocks === 7 ? 7 : 5;
    const history = resolveEffectiveHistory();
    const endIdx = history.dates.length - 1;
    const ytdIdx = findHorizonStartIndex(history.dates, 'YTD');
    const oneYrIdx = findHorizonStartIndex(history.dates, '1Y');
    const threeYrIdx = 0;

    const capWeights = buildConcentratedCapWeights(maxStocks);
    const equalWeights = buildConcentratedEqualWeights(maxStocks);

    const staticPresets = [
      { id: 'cap', name: 'Cap-Weight (Top ' + maxStocks + ' + Cash)', shortName: 'Cap-Weight', holdings: capWeights, cashPct: DEFAULT_CASH_RESERVE_PCT },
      { id: 'equal', name: 'Equal-Weight (Top ' + maxStocks + ' + Cash)', shortName: 'Equal-Weight', holdings: equalWeights, cashPct: DEFAULT_CASH_RESERVE_PCT },
    ];

    const rows = staticPresets.map((preset) => {
      const ytdStats = simulateHistoricalRange(preset.holdings, history, ytdIdx, endIdx, maxStocks, false);
      const oneYrStats = simulateHistoricalRange(preset.holdings, history, oneYrIdx, endIdx, maxStocks, false);
      const threeYrStats = simulateHistoricalRange(preset.holdings, history, threeYrIdx, endIdx, maxStocks, false);
      return {
        id: preset.id,
        name: preset.name,
        shortName: preset.shortName,
        holdings: preset.holdings,
        stockCount: preset.holdings.length,
        cashPct: preset.cashPct,
        todayPct: computeLiveDayPct(preset.holdings, maxStocks),
        ytdPct: ytdStats.totalReturnPct,
        ytdGainUsd: ytdStats.gainUsd,
        threeYrPct: threeYrStats.totalReturnPct,
        threeYrGainUsd: threeYrStats.gainUsd,
        sharpe: threeYrStats.sharpe,
        maxDd: threeYrStats.maxDdPct,
        maxDdPeakDate: threeYrStats.maxDdPeakDate,
        maxDdTroughDate: threeYrStats.maxDdTroughDate,
        maxDdReason: threeYrStats.maxDdReason,
        topDriver: threeYrStats.topDriver,
        positiveDrivers: threeYrStats.positiveDrivers,
        negativeDrivers: threeYrStats.negativeDrivers,
        cashGainUsd: threeYrStats.cashGainUsd,
        ytdCurve: ytdStats.values,
        oneYrCurve: oneYrStats.values,
        threeYrCurve: threeYrStats.values,
      };
    });

    const momYtd = simulateWalkForwardMomentum(history, ytdIdx, endIdx, maxStocks);
    const mom1Yr = simulateWalkForwardMomentum(history, oneYrIdx, endIdx, maxStocks);
    const mom3Yr = simulateWalkForwardMomentum(history, threeYrIdx, endIdx, maxStocks);

    rows.push({
      id: 'momentum',
      name: '6M Momentum (Top ' + maxStocks + ' + Cash)',
      shortName: '6M Momentum',
      holdings: mom3Yr.currentHoldings,
      stockCount: mom3Yr.currentHoldings.length,
      cashPct: DEFAULT_CASH_RESERVE_PCT,
      todayPct: computeLiveDayPct(mom3Yr.currentHoldings, maxStocks),
      ytdPct: momYtd.stats.totalReturnPct,
      ytdGainUsd: momYtd.stats.gainUsd,
      threeYrPct: mom3Yr.stats.totalReturnPct,
      threeYrGainUsd: mom3Yr.stats.gainUsd,
      sharpe: mom3Yr.stats.sharpe,
      maxDd: mom3Yr.stats.maxDdPct,
      maxDdPeakDate: mom3Yr.stats.maxDdPeakDate,
      maxDdTroughDate: mom3Yr.stats.maxDdTroughDate,
      maxDdReason: mom3Yr.stats.maxDdReason,
      topDriver: mom3Yr.stats.topDriver,
      positiveDrivers: mom3Yr.stats.positiveDrivers,
      negativeDrivers: mom3Yr.stats.negativeDrivers,
      cashGainUsd: mom3Yr.stats.cashGainUsd,
      ytdCurve: momYtd.stats.values,
      oneYrCurve: mom1Yr.stats.values,
      threeYrCurve: mom3Yr.stats.values,
    });

    return {
      maxStocks,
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

  function updateMatrixReadoutAndCrosshair(hoverIdx) {
    if (!lastMatrixView) return;
    const { dates, curves, padL, plotW } = lastMatrixView;
    const count = dates.length;
    const activeIdx =
      hoverIdx !== null && hoverIdx !== undefined && count > 0
        ? Math.max(0, Math.min(count - 1, hoverIdx))
        : Math.max(0, count - 1);

    const overlayReadout = document.getElementById('bt-matrix-readout');
    if (overlayReadout) {
      const itemsHtml = curves
        .map((c) => {
          const val = c.values[activeIdx] !== undefined ? c.values[activeIdx] : STARTING_USD;
          const pct = ((val / STARTING_USD) - 1) * 100;
          const cls = pct >= 0 ? 'positive' : 'negative';
          return '<span class="bt-readout-item">' +
            '<span class="bt-strat-dot" style="background:' + c.color + '"></span>' +
            '<span>' + escapeHtml(c.shortName) + ':</span>' +
            '<strong>' + formatUsd(val) + '</strong>' +
            '<span class="' + cls + '">(' + (pct >= 0 ? '+' : '') + pct.toFixed(1) + '%)</span>' +
          '</span>';
        })
        .join('');
      overlayReadout.innerHTML = '<span>Week: <strong>' + escapeHtml(dates[activeIdx] || '—') + '</strong></span><div class="bt-readout-items">' + itemsHtml + '</div>';
    }

    const line = document.getElementById('bt-matrix-crosshair');
    if (line) {
      if (hoverIdx !== null && hoverIdx !== undefined && count > 1) {
        const x = (padL + (activeIdx / Math.max(1, count - 1)) * plotW).toFixed(1);
        line.setAttribute('x1', x);
        line.setAttribute('x2', x);
        line.style.display = '';
      } else {
        line.style.display = 'none';
      }
    }
  }

  function updatePnlReadoutAndCrosshair(hoverIdx) {
    if (!lastPnlView) return;
    const { dates, portCurve, benchCurve, benchLabel, padL, plotW } = lastPnlView;
    const count = dates.length;
    const activeIdx =
      hoverIdx !== null && hoverIdx !== undefined && count > 0
        ? Math.max(0, Math.min(count - 1, hoverIdx))
        : Math.max(0, count - 1);

    const pnlReadout = document.getElementById('bt-pnl-readout');
    if (pnlReadout) {
      const portVal = portCurve[activeIdx] !== undefined ? portCurve[activeIdx] : STARTING_USD;
      const benchVal = benchCurve[activeIdx] !== undefined ? benchCurve[activeIdx] : STARTING_USD;
      pnlReadout.innerHTML =
        '<span>Date: <strong>' + escapeHtml(dates[activeIdx] || '—') + '</strong></span>' +
        '<div class="bt-readout-items">' +
          '<span>Strategy: <strong>' + formatUsd(portVal) + '</strong></span>' +
          '<span>' + escapeHtml(benchLabel) + ': <strong>' + formatUsd(benchVal) + '</strong></span>' +
        '</div>';
    }

    const line = document.getElementById('bt-pnl-crosshair');
    if (line) {
      if (hoverIdx !== null && hoverIdx !== undefined && count > 1) {
        const x = (padL + (activeIdx / Math.max(1, count - 1)) * plotW).toFixed(1);
        line.setAttribute('x1', x);
        line.setAttribute('x2', x);
        line.style.display = '';
      } else {
        line.style.display = 'none';
      }
    }
  }

  function renderBacktestMetricsAndDigest() {
    const maxStocks = state.maxStocks === 7 ? 7 : 5;
    const bt = computeBacktest();
    const matrixBundle = computeStrategyMatrix();
    const sleeve = bt.sleeve;

    document.querySelectorAll('.bt-cap-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.getAttribute('data-bt-cap')) === maxStocks);
    });

    const matrixTitle = document.getElementById('bt-matrix-title');
    if (matrixTitle) matrixTitle.textContent = '3-Strategy Comparison ($100,000 Baseline · Max ' + maxStocks + ' Stocks + 10% Cash)';
    const matrixSub = document.getElementById('bt-matrix-sub');
    if (matrixSub) matrixSub.textContent = 'Compares Cap-Weight, Equal-Weight, and Walk-Forward Quarterly 6M Momentum (click any row to inspect PnL)';

    const histBadge = document.getElementById('bt-history-status');
    if (histBadge) {
      histBadge.textContent =
        matrixBundle.source === 'yahoo-weekly'
          ? 'Yahoo 3Y Weekly Closes · Live Stitch'
          : matrixBundle.source === 'partial-fallback'
            ? 'Weekly Historical + Baseline · Live Stitch'
            : 'Calibrated 3Y Weekly Baseline';
    }

    // Sub-Tab 1: 3-Strategy Comparison Table (no Your Portfolio, no Load column)
    const matrixBody = document.getElementById('bt-matrix-body');
    if (matrixBody) {
      matrixBody.innerHTML = matrixBundle.rows
        .map((r) => {
          const dayUp = r.todayPct >= 0;
          const ytdUp = r.ytdPct >= 0;
          const y3Up = r.threeYrPct >= 0;
          const dotColor = STRATEGY_COLORS[r.id] || '#0ea5e9';
          return '<tr data-strategy-id="' + escapeHtml(r.id) + '" style="cursor:pointer">' +
            '<td><span class="bt-strat-name"><span class="bt-strat-dot" style="background:' + dotColor + '"></span><strong>' + escapeHtml(r.shortName) + '</strong></span><div class="bt-strat-sub mono">' + r.stockCount + ' stocks + ' + r.cashPct.toFixed(0) + '% Cash</div></td>' +
            '<td class="num mono ' + (dayUp ? 'positive' : 'negative') + '">' + (dayUp ? '+' : '') + r.todayPct.toFixed(2) + '%</td>' +
            '<td class="num mono ' + (ytdUp ? 'positive' : 'negative') + '"><strong>' + (ytdUp ? '+' : '') + r.ytdPct.toFixed(1) + '%</strong><div class="bt-subvalue">' + formatSignedUsd(r.ytdGainUsd) + '</div></td>' +
            '<td class="num mono ' + (y3Up ? 'positive' : 'negative') + '"><strong>' + (y3Up ? '+' : '') + r.threeYrPct.toFixed(1) + '%</strong><div class="bt-subvalue">' + formatSignedUsd(r.threeYrGainUsd) + '</div></td>' +
            '<td class="num mono col-sm">' + r.sharpe.toFixed(2) + '</td>' +
            '<td class="bt-dd-cell"><div class="bt-dd-top"><strong class="mono negative">' + r.maxDd.toFixed(1) + '%</strong><span class="bt-dd-dates mono">' + escapeHtml(r.maxDdPeakDate) + ' -> ' + escapeHtml(r.maxDdTroughDate) + '</span></div><div class="bt-dd-reason">' + escapeHtml(r.maxDdReason) + '</div></td>' +
          '</tr>';
        })
        .join('');
    }

    // Sub-Tab 1: 3-Strategy Driver & Drawdown Cards
    const driverGrid = document.getElementById('bt-driver-grid');
    if (driverGrid) {
      driverGrid.innerHTML = matrixBundle.rows
        .map((r) => {
          const color = STRATEGY_COLORS[r.id] || '#0ea5e9';
          const gainCls = r.threeYrGainUsd >= 0 ? 'positive' : 'negative';
          const posHtml =
            r.positiveDrivers.length > 0
              ? r.positiveDrivers
                  .map((d) => '<div class="bt-driver-row mono"><span>' + escapeHtml(d.ticker) + '</span><span class="positive">' + formatSignedUsd(d.pnlUsd) + '</span></div>')
                  .join('')
              : '<div class="bt-driver-note">Cash yield only (' + formatSignedUsd(r.cashGainUsd) + ')</div>';
          const negHtml =
            r.negativeDrivers.length > 0
              ? r.negativeDrivers
                  .map((d) => '<div class="bt-driver-row mono"><span>' + escapeHtml(d.ticker) + '</span><span class="negative">' + formatSignedUsd(d.pnlUsd) + '</span></div>')
                  .join('')
              : '<div class="bt-driver-note">All holdings finished net positive over 3Y.</div>';
          return '<article class="bt-driver-card" style="border-top-color:' + color + '">' +
            '<div class="bt-driver-head"><strong>' + escapeHtml(r.name) + '</strong><strong class="mono ' + gainCls + '">' + formatSignedUsd(r.threeYrGainUsd) + '</strong></div>' +
            '<div class="bt-driver-meta mono">' + r.stockCount + ' stocks · ' + r.cashPct.toFixed(0) + '% Cash (' + formatSignedUsd(r.cashGainUsd) + ')</div>' +
            '<div class="bt-driver-block"><span class="bt-driver-label positive">Positive Drivers</span>' + posHtml + '</div>' +
            '<div class="bt-driver-block"><span class="bt-driver-label negative">Negative Drivers &amp; Pullback</span>' + negHtml + '<div class="bt-driver-note">Max DD ' + r.maxDd.toFixed(1) + '%: ' + escapeHtml(r.maxDdReason) + '</div></div>' +
          '</article>';
        })
        .join('');
    }

    // Sub-Tab 1: 3-Curve Overlay Chart with Crosshair Scrubbing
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

    const curves = matrixBundle.rows.map((r) => ({
      id: r.id,
      shortName: r.shortName,
      color: STRATEGY_COLORS[r.id] || '#0ea5e9',
      values: state.matrixRange === 'YTD' ? r.ytdCurve : state.matrixRange === '1Y' ? r.oneYrCurve : r.threeYrCurve,
    }));

    const matrixChartHost = document.getElementById('bt-matrix-chart-host');
    if (matrixChartHost) {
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
        .map((c) => '<polyline fill="none" stroke="' + c.color + '" stroke-width="2.1" points="' + toPts(c.values) + '" />')
        .join('');

      lastMatrixView = { dates: activeDates, curves, w, padL, plotW };

      matrixChartHost.innerHTML =
        '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Multi-strategy $100,000 growth comparison" style="cursor:crosshair;touch-action:pan-y">' +
          '<line x1="' + padL + '" y1="' + padT + '" x2="' + (w - padR) + '" y2="' + padT + '" stroke="var(--border)" stroke-dasharray="3 3" />' +
          '<line x1="' + padL + '" y1="' + midY.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + midY.toFixed(1) + '" stroke="var(--border)" stroke-dasharray="3 3" />' +
          '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (w - padR) + '" y2="' + (padT + plotH) + '" stroke="var(--border)" />' +
          '<line x1="' + padL + '" y1="' + baseY.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + baseY.toFixed(1) + '" stroke="#94a3b8" stroke-dasharray="5 4" />' +
          '<text x="' + (padL - 6) + '" y="' + (padT + 4) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + formatCompactK(max) + '</text>' +
          '<text x="' + (padL - 6) + '" y="' + (midY + 4).toFixed(1) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + formatCompactK(midVal) + '</text>' +
          '<text x="' + (padL - 6) + '" y="' + (padT + plotH + 4) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + formatCompactK(min) + '</text>' +
          polylines +
          '<line id="bt-matrix-crosshair" x1="' + padL + '" y1="' + padT + '" x2="' + padL + '" y2="' + (padT + plotH) + '" stroke="#64748b" stroke-width="1" stroke-dasharray="3 3" style="display:none" />' +
          '<text x="' + padL + '" y="' + (h - 7) + '" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(activeDates[0] || '') + '</text>' +
          '<text x="' + (padL + plotW / 2) + '" y="' + (h - 7) + '" text-anchor="middle" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(activeDates[Math.floor(activeDates.length / 2)] || '') + '</text>' +
          '<text x="' + (w - padR) + '" y="' + (h - 7) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(activeDates[activeDates.length - 1] || '') + '</text>' +
        '</svg>';

      updateMatrixReadoutAndCrosshair(state.matrixHoverIdx);
    }

    // Sub-Tab 2: Strategy PnL KPIs + Attribution + Interactive SVG
    const pnlTitle = document.getElementById('bt-pnl-title');
    if (pnlTitle) pnlTitle.textContent = sleeve.name + ' · ' + state.horizon + ' PnL';
    const pnlSub = document.getElementById('bt-pnl-sub');
    if (pnlSub) pnlSub.textContent = 'Weekly trajectory vs ' + state.benchmark + ' from $100,000 (' + bt.activeHoldings.length + ' stocks + ' + bt.cashPct.toFixed(0) + '% Cash)';

    const metricsHost = document.getElementById('bt-metrics');
    if (metricsHost) {
      metricsHost.innerHTML =
        '<div class="bt-stat"><span>Value · $100K PnL</span><strong class="mono">' + formatUsd(bt.endingUsd) + '</strong><span class="mono ' + (bt.gainUsd >= 0 ? 'positive' : 'negative') + '">' + formatSignedUsd(bt.gainUsd) + '</span></div>' +
        '<div class="bt-stat"><span>' + escapeHtml(state.horizon) + ' Return · Alpha</span><strong class="mono ' + (bt.totalReturnPositive ? 'positive' : 'negative') + '">' + bt.totalReturn + '</strong><span class="mono ' + (bt.alphaPositive ? 'positive' : 'negative') + '">' + bt.alpha + ' vs ' + escapeHtml(state.benchmark) + '</span></div>' +
        '<div class="bt-stat"><span>CAGR · Today (Live)</span><strong class="mono">' + bt.cagr + '</strong><span class="mono ' + (bt.todayPositive ? 'positive' : 'negative') + '">Today ' + bt.todayLivePct + '</span></div>' +
        '<div class="bt-stat"><span>Sharpe · Max DD</span><strong class="mono">' + bt.sharpe + ' · <span class="negative">' + bt.maxDrawdown + '</span></strong><span class="mono">' + escapeHtml(bt.maxDdPeakDate) + ' -> ' + escapeHtml(bt.maxDdTroughDate) + '</span></div>';
    }

    const attrHost = document.getElementById('bt-pnl-attribution');
    if (attrHost) {
      const winnersTxt = bt.positiveDrivers.length > 0
        ? bt.positiveDrivers.map((d) => escapeHtml(d.ticker) + ' ' + formatSignedUsd(d.pnlUsd)).join(' · ')
        : 'Cash reserve only';
      const dragsTxt = bt.negativeDrivers.length > 0
        ? bt.negativeDrivers.map((d) => escapeHtml(d.ticker) + ' ' + formatSignedUsd(d.pnlUsd)).join(' · ')
        : 'None in selected window';
      const cashHtml = bt.cashPct > 0 ? '<span class="mono"><strong>Cash (' + bt.cashPct.toFixed(0) + '%):</strong> ' + formatSignedUsd(bt.cashGainUsd) + '</span>' : '';
      attrHost.innerHTML =
        '<div><strong>Max Drawdown Reason (' + escapeHtml(bt.maxDrawdown) + '):</strong> ' + escapeHtml(bt.maxDdReason) + '</div>' +
        '<div class="bt-attribution-drivers">' +
          '<span class="mono positive"><strong>Winners:</strong> ' + winnersTxt + '</span>' +
          '<span class="mono negative"><strong>Drags:</strong> ' + dragsTxt + '</span>' +
          cashHtml +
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
      const lineColor = STRATEGY_COLORS[sleeve.id] || 'var(--accent)';

      lastPnlView = {
        dates: bt.dates,
        portCurve: bt.portCurve,
        benchCurve: bt.benchCurve,
        benchLabel: state.benchmark,
        w,
        padL,
        plotW,
      };

      chartHost.innerHTML =
        '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Backtest historical PnL curve vs benchmark" style="cursor:crosshair;touch-action:pan-y">' +
          '<line x1="' + padL + '" y1="' + padT + '" x2="' + (w - padR) + '" y2="' + padT + '" stroke="var(--border)" stroke-dasharray="3 3" />' +
          '<line x1="' + padL + '" y1="' + midY.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + midY.toFixed(1) + '" stroke="var(--border)" stroke-dasharray="3 3" />' +
          '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (w - padR) + '" y2="' + (padT + plotH) + '" stroke="var(--border)" />' +
          '<line x1="' + padL + '" y1="' + baseY.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + baseY.toFixed(1) + '" stroke="#94a3b8" stroke-dasharray="5 4" />' +
          '<text x="' + (padL - 6) + '" y="' + (padT + 4) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + formatCompactK(max) + '</text>' +
          '<text x="' + (padL - 6) + '" y="' + (midY + 4).toFixed(1) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + formatCompactK(midVal) + '</text>' +
          '<text x="' + (padL - 6) + '" y="' + (padT + plotH + 4) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + formatCompactK(min) + '</text>' +
          '<polyline fill="none" stroke="#64748b" stroke-width="1.8" stroke-dasharray="4 3" points="' + toPts(bt.benchCurve) + '" />' +
          '<polyline fill="none" stroke="' + lineColor + '" stroke-width="2.5" points="' + toPts(bt.portCurve) + '" />' +
          '<line id="bt-pnl-crosshair" x1="' + padL + '" y1="' + padT + '" x2="' + padL + '" y2="' + (padT + plotH) + '" stroke="' + lineColor + '" stroke-width="1" stroke-dasharray="3 3" style="display:none" />' +
          '<text x="' + padL + '" y="' + (h - 7) + '" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(bt.dates[0] || '') + '</text>' +
          '<text x="' + (padL + plotW / 2) + '" y="' + (h - 7) + '" text-anchor="middle" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(bt.dates[Math.floor(bt.dates.length / 2)] || '') + '</text>' +
          '<text x="' + (w - padR) + '" y="' + (h - 7) + '" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">' + escapeHtml(bt.dates[bt.dates.length - 1] || '') + '</text>' +
        '</svg>';

      updatePnlReadoutAndCrosshair(state.pnlHoverIdx);
    }

    // Sub-Tab 3: Rebalance Digest
    const digest = computeRebalanceDigest(bt.activeHoldings, maxStocks);
    const rebSub = document.getElementById('bt-rebalance-sub');
    if (rebSub) rebSub.textContent = sleeve.name + ' · Preserving ' + digest.cashPct + '% T-bill Cash band';
    const rebSummary = document.getElementById('bt-rebalance-summary');
    if (rebSummary) {
      rebSummary.innerHTML =
        '<div><strong>Split:</strong> <span class="mono">Semis ' + digest.semisWeightPct + '% · Mag7 ' + digest.mag7WeightPct + '% · Cash ' + digest.cashPct + '%</span></div>' +
        '<div class="mono">Turnover: <strong>' + digest.turnoverPct + '%</strong></div>';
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
    const maxStocks = state.maxStocks === 7 ? 7 : 5;
    const history = resolveEffectiveHistory();
    const sleeve = getActiveSleeve(history, maxStocks);
    if (state.pnlFocus === 'cloned' && !sleeve.isCloned) {
      state.pnlFocus = 'cap';
    }

    const sleevesTitle = document.getElementById('bt-sleeves-title');
    if (sleevesTitle) {
      sleevesTitle.textContent = 'Strategy Sleeves (' + sleeve.holdings.length + '/' + maxStocks + ' + ' + sleeve.cashPct.toFixed(0) + '% Cash)';
    }

    const sleeveTabsEl = document.getElementById('bt-sleeve-tabs');
    if (sleeveTabsEl) {
      const baseBtns = [
        { id: 'cap', label: 'Cap-Weight' },
        { id: 'equal', label: 'Equal-Weight' },
        { id: 'momentum', label: '6M Momentum' },
      ]
        .map((opt) => {
          const active = state.pnlFocus === opt.id ? ' active' : '';
          return '<button type="button" class="chip-btn bt-sleeve-btn' + active + '" data-pnl-focus="' + opt.id + '">' + opt.label + '</button>';
        })
        .join('');

      let clonedBtnHtml = '';
      if (state.clonedFundId && EA.BIG_MONEY_FUNDS && EA.BIG_MONEY_FUNDS[state.clonedFundId]) {
        const fund = EA.BIG_MONEY_FUNDS[state.clonedFundId];
        const active = state.pnlFocus === 'cloned' ? ' active' : '';
        clonedBtnHtml =
          '<div style="display:inline-flex;align-items:center;gap:0.25rem">' +
            '<button type="button" class="chip-btn bt-sleeve-btn' + active + '" data-pnl-focus="cloned">13F: ' + escapeHtml(fund.name.split(' ')[0]) + '</button>' +
            '<button type="button" id="bt-dismiss-cloned-btn" class="btn btn-secondary btn-sm" title="Clear 13F fund preview">×</button>' +
          '</div>';
      }

      sleeveTabsEl.innerHTML = baseBtns + clonedBtnHtml;
    }

    const holdingsHost = document.getElementById('bt-holdings-list');
    if (holdingsHost) {
      const equityRows = sleeve.holdings
        .map((h) => {
          const eq = EQUITIES.find((e) => e.ticker === h.ticker);
          const up = eq ? eq.changePct >= 0 : true;
          const spotHtml = eq
            ? ' <span class="mono" style="font-size:0.72rem;color:var(--text-muted)">$' + eq.price.toFixed(2) + ' <span class="' + (up ? 'positive' : 'negative') + '">(' + (up ? '+' : '') + eq.changePct.toFixed(2) + '%)</span></span>'
            : '';
          const dollarAlloc = formatUsd((STARTING_USD * h.weight) / 100);
          return '<div class="sleeve-row">' +
            '<div><strong class="mono">' + escapeHtml(h.ticker) + '</strong>' + spotHtml + '</div>' +
            '<div style="display:flex;align-items:center;gap:0.45rem">' +
              '<span class="mono"><strong>' + h.weight.toFixed(1) + '%</strong> (' + dollarAlloc + ')</span>' +
              '<button type="button" class="btn btn-secondary btn-sm bt-strikes-btn" data-chain-ticker="' + escapeHtml(h.ticker) + '">Strikes</button>' +
            '</div>' +
          '</div>';
        })
        .join('');
      const cashRow =
        '<div class="sleeve-cash-row">' +
          '<div><strong class="mono">CASH</strong> <span style="color:var(--text-muted)">T-Bill Reserve (~4.0% APY)</span></div>' +
          '<strong class="mono">' + sleeve.cashPct.toFixed(1) + '% (' + formatUsd((STARTING_USD * sleeve.cashPct) / 100) + ')</strong>' +
        '</div>';
      holdingsHost.innerHTML = equityRows + cashRow;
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
    log.innerHTML = html + (state.chatLoading ? '<div class="chat-msg model">Analyzing live spots, strategy drivers &amp; drawdown context…</div>' : '');
    log.scrollTop = log.scrollHeight;
  }

  async function sendGeminiQuestion(questionText) {
    const trimmed = questionText.trim();
    if (!trimmed || state.chatLoading) return;

    switchBacktestSubTab('rebalance-ai');
    state.chatMessages.push({ role: 'user', text: trimmed });
    state.chatLoading = true;
    renderChatLog();

    const maxStocks = state.maxStocks === 7 ? 7 : 5;
    const bt = computeBacktest();
    const greed = typeof EA.getLiveGreedData === 'function' ? EA.getLiveGreedData() : {};
    const rebalanceDigest = computeRebalanceDigest(bt.activeHoldings, maxStocks);
    const matrixBundle = computeStrategyMatrix();
    const strategyMatrix = matrixBundle.rows.map((r) => ({
      name: r.name,
      stockCount: r.stockCount,
      cashPct: r.cashPct,
      todayPct: Number(r.todayPct.toFixed(2)),
      ytdPct: Number(r.ytdPct.toFixed(1)),
      ytdGainUsd: Math.round(r.ytdGainUsd),
      threeYrPct: Number(r.threeYrPct.toFixed(1)),
      threeYrGainUsd: Math.round(r.threeYrGainUsd),
      sharpe: Number(r.sharpe.toFixed(2)),
      maxDdPct: Number(r.maxDd.toFixed(1)),
      maxDdWindow: r.maxDdPeakDate + ' -> ' + r.maxDdTroughDate,
      maxDdReason: r.maxDdReason,
      positiveDrivers: r.positiveDrivers.map((d) => d.ticker + ' (' + formatSignedUsd(d.pnlUsd) + ')'),
      negativeDrivers: r.negativeDrivers.map((d) => d.ticker + ' (' + formatSignedUsd(d.pnlUsd) + ')'),
      topDriver: r.topDriver,
    }));

    const pcrSentimentTop = typeof EA.computePcrAndSentiment === 'function'
      ? EA.computePcrAndSentiment().slice(0, 6).map((s) => ({
          ticker: s.ticker,
          pcr: s.pcr,
          compositeScore: s.compositeScore,
          verdict: s.verdict,
        }))
      : [];

    const recentNews = Array.isArray(state.newsArticles)
      ? state.newsArticles.slice(0, 5).map((n) => ({
          ticker: n.ticker,
          sentiment: n.sentiment,
          headline: n.headline,
        }))
      : [];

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
        low: eq.low,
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
            maxStocksCap: maxStocks,
            cashPct: bt.cashPct,
            activeStrategy: bt.sleeve.name,
            quoteFeedStatus: state.feedStatus,
            historySource: bt.historySource,
            lastSyncedAt: state.lastSyncedAt ? new Date(state.lastSyncedAt).toISOString() : null,
            portfolio: bt.activeHoldings,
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
              maxDdPeakDate: bt.maxDdPeakDate,
              maxDdTroughDate: bt.maxDdTroughDate,
              maxDdReason: bt.maxDdReason,
              sharpe: bt.sharpe,
              alpha: bt.alpha,
              positiveDrivers: bt.positiveDrivers,
              negativeDrivers: bt.negativeDrivers,
            },
            rebalanceDigest,
            strategyComparisonMatrix: strategyMatrix,
            moneyVestGreedIndex: greed,
            pcrSentimentTop,
            recentNews,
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

  function scrubIdxFromPointer(hostEl, clientX, viewMeta) {
    const svg = hostEl.querySelector('svg');
    if (!svg || !viewMeta || !viewMeta.dates || viewMeta.dates.length === 0) return null;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / Math.max(1, rect.width)) * viewMeta.w;
    const clamped = Math.max(0, Math.min(1, (relX - viewMeta.padL) / Math.max(1, viewMeta.plotW)));
    return Math.round(clamped * Math.max(0, viewMeta.dates.length - 1));
  }

  function wireStrategyEvents() {
    document.querySelectorAll('.bt-subtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const subId = btn.getAttribute('data-bt-subtab') || 'matrix';
        switchBacktestSubTab(subId);
      });
    });

    document.querySelectorAll('.bt-cap-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextCap = Number(btn.getAttribute('data-bt-cap')) === 7 ? 7 : 5;
        state.maxStocks = nextCap;
        state.matrixHoverIdx = null;
        state.pnlHoverIdx = null;
        renderBacktest();
      });
    });

    document.querySelectorAll('.bt-matrix-range-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.bt-matrix-range-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.matrixRange = btn.getAttribute('data-matrix-range') || '3Y';
        state.matrixHoverIdx = null;
        renderBacktestMetricsAndDigest();
      });
    });

    document.querySelectorAll('.bt-horizon-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.bt-horizon-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.horizon = btn.getAttribute('data-horizon') || 'YTD';
        state.pnlHoverIdx = null;
        renderBacktestMetricsAndDigest();
      });
    });

    const btBench = document.getElementById('bt-benchmark');
    if (btBench) {
      btBench.addEventListener('change', (e) => {
        state.benchmark = e.target.value;
        state.pnlHoverIdx = null;
        renderBacktestMetricsAndDigest();
      });
    }

    const sleeveTabsEl = document.getElementById('bt-sleeve-tabs');
    if (sleeveTabsEl) {
      sleeveTabsEl.addEventListener('click', (e) => {
        if (e.target.closest('#bt-dismiss-cloned-btn')) {
          state.clonedFundId = null;
          if (state.pnlFocus === 'cloned') state.pnlFocus = 'cap';
          state.pnlHoverIdx = null;
          renderBacktest();
          return;
        }
        const focusBtn = e.target.closest('[data-pnl-focus]');
        if (!focusBtn) return;
        state.pnlFocus = focusBtn.getAttribute('data-pnl-focus') || 'cap';
        state.pnlHoverIdx = null;
        renderBacktest();
      });
    }

    const holdingsHost = document.getElementById('bt-holdings-list');
    if (holdingsHost) {
      holdingsHost.addEventListener('click', (e) => {
        const strikeBtn = e.target.closest('.bt-strikes-btn');
        if (!strikeBtn) return;
        const sym = strikeBtn.getAttribute('data-chain-ticker') || 'NVDA';
        if (typeof EA.openStrikeDrawer === 'function') EA.openStrikeDrawer(sym);
      });
    }

    const matrixBody = document.getElementById('bt-matrix-body');
    if (matrixBody) {
      matrixBody.addEventListener('click', (e) => {
        const row = e.target.closest('[data-strategy-id]');
        if (!row) return;
        const id = row.getAttribute('data-strategy-id');
        if (!id) return;
        state.pnlFocus = id;
        state.pnlHoverIdx = null;
        switchBacktestSubTab('pnl');
        renderBacktest();
      });
    }

    const matrixChartHost = document.getElementById('bt-matrix-chart-host');
    if (matrixChartHost) {
      matrixChartHost.addEventListener('mousemove', (e) => {
        const idx = scrubIdxFromPointer(matrixChartHost, e.clientX, lastMatrixView);
        if (idx !== null) {
          state.matrixHoverIdx = idx;
          updateMatrixReadoutAndCrosshair(idx);
        }
      });
      matrixChartHost.addEventListener('touchmove', (e) => {
        if (!e.touches || !e.touches[0]) return;
        const idx = scrubIdxFromPointer(matrixChartHost, e.touches[0].clientX, lastMatrixView);
        if (idx !== null) {
          state.matrixHoverIdx = idx;
          updateMatrixReadoutAndCrosshair(idx);
        }
      }, { passive: true });
      matrixChartHost.addEventListener('mouseleave', () => {
        state.matrixHoverIdx = null;
        updateMatrixReadoutAndCrosshair(null);
      });
    }

    const pnlChartHost = document.getElementById('bt-chart-host');
    if (pnlChartHost) {
      pnlChartHost.addEventListener('mousemove', (e) => {
        const idx = scrubIdxFromPointer(pnlChartHost, e.clientX, lastPnlView);
        if (idx !== null) {
          state.pnlHoverIdx = idx;
          updatePnlReadoutAndCrosshair(idx);
        }
      });
      pnlChartHost.addEventListener('touchmove', (e) => {
        if (!e.touches || !e.touches[0]) return;
        const idx = scrubIdxFromPointer(pnlChartHost, e.touches[0].clientX, lastPnlView);
        if (idx !== null) {
          state.pnlHoverIdx = idx;
          updatePnlReadoutAndCrosshair(idx);
        }
      }, { passive: true });
      pnlChartHost.addEventListener('mouseleave', () => {
        state.pnlHoverIdx = null;
        updatePnlReadoutAndCrosshair(null);
      });
    }

    const askRebalBtn = document.getElementById('bt-ask-rebalance-btn');
    if (askRebalBtn) {
      askRebalBtn.addEventListener('click', () => {
        const maxStocks = state.maxStocks === 7 ? 7 : 5;
        const sleeve = getActiveSleeve(resolveEffectiveHistory(), maxStocks);
        void sendGeminiQuestion(
          'Review ' + sleeve.name + ' Rebalance Digest risk-parity bands, Max Drawdown causes, and highlight which stocks to trim or add.'
        );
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

  EA.enforceHoldingsCap = enforceHoldingsCap;
  EA.computeBacktest = computeBacktest;
  EA.computeStrategyMatrix = computeStrategyMatrix;
  EA.computeRebalanceDigest = computeRebalanceDigest;
  EA.renderBacktest = renderBacktest;
  EA.switchBacktestSubTab = switchBacktestSubTab;
  EA.wireStrategyEvents = wireStrategyEvents;
})();
