/* js/price-feed.js — Dedicated Price & Quote Collection Engine */
(() => {
  'use strict';

  const EA = window.EquityAscending;
  const { EQUITIES, BENCHMARKS, CONFIG, state } = EA;

  // Standalone GitHub Pages Configuration:
  // Leave apiKey blank in committed files! On github.io, users can set their key via:
  // 1) The standalone "Finnhub Key" button in the sync bar (stored only in browser localStorage)
  // 2) Opening https://your-site.github.io/#finnhub_key=YOUR_KEY (captured & scrubbed from URL)
  const FINNHUB_DIRECT_CONFIG = {
    apiKey: '',
    quoteEndpoint: 'https://finnhub.io/api/v1/quote',
    batchSize: 6,
  };

  let refreshTimerId = null;

  function captureHashFinnhubToken() {
    try {
      const hash = window.location.hash || '';
      const match = hash.match(/finnhub_(?:key|token)=([^&]+)/i);
      if (match && match[1]) {
        const decoded = decodeURIComponent(match[1]).trim();
        if (decoded) {
          EA.writeStorage(CONFIG.FINNHUB_TOKEN_KEY, decoded);
        }
        if (window.history && typeof window.history.replaceState === 'function') {
          window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
        }
      }
    } catch {
      // Ignore hash parsing errors
    }
  }

  function getFinnhubToken() {
    const inline = (FINNHUB_DIRECT_CONFIG.apiKey || '').trim();
    if (inline) return inline;
    const saved = EA.readStorage(CONFIG.FINNHUB_TOKEN_KEY);
    return saved ? saved.trim() : '';
  }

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
    renderStandaloneKeyControl();
  }

  function renderStandaloneKeyControl() {
    const slot = document.getElementById('standalone-key-slot');
    if (!slot) return;

    if (!EA.isStandaloneStaticHost()) {
      slot.innerHTML = '';
      return;
    }

    if (slot.dataset.wired === 'true') {
      const toggleBtn = slot.querySelector('#standalone-key-toggle');
      if (toggleBtn) {
        toggleBtn.textContent = getFinnhubToken() ? 'Finnhub Key ✓' : 'Set Finnhub Key';
      }
      return;
    }

    slot.dataset.wired = 'true';
    const hasToken = Boolean(getFinnhubToken());
    slot.innerHTML =
      '<button id="standalone-key-toggle" class="btn btn-secondary btn-sm" type="button">' +
        (hasToken ? 'Finnhub Key ✓' : 'Set Finnhub Key') +
      '</button>' +
      '<div id="standalone-key-popover" class="standalone-key-popover" role="dialog" aria-label="Finnhub Browser Key">' +
        '<p class="standalone-key-help">Stored only in this browser to pull Finnhub quotes directly on GitHub Pages. Falls back automatically to AI Studio backup if unavailable.</p>' +
        '<div class="standalone-key-row">' +
          '<input id="standalone-key-input" class="input mono" type="password" autocomplete="off" placeholder="Paste Finnhub token..." />' +
          '<button id="standalone-key-save" class="btn btn-primary btn-sm" type="button">Save</button>' +
          '<button id="standalone-key-clear" class="btn btn-secondary btn-sm" type="button">Clear</button>' +
        '</div>' +
      '</div>';

    const toggle = document.getElementById('standalone-key-toggle');
    const popover = document.getElementById('standalone-key-popover');
    const input = document.getElementById('standalone-key-input');
    const saveBtn = document.getElementById('standalone-key-save');
    const clearBtn = document.getElementById('standalone-key-clear');

    if (toggle && popover) {
      toggle.addEventListener('click', () => {
        const nextOpen = !popover.classList.contains('open');
        popover.classList.toggle('open', nextOpen);
        if (nextOpen && input) {
          input.value = getFinnhubToken();
          input.focus();
        }
      });
    }

    if (saveBtn && input && popover) {
      saveBtn.addEventListener('click', () => {
        const val = (input.value || '').trim();
        if (val) {
          EA.writeStorage(CONFIG.FINNHUB_TOKEN_KEY, val);
        } else {
          EA.removeStorage(CONFIG.FINNHUB_TOKEN_KEY);
        }
        popover.classList.remove('open');
        if (toggle) toggle.textContent = getFinnhubToken() ? 'Finnhub Key ✓' : 'Set Finnhub Key';
        void fetchLiveQuotes(true);
      });
    }

    if (clearBtn && input && popover) {
      clearBtn.addEventListener('click', () => {
        EA.removeStorage(CONFIG.FINNHUB_TOKEN_KEY);
        input.value = '';
        popover.classList.remove('open');
        if (toggle) toggle.textContent = 'Set Finnhub Key';
        void fetchLiveQuotes(true);
      });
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
    captureHashFinnhubToken();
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

  async function fetchFinnhubDirect(symbols, token) {
    const quotes = {};
    const batchSize = FINNHUB_DIRECT_CONFIG.batchSize;

    for (let i = 0; i < symbols.length; i += batchSize) {
      const chunk = symbols.slice(i, i + batchSize);
      await Promise.all(
        chunk.map(async (sym) => {
          const url =
            FINNHUB_DIRECT_CONFIG.quoteEndpoint +
            '?symbol=' + encodeURIComponent(sym) +
            '&token=' + encodeURIComponent(token);
          const res = await fetch(url);
          if (res.status === 401 || res.status === 403) {
            throw new Error('Finnhub rejected API key');
          }
          if (res.status === 429) {
            throw new Error('Finnhub direct rate limit reached');
          }
          if (!res.ok) {
            throw new Error('Finnhub HTTP ' + res.status);
          }
          const data = await res.json();
          if (data && typeof data.c === 'number' && data.c > 0) {
            quotes[sym] = data;
          }
        })
      );
    }

    if (Object.keys(quotes).length === 0) {
      throw new Error('Finnhub direct returned no active quotes');
    }

    return {
      source: 'finnhub-direct',
      fetchedAt: Date.now(),
      quotes,
      profiles: {},
      stale: false,
      warning: null,
    };
  }

  async function fetchAiStudioBackup(symbols) {
    const res = await EA.apiRequest('/api/market/quotes?symbols=' + encodeURIComponent(symbols.join(',')));
    const data = res.data;
    if (!res.ok || !data || !data.quotes) {
      const errMsg = (data && data.error) ? data.error : 'AI Studio quote proxy unavailable.';
      throw new Error(errMsg);
    }
    return {
      source: EA.isStandaloneStaticHost() ? 'ai-studio-backup' : 'finnhub',
      fetchedAt: data.fetchedAt || Date.now(),
      quotes: data.quotes,
      profiles: data.profiles || {},
      stale: Boolean(data.stale),
      warning: data.warning || null,
    };
  }

  async function fetchLiveQuotes(isManual) {
    if (state.isRefreshing) return;
    state.isRefreshing = true;
    updateSyncStatusUi();

    const allSymbols = EQUITIES.map((e) => e.ticker).concat(Object.keys(BENCHMARKS));
    const standalone = EA.isStandaloneStaticHost();
    const directToken = standalone ? getFinnhubToken() : '';

    try {
      let payload = null;
      let directFailReason = '';

      if (standalone && directToken) {
        try {
          payload = await fetchFinnhubDirect(allSymbols, directToken);
        } catch (directErr) {
          directFailReason = directErr instanceof Error ? directErr.message : 'Direct Finnhub failed';
          console.warn('[price-feed] Finnhub direct failed, switching to AI Studio backup:', directFailReason);
        }
      }

      if (!payload) {
        payload = await fetchAiStudioBackup(allSymbols);
      }

      const ok = applyQuoteSnapshot(payload.quotes, payload.profiles || {}, payload.fetchedAt);
      if (ok) {
        persistQuoteCache(payload.quotes, payload.profiles || {}, state.lastSyncedAt);
        const cadenceLabel = state.refreshIntervalSec > 0 ? 'Auto ' + state.refreshIntervalSec + 's' : 'Auto Off';
        const clockStr = EA.formatClock(state.lastSyncedAt);

        if (payload.source === 'finnhub-direct') {
          state.feedStatus = 'live';
          state.feedSourceLabel = 'Finnhub Direct';
          state.syncNotice = 'Finnhub Direct · Updated ' + clockStr + ' · ' + cadenceLabel;
        } else if (payload.source === 'ai-studio-backup') {
          state.feedStatus = payload.stale ? 'cached' : 'live';
          state.feedSourceLabel = 'AI Studio Backup';
          const fallbackNote = directFailReason ? ' (Direct fallback)' : '';
          state.syncNotice = payload.warning
            ? 'AI Studio Backup Cached (' + clockStr + ') · ' + payload.warning
            : 'AI Studio Backup · Updated ' + clockStr + ' · ' + cadenceLabel + fallbackNote;
        } else {
          state.feedStatus = payload.stale ? 'cached' : 'live';
          state.feedSourceLabel = 'Finnhub Live';
          state.syncNotice = payload.warning
            ? 'Finnhub Cached (' + clockStr + ') · ' + payload.warning
            : 'Finnhub Live · Updated ' + clockStr + ' · ' + cadenceLabel;
        }

        EA.renderAllLiveViews();
      }
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Network error';
      state.feedStatus = 'cached';
      if (standalone && /failed to fetch|network/i.test(rawMsg)) {
        state.syncNotice = state.lastSyncedAt
          ? 'Cached (' + EA.formatClock(state.lastSyncedAt) + ') · Set Finnhub Key or publish AI Studio Shared App'
          : 'Baseline quotes · Set Finnhub Key or publish AI Studio Shared App';
      } else {
        state.syncNotice = state.lastSyncedAt
          ? 'Cached (' + EA.formatClock(state.lastSyncedAt) + ') · ' + rawMsg
          : 'Baseline quotes · ' + rawMsg;
      }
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

  EA.FINNHUB_DIRECT_CONFIG = FINNHUB_DIRECT_CONFIG;
  EA.updateSyncStatusUi = updateSyncStatusUi;
  EA.hydrateCachedQuotes = hydrateCachedQuotes;
  EA.fetchLiveQuotes = fetchLiveQuotes;
  EA.scheduleAutoRefresh = scheduleAutoRefresh;
  EA.wirePriceFeedEvents = wirePriceFeedEvents;
})();
