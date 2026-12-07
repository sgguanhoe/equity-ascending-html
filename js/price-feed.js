/* js/price-feed.js — Dedicated Price & Historical Candle Collection Engine */
(() => {
  'use strict';

  const EA = window.EquityAscending;
  const { EQUITIES, BENCHMARKS, CONFIG, state } = EA;

  const HISTORY_TTL_MS = 6 * 60 * 60 * 1000;
  let refreshTimerId = null;

  function updateSyncStatusUi() {
    const el = document.getElementById('live-sync-status');
    const btn = document.getElementById('manual-refresh-btn');
    const sel = document.getElementById('refresh-interval');
    if (sel) sel.value = String(state.refreshIntervalSec);
    if (btn) {
      btn.disabled = state.isRefreshing;
      btn.textContent = state.isRefreshing ? 'Syncing…' : 'Refresh';
    }
    if (el) {
      el.className = 'sync-state ' + (state.feedStatus === 'live' ? 'live' : state.feedStatus === 'cached' ? 'cached' : '');
      el.textContent = state.syncNotice;
    }
  }

  function buildIntradaySpark(ticker, q) {
    const hist = Array.isArray(state.sparkHistory[ticker]) ? state.sparkHistory[ticker].slice(-14) : [];
    const baseAnchors = [q.pc, q.o, q.l, q.h].filter((n) => typeof n === 'number' && n > 0);
    const combined = baseAnchors.concat(hist);
    if (combined[combined.length - 1] !== q.c) {
      combined.push(q.c);
    }
    return combined.length >= 2 ? combined : [q.pc || q.c, q.c];
  }

  function applyQuoteSnapshot(quotes, profiles, fetchedAt) {
    if (!quotes || typeof quotes !== 'object') return false;
    let applied = 0;

    for (const eq of EQUITIES) {
      const q = quotes[eq.ticker];
      if (!q || typeof q.c !== 'number' || q.c <= 0) continue;
      applied += 1;

      const pc = typeof q.pc === 'number' && q.pc > 0 ? q.pc : q.c;
      const o = typeof q.o === 'number' && q.o > 0 ? q.o : pc;
      const h = typeof q.h === 'number' && q.h > 0 ? q.h : q.c;
      const l = typeof q.l === 'number' && q.l > 0 ? q.l : q.c;

      eq.price = Number(q.c.toFixed(2));
      eq.prevClose = Number(pc.toFixed(2));
      eq.open = Number(o.toFixed(2));
      eq.high = Number(h.toFixed(2));
      eq.low = Number(l.toFixed(2));
      eq.changePct = Number((typeof q.dp === 'number' ? q.dp : ((q.c - pc) / pc) * 100).toFixed(2));
      eq.vwap = Number(((h + l + q.c) / 3).toFixed(2));

      const prof = profiles && profiles[eq.ticker];
      if (prof && typeof prof.marketCapB === 'number' && prof.marketCapB > 0) {
        eq.capB = Math.round(prof.marketCapB);
      } else {
        eq.capB = Math.max(1, Math.round(eq.baseCapB * (q.c / eq.basePrice)));
      }
      if (prof && typeof prof.name === 'string' && prof.name.trim()) {
        eq.company = prof.name.trim();
      }

      const prevTicks = Array.isArray(state.sparkHistory[eq.ticker]) ? state.sparkHistory[eq.ticker] : [];
      if (prevTicks.length === 0 || Math.abs(prevTicks[prevTicks.length - 1] - eq.price) > 0.001) {
        prevTicks.push(eq.price);
        state.sparkHistory[eq.ticker] = prevTicks.slice(-16);
      }
      eq.spark = buildIntradaySpark(eq.ticker, { c: eq.price, pc, o, h, l });
    }

    for (const sym of Object.keys(BENCHMARKS)) {
      const q = quotes[sym];
      if (q && typeof q.c === 'number' && q.c > 0) {
        const pc = typeof q.pc === 'number' && q.pc > 0 ? q.pc : q.c;
        BENCHMARKS[sym].price = Number(q.c.toFixed(2));
        BENCHMARKS[sym].changePct = Number((typeof q.dp === 'number' ? q.dp : ((q.c - pc) / pc) * 100).toFixed(2));
      }
    }

    if (fetchedAt) state.lastSyncedAt = fetchedAt;
    return applied > 0;
  }

  function hydrateCachedQuotes() {
    const raw = EA.readStorage(CONFIG.CACHE_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed.refreshIntervalSec === 'number') {
        state.refreshIntervalSec = [15, 20, 30, 0].includes(parsed.refreshIntervalSec) ? parsed.refreshIntervalSec : 20;
      }
      if (parsed.sparkHistory && typeof parsed.sparkHistory === 'object') {
        state.sparkHistory = parsed.sparkHistory;
      }
      if (parsed.quotes && applyQuoteSnapshot(parsed.quotes, parsed.profiles || {}, parsed.lastSyncedAt || 0)) {
        state.feedStatus = 'cached';
        state.syncNotice = 'Cached quotes (' + EA.formatClock(state.lastSyncedAt) + ') · Fetching live quotes…';
      }
    } catch {
      // Ignore malformed cache
    }
  }

  function hydrateCachedHistory() {
    const raw = EA.readStorage(CONFIG.HISTORY_CACHE_KEY);
    if (!raw) return false;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.dates) && parsed.dates.length >= 20 && parsed.series) {
        state.historyData = parsed;
        return typeof parsed.fetchedAt === 'number' && Date.now() - parsed.fetchedAt < HISTORY_TTL_MS;
      }
    } catch {
      // Ignore malformed history cache
    }
    return false;
  }

  function persistQuoteCache(quotes, profiles, fetchedAt) {
    EA.writeStorage(
      CONFIG.CACHE_KEY,
      JSON.stringify({
        quotes,
        profiles,
        sparkHistory: state.sparkHistory,
        lastSyncedAt: fetchedAt,
        refreshIntervalSec: state.refreshIntervalSec,
      })
    );
  }

  async function fetchMarketHistory() {
    if (hydrateCachedHistory()) {
      if (typeof EA.renderBacktest === 'function') EA.renderBacktest();
      return;
    }
    const allSymbols = EQUITIES.map((e) => e.ticker).concat(Object.keys(BENCHMARKS));
    try {
      const res = await EA.apiRequest('/api/market/history?symbols=' + encodeURIComponent(allSymbols.join(',')));
      const data = res.data;
      if (res.ok && data && Array.isArray(data.dates) && data.dates.length >= 20 && data.series) {
        state.historyData = data;
        EA.writeStorage(CONFIG.HISTORY_CACHE_KEY, JSON.stringify(data));
        if (typeof EA.renderBacktest === 'function') EA.renderBacktest();
      }
    } catch {
      // Fallback deterministic 3Y weekly baseline handles offline mode cleanly
    }
  }

  async function fetchLiveQuotes(isManual) {
    if (state.isRefreshing) return;
    state.isRefreshing = true;
    updateSyncStatusUi();

    const allSymbols = EQUITIES.map((e) => e.ticker).concat(Object.keys(BENCHMARKS));

    try {
      const res = await EA.apiRequest('/api/market/quotes?symbols=' + encodeURIComponent(allSymbols.join(',')));
      const data = res.data;
      if (!res.ok || !data || !data.quotes) {
        const errMsg = (data && data.error) ? data.error : 'Finnhub quote proxy unavailable.';
        throw new Error(errMsg);
      }

      const ok = applyQuoteSnapshot(data.quotes, data.profiles || {}, data.fetchedAt || Date.now());
      if (ok) {
        persistQuoteCache(data.quotes, data.profiles || {}, state.lastSyncedAt);
        const cadenceLabel = state.refreshIntervalSec > 0 ? 'Auto ' + state.refreshIntervalSec + 's' : 'Auto Off';
        const clockStr = EA.formatClock(state.lastSyncedAt);
        state.feedStatus = data.stale ? 'cached' : 'live';
        state.feedSourceLabel = 'Finnhub Live';
        state.syncNotice = data.warning
          ? 'Finnhub Cached (' + clockStr + ') · ' + data.warning
          : 'Finnhub Live · Updated ' + clockStr + ' · ' + cadenceLabel;

        EA.renderAllLiveViews();
      }
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Network error';
      state.feedStatus = 'cached';
      state.syncNotice = state.lastSyncedAt
        ? 'Cached (' + EA.formatClock(state.lastSyncedAt) + ') · ' + rawMsg
        : 'Baseline quotes · ' + rawMsg;
    } finally {
      state.isRefreshing = false;
      updateSyncStatusUi();
      if (isManual) scheduleAutoRefresh();
    }
  }

  function scheduleAutoRefresh() {
    if (refreshTimerId) {
      window.clearInterval(refreshTimerId);
      refreshTimerId = null;
    }
    if (state.refreshIntervalSec > 0) {
      refreshTimerId = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void fetchLiveQuotes(false);
        }
      }, state.refreshIntervalSec * 1000);
    }
  }

  function wirePriceFeedEvents() {
    const intervalSel = document.getElementById('refresh-interval');
    if (intervalSel) {
      intervalSel.addEventListener('change', (e) => {
        const nextSec = Number(e.target.value);
        state.refreshIntervalSec = [15, 20, 30, 0].includes(nextSec) ? nextSec : 20;
        const raw = EA.readStorage(CONFIG.CACHE_KEY);
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            parsed.refreshIntervalSec = state.refreshIntervalSec;
            EA.writeStorage(CONFIG.CACHE_KEY, JSON.stringify(parsed));
          } catch {
            // Ignore
          }
        }
        if (state.feedStatus === 'live' && state.lastSyncedAt) {
          const cadenceLabel = state.refreshIntervalSec > 0 ? 'Auto ' + state.refreshIntervalSec + 's' : 'Auto Off';
          state.syncNotice = state.feedSourceLabel + ' · Updated ' + EA.formatClock(state.lastSyncedAt) + ' · ' + cadenceLabel;
        }
        updateSyncStatusUi();
        scheduleAutoRefresh();
      });
    }

    const manualRefreshBtn = document.getElementById('manual-refresh-btn');
    if (manualRefreshBtn) {
      manualRefreshBtn.addEventListener('click', () => {
        void fetchLiveQuotes(true);
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.refreshIntervalSec > 0) {
        const ageMs = Date.now() - (state.lastSyncedAt || 0);
        if (ageMs >= state.refreshIntervalSec * 1000) {
          void fetchLiveQuotes(false);
        }
      }
    });
  }

  EA.updateSyncStatusUi = updateSyncStatusUi;
  EA.hydrateCachedQuotes = hydrateCachedQuotes;
  EA.hydrateCachedHistory = hydrateCachedHistory;
  EA.fetchMarketHistory = fetchMarketHistory;
  EA.fetchLiveQuotes = fetchLiveQuotes;
  EA.scheduleAutoRefresh = scheduleAutoRefresh;
  EA.wirePriceFeedEvents = wirePriceFeedEvents;
})();
