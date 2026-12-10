/* js/price-feed.js — Dedicated Price & Historical Candle Collection Engine */
(() => {
  'use strict';

  const EA = window.EquityAscending;
  const { EQUITIES, BENCHMARKS, CONFIG, state, escapeHtml } = EA;

  const HISTORY_TTL_MS = 6 * 60 * 60 * 1000;
  const FINNHUB_DIRECT = {
    BASE_URL: 'https://finnhub.io/api/v1',
    PROFILE_TTL_MS: 24 * 60 * 60 * 1000,
    QUIET_RETRY_MS: 12 * 1000,
  };
  const BENCHMARK_SET = new Set(Object.keys(BENCHMARKS));
  const PROFILE_CACHE = {};
  let finnhubCooldownUntil = 0;
  let finnhubKeyRejected = false;
  let keyPopoverOpen = false;
  let keyRevealed = false;
  let keyStatusMessage = '';
  let sessionMemoryToken = '';
  let refreshTimerId = null;
  let quietRetryTimerId = null;
  let activeRequestSeq = 0;

  function isValidTokenFormat(token) {
    return typeof token === 'string' && /^[A-Za-z0-9_-]{8,80}$/.test(token.trim());
  }

  function getSavedFinnhubToken() {
    if (isValidTokenFormat(sessionMemoryToken)) return sessionMemoryToken.trim();
    const sessionRaw = typeof EA.readSessionStorage === 'function' ? EA.readSessionStorage(CONFIG.FINNHUB_SESSION_KEY) : null;
    if (isValidTokenFormat(sessionRaw)) {
      sessionMemoryToken = sessionRaw.trim();
      return sessionMemoryToken;
    }
    const localRaw = EA.readStorage(CONFIG.FINNHUB_TOKEN_KEY);
    if (isValidTokenFormat(localRaw)) {
      sessionMemoryToken = localRaw.trim();
      if (typeof EA.writeSessionStorage === 'function') {
        EA.writeSessionStorage(CONFIG.FINNHUB_SESSION_KEY, sessionMemoryToken);
      }
      return sessionMemoryToken;
    }
    return '';
  }

  function setSavedFinnhubToken(token, persistAcrossRestarts) {
    const clean = typeof token === 'string' ? token.trim() : '';
    finnhubKeyRejected = false;
    finnhubCooldownUntil = 0;
    if (isValidTokenFormat(clean)) {
      sessionMemoryToken = clean;
      if (typeof EA.writeSessionStorage === 'function') {
        EA.writeSessionStorage(CONFIG.FINNHUB_SESSION_KEY, clean);
      }
      if (persistAcrossRestarts) {
        EA.writeStorage(CONFIG.FINNHUB_TOKEN_KEY, clean);
      } else {
        EA.removeStorage(CONFIG.FINNHUB_TOKEN_KEY);
      }
      return clean;
    }
    sessionMemoryToken = '';
    if (typeof EA.removeSessionStorage === 'function') {
      EA.removeSessionStorage(CONFIG.FINNHUB_SESSION_KEY);
    }
    EA.removeStorage(CONFIG.FINNHUB_TOKEN_KEY);
    return '';
  }

  function captureHashFinnhubToken() {
    try {
      const rawHash = window.location.hash || '';
      if (!rawHash || rawHash.indexOf('finnhub_key=') === -1) return '';
      const params = new URLSearchParams(rawHash.replace(/^#/, ''));
      const candidate = (params.get('finnhub_key') || '').trim();
      if (isValidTokenFormat(candidate)) {
        setSavedFinnhubToken(candidate, true);
        params.delete('finnhub_key');
        const nextHash = params.toString();
        const nextUrl = window.location.pathname + window.location.search + (nextHash ? '#' + nextHash : '');
        if (window.history && typeof window.history.replaceState === 'function') {
          window.history.replaceState(null, '', nextUrl);
        }
        return candidate;
      }
    } catch {
      // Ignore malformed URL hash
    }
    return '';
  }

  function clearQuietRetry() {
    if (quietRetryTimerId) {
      window.clearTimeout(quietRetryTimerId);
      quietRetryTimerId = null;
    }
  }

  function scheduleQuietRetry() {
    clearQuietRetry();
    quietRetryTimerId = window.setTimeout(() => {
      quietRetryTimerId = null;
      if (document.visibilityState === 'visible' && !state.isRefreshing) {
        void fetchLiveQuotes(false);
      }
    }, FINNHUB_DIRECT.QUIET_RETRY_MS);
  }

  function ensureStandaloneKeyDom(slot) {
    if (document.getElementById('standalone-key-popover')) return;
    slot.innerHTML =
      '<button id="standalone-key-toggle" class="btn btn-secondary btn-sm" type="button" aria-expanded="false">Finnhub Key</button>' +
      '<div id="standalone-key-popover" class="standalone-key-popover" hidden>' +
        '<div class="standalone-key-popover-head">Live Finnhub Key (Session Cache)</div>' +
        '<p class="standalone-key-popover-sub">Saved temporarily for this browser session so you never need to rekey it while checking prices.</p>' +
        '<form id="standalone-key-form" class="standalone-key-form">' +
          '<div class="standalone-key-input-row">' +
            '<input id="standalone-key-input" class="input mono" type="password" autocomplete="off" spellcheck="false" placeholder="Paste Finnhub API key..." aria-label="Finnhub API key" />' +
            '<button id="standalone-key-eye" class="btn btn-secondary btn-sm" type="button">Show</button>' +
          '</div>' +
          '<label class="standalone-key-remember">' +
            '<input id="standalone-key-remember" type="checkbox" />' +
            '<span>Also remember after closing tab</span>' +
          '</label>' +
          '<div class="standalone-key-actions">' +
            '<button id="standalone-key-save" class="btn btn-primary btn-sm" type="submit">Save &amp; Sync</button>' +
            '<button id="standalone-key-clear" class="btn btn-secondary btn-sm" type="button" hidden>Clear</button>' +
            '<button id="standalone-key-close" class="btn btn-secondary btn-sm" type="button">Close</button>' +
          '</div>' +
        '</form>' +
        '<div class="standalone-key-share">' +
          '<button id="standalone-key-copy-link" class="btn btn-secondary btn-sm" type="button" hidden>Copy Auto-Load Bookmark Link</button>' +
          '<span id="standalone-key-share-msg" class="standalone-key-status"></span>' +
        '</div>' +
      '</div>';
  }

  function renderStandaloneKeyControl(syncInputVal) {
    const slot = document.getElementById('standalone-key-slot');
    if (!slot) return;
    if (!EA.isStandaloneStaticHost()) {
      slot.innerHTML = '';
      keyPopoverOpen = false;
      return;
    }

    ensureStandaloneKeyDom(slot);

    const token = getSavedFinnhubToken();
    const hasToken = Boolean(token);
    const hasPersistent = Boolean(EA.readStorage(CONFIG.FINNHUB_TOKEN_KEY));
    const btnLabel = hasToken ? (finnhubKeyRejected ? 'Fix Key' : 'Finnhub ✓') : 'Finnhub Key';

    const toggleBtn = document.getElementById('standalone-key-toggle');
    const popover = document.getElementById('standalone-key-popover');
    const inputEl = document.getElementById('standalone-key-input');
    const eyeBtn = document.getElementById('standalone-key-eye');
    const rememberCb = document.getElementById('standalone-key-remember');
    const clearBtn = document.getElementById('standalone-key-clear');
    const copyBtn = document.getElementById('standalone-key-copy-link');
    const msgEl = document.getElementById('standalone-key-share-msg');

    if (toggleBtn) {
      toggleBtn.textContent = btnLabel;
      toggleBtn.setAttribute('aria-expanded', keyPopoverOpen ? 'true' : 'false');
    }
    if (popover) popover.hidden = !keyPopoverOpen;
    if (inputEl) {
      inputEl.type = keyRevealed ? 'text' : 'password';
      if (syncInputVal && document.activeElement !== inputEl) {
        inputEl.value = token;
      }
    }
    if (eyeBtn) eyeBtn.textContent = keyRevealed ? 'Hide' : 'Show';
    if (rememberCb && !keyPopoverOpen) rememberCb.checked = hasPersistent;
    if (clearBtn) clearBtn.hidden = !hasToken;
    if (copyBtn) copyBtn.hidden = !hasToken;
    if (msgEl) {
      if (keyStatusMessage) {
        msgEl.textContent = keyStatusMessage;
      } else if (finnhubKeyRejected) {
        msgEl.textContent = 'Finnhub rejected this key — paste a valid key and click Save & Sync.';
      } else if (hasToken) {
        msgEl.textContent = hasPersistent
          ? 'Active for this session & remembered on this device.'
          : 'Active in temporary session cache — no rekeying needed during this session.';
      } else {
        msgEl.textContent = 'Paste once to cache for your session, or open with #finnhub_key=YOUR_KEY.';
      }
    }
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
      const clickable = EA.isStandaloneStaticHost() && state.syncNotice.indexOf('Finnhub') !== -1;
      el.className = 'sync-state ' + (state.feedStatus === 'live' ? 'live' : state.feedStatus === 'cached' ? 'cached' : '') + (clickable ? ' is-clickable' : '');
      el.textContent = state.syncNotice;
    }
    renderStandaloneKeyControl(false);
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
        state.syncNotice = 'Cached (' + EA.formatClock(state.lastSyncedAt) + ') · Syncing live quotes…';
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

  async function fetchFinnhubDirect(token, allSymbols) {
    const now = Date.now();
    if (now < finnhubCooldownUntil) {
      throw new Error('Finnhub cooldown active.');
    }

    const quotes = {};
    const profiles = {};
    let rateLimited = false;

    const fetchQuote = async (sym) => {
      if (Date.now() < finnhubCooldownUntil) return;
      const url = FINNHUB_DIRECT.BASE_URL + '/quote?symbol=' + encodeURIComponent(sym) + '&token=' + encodeURIComponent(token);
      const r = await fetch(url, { cache: 'no-store' });
      if (r.status === 401 || r.status === 403) {
        finnhubKeyRejected = true;
        throw new Error('Finnhub key rejected.');
      }
      if (r.status === 429) {
        rateLimited = true;
        finnhubCooldownUntil = Date.now() + 20 * 1000;
        return;
      }
      if (!r.ok) return;
      const q = await r.json();
      if (q && typeof q.c === 'number' && q.c > 0) {
        const pc = typeof q.pc === 'number' && q.pc > 0 ? q.pc : q.c;
        const d = typeof q.d === 'number' && Number.isFinite(q.d) ? q.d : q.c - pc;
        const dp = typeof q.dp === 'number' && Number.isFinite(q.dp) ? q.dp : pc > 0 ? ((q.c - pc) / pc) * 100 : 0;
        quotes[sym] = {
          c: q.c,
          d,
          dp,
          h: typeof q.h === 'number' && q.h > 0 ? q.h : q.c,
          l: typeof q.l === 'number' && q.l > 0 ? q.l : q.c,
          o: typeof q.o === 'number' && q.o > 0 ? q.o : pc,
          pc,
          t: typeof q.t === 'number' ? q.t : Math.floor(Date.now() / 1000),
        };
      }
    };

    for (let i = 0; i < allSymbols.length; i += 6) {
      if (Date.now() < finnhubCooldownUntil) break;
      await Promise.all(allSymbols.slice(i, i + 6).map(fetchQuote));
      if (i + 6 < allSymbols.length) {
        await new Promise((resolve) => window.setTimeout(resolve, 120));
      }
    }

    const staleProfiles = allSymbols.filter((sym) => {
      if (BENCHMARK_SET.has(sym)) return false;
      const p = PROFILE_CACHE[sym];
      return !p || Date.now() - p.fetchedAt >= FINNHUB_DIRECT.PROFILE_TTL_MS;
    });

    if (staleProfiles.length > 0 && !rateLimited && Date.now() >= finnhubCooldownUntil) {
      const fetchProfile = async (sym) => {
        if (Date.now() < finnhubCooldownUntil) return;
        const url = FINNHUB_DIRECT.BASE_URL + '/stock/profile2?symbol=' + encodeURIComponent(sym) + '&token=' + encodeURIComponent(token);
        const r = await fetch(url, { cache: 'no-store' });
        if (!r.ok) return;
        const p = await r.json();
        const hasCap = typeof p.marketCapitalization === 'number' && p.marketCapitalization > 0;
        PROFILE_CACHE[sym] = {
          marketCapB: hasCap ? Number((p.marketCapitalization / 1000).toFixed(2)) : null,
          name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : null,
          fetchedAt: Date.now(),
        };
      };
      for (let i = 0; i < staleProfiles.length; i += 6) {
        if (Date.now() < finnhubCooldownUntil) break;
        await Promise.all(staleProfiles.slice(i, i + 6).map(fetchProfile));
        if (i + 6 < staleProfiles.length) {
          await new Promise((resolve) => window.setTimeout(resolve, 120));
        }
      }
    }

    for (const sym of allSymbols) {
      if (PROFILE_CACHE[sym]) {
        profiles[sym] = {
          marketCapB: PROFILE_CACHE[sym].marketCapB,
          name: PROFILE_CACHE[sym].name,
        };
      }
    }

    if (Object.keys(quotes).length === 0) {
      throw new Error(rateLimited ? 'Finnhub rate limit reached.' : 'No live quotes returned from Finnhub.');
    }

    return {
      quotes,
      profiles,
      fetchedAt: Date.now(),
      stale: false,
      warning: rateLimited ? 'Rate limit reached · partial live batch' : null,
    };
  }

  async function fetchMarketHistory() {
    if (hydrateCachedHistory()) {
      if (typeof EA.renderStockChart === 'function') EA.renderStockChart();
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
        if (typeof EA.renderStockChart === 'function') EA.renderStockChart();
        if (typeof EA.renderBacktest === 'function') EA.renderBacktest();
      }
    } catch {
      // Deterministic 3Y weekly baseline handles offline / CORS-restricted hosts quietly
    }
  }

  function hydrateCachedNews() {
    const raw = EA.readStorage(CONFIG.NEWS_CACHE_KEY);
    if (!raw) return false;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.articles) && parsed.articles.length > 0) {
        state.newsArticles = parsed.articles;
        state.newsSource = parsed.source || 'Cached Catalyst Wire';
        return typeof parsed.fetchedAt === 'number' && Date.now() - parsed.fetchedAt < 10 * 60 * 1000;
      }
    } catch {
      // Ignore malformed news cache
    }
    return false;
  }

  async function fetchMarketNews(isManual) {
    if (!isManual && hydrateCachedNews()) {
      if (typeof EA.renderBigMoney === 'function') EA.renderBigMoney();
      if (typeof EA.renderWatchlist === 'function') EA.renderWatchlist();
      return;
    }
    state.newsLoading = true;
    if (typeof EA.renderBigMoney === 'function') EA.renderBigMoney();
    const symbols = EQUITIES.map((e) => e.ticker).slice(0, 12).join(',');
    try {
      const res = await EA.apiRequest('/api/market/news?symbols=' + encodeURIComponent(symbols));
      const data = res.data;
      if (res.ok && data && Array.isArray(data.articles) && data.articles.length > 0) {
        state.newsArticles = data.articles;
        state.newsSource = data.source || 'Live News Wire';
        EA.writeStorage(
          CONFIG.NEWS_CACHE_KEY,
          JSON.stringify({
            articles: data.articles,
            source: state.newsSource,
            fetchedAt: data.fetchedAt || Date.now(),
          })
        );
      }
    } catch {
      // Retain baseline desk wire silently when proxy is unreachable
    } finally {
      state.newsLoading = false;
      if (typeof EA.renderBigMoney === 'function') EA.renderBigMoney();
      if (typeof EA.renderWatchlist === 'function') EA.renderWatchlist();
    }
  }

  async function fetchLiveQuotes(isManual) {
    if (!isManual && state.isRefreshing) return;
    const reqSeq = ++activeRequestSeq;
    state.isRefreshing = true;
    clearQuietRetry();
    updateSyncStatusUi();

    captureHashFinnhubToken();
    const allSymbols = EQUITIES.map((e) => e.ticker).concat(Object.keys(BENCHMARKS));
    const standalone = EA.isStandaloneStaticHost();
    const savedToken = getSavedFinnhubToken();

    let payload = null;
    let sourceTag = 'Finnhub Live';

    try {
      // Tier 1: Direct browser Finnhub when key is saved on standalone GitHub Pages
      if (standalone && savedToken && !finnhubKeyRejected) {
        try {
          payload = await fetchFinnhubDirect(savedToken, allSymbols);
          sourceTag = 'Finnhub Direct';
        } catch {
          payload = null;
        }
      }

      // Tier 2 & 3: AI Studio Server Proxy (runs Finnhub -> Yahoo Finance -> Server Cache)
      if (!payload) {
        const res = await EA.apiRequest('/api/market/quotes?symbols=' + encodeURIComponent(allSymbols.join(',')));
        const data = res.data;
        if (!res.ok || !data || !data.quotes) {
          throw new Error('Backup quote server unreachable.');
        }
        payload = data;
        sourceTag =
          data.source === 'yahoo-backup'
            ? 'Yahoo Backup'
            : standalone
              ? 'AI Studio Backup'
              : 'Finnhub Live';
      }

      if (reqSeq !== activeRequestSeq) return;

      const ok = applyQuoteSnapshot(payload.quotes, payload.profiles || {}, payload.fetchedAt || Date.now());
      if (ok) {
        persistQuoteCache(payload.quotes, payload.profiles || {}, state.lastSyncedAt);
        const cadenceLabel = state.refreshIntervalSec > 0 ? 'Auto ' + state.refreshIntervalSec + 's' : 'Auto Off';
        const clockStr = EA.formatClock(state.lastSyncedAt);
        state.feedStatus = payload.stale ? 'cached' : 'live';
        state.feedSourceLabel = sourceTag;
        state.syncNotice =
          payload.warning && payload.stale
            ? 'Cached (' + clockStr + ') · ' + payload.warning
            : sourceTag + ' · Updated ' + clockStr + ' · ' + cadenceLabel;

        EA.renderAllLiveViews();
      }
    } catch {
      if (reqSeq !== activeRequestSeq) return;
      state.feedStatus = 'cached';
      if (state.lastSyncedAt) {
        if (standalone && finnhubKeyRejected) {
          state.syncNotice = 'Cached (' + EA.formatClock(state.lastSyncedAt) + ') · Finnhub key rejected — click Fix Key';
        } else if (standalone && !savedToken) {
          state.syncNotice = 'Cached (' + EA.formatClock(state.lastSyncedAt) + ') · Click Finnhub Key for live sync';
        } else {
          state.syncNotice = 'Cached (' + EA.formatClock(state.lastSyncedAt) + ') · Quotes retrying…';
        }
      } else {
        if (standalone && finnhubKeyRejected) {
          state.syncNotice = 'Baseline quotes · Finnhub key rejected — click Fix Key';
        } else if (standalone && !savedToken) {
          state.syncNotice = 'Baseline quotes · Click Finnhub Key for live sync';
        } else {
          state.syncNotice = 'Baseline quotes · Quotes retrying…';
        }
      }
      scheduleQuietRetry();
    } finally {
      if (reqSeq === activeRequestSeq) {
        state.isRefreshing = false;
        updateSyncStatusUi();
        if (isManual) scheduleAutoRefresh();
      }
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

  function openKeyPopover() {
    if (!EA.isStandaloneStaticHost()) return;
    keyPopoverOpen = true;
    keyStatusMessage = '';
    renderStandaloneKeyControl(true);
    const inp = document.getElementById('standalone-key-input');
    if (inp && typeof inp.focus === 'function') {
      inp.focus();
      if (typeof inp.select === 'function') inp.select();
    }
  }

  function wireStandaloneKeyControl() {
    const slot = document.getElementById('standalone-key-slot');
    if (!slot || slot.dataset.eaKeyWired === '1') return;
    slot.dataset.eaKeyWired = '1';
    renderStandaloneKeyControl(true);

    slot.addEventListener('click', (e) => {
      e.stopPropagation();
      const toggle = e.target.closest('#standalone-key-toggle');
      if (toggle) {
        keyPopoverOpen = !keyPopoverOpen;
        keyStatusMessage = '';
        renderStandaloneKeyControl(keyPopoverOpen);
        if (keyPopoverOpen) {
          const inp = document.getElementById('standalone-key-input');
          if (inp && typeof inp.focus === 'function') inp.focus();
        }
        return;
      }
      if (e.target.closest('#standalone-key-eye')) {
        keyRevealed = !keyRevealed;
        renderStandaloneKeyControl(false);
        const inp = document.getElementById('standalone-key-input');
        if (inp && typeof inp.focus === 'function') inp.focus();
        return;
      }
      if (e.target.closest('#standalone-key-close')) {
        keyPopoverOpen = false;
        keyStatusMessage = '';
        renderStandaloneKeyControl(false);
        return;
      }
      if (e.target.closest('#standalone-key-clear')) {
        setSavedFinnhubToken('', false);
        keyRevealed = false;
        keyPopoverOpen = false;
        keyStatusMessage = '';
        renderStandaloneKeyControl(true);
        void fetchLiveQuotes(true);
        return;
      }
      if (e.target.closest('#standalone-key-copy-link')) {
        const token = getSavedFinnhubToken();
        if (!token) return;
        const shareUrl = window.location.origin + window.location.pathname + '#finnhub_key=' + encodeURIComponent(token);
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(shareUrl).then(() => {
            keyStatusMessage = 'Copied! Bookmark that URL for instant zero-prompt sync.';
            renderStandaloneKeyControl(false);
          }).catch(() => {
            keyStatusMessage = 'Copy blocked — copy URL after adding #finnhub_key=.';
            renderStandaloneKeyControl(false);
          });
        } else {
          keyStatusMessage = 'Add #finnhub_key=... to bookmark URL.';
          renderStandaloneKeyControl(false);
        }
      }
    });

    slot.addEventListener('submit', (e) => {
      if (e.target && e.target.id === 'standalone-key-form') {
        e.preventDefault();
        e.stopPropagation();
        const input = document.getElementById('standalone-key-input');
        const rememberCb = document.getElementById('standalone-key-remember');
        const nextToken = input ? input.value.trim() : '';
        const persistDevice = Boolean(rememberCb && rememberCb.checked);
        if (!isValidTokenFormat(nextToken)) {
          keyStatusMessage = 'Enter a valid Finnhub API key (8+ alphanumeric characters).';
          renderStandaloneKeyControl(false);
          return;
        }
        setSavedFinnhubToken(nextToken, persistDevice);
        keyPopoverOpen = false;
        keyStatusMessage = '';
        renderStandaloneKeyControl(true);
        void fetchLiveQuotes(true);
      }
    });

    const syncStatusEl = document.getElementById('live-sync-status');
    if (syncStatusEl) {
      syncStatusEl.addEventListener('click', (e) => {
        if (EA.isStandaloneStaticHost() && syncStatusEl.classList.contains('is-clickable')) {
          e.stopPropagation();
          openKeyPopover();
        }
      });
    }

    document.addEventListener('click', (e) => {
      if (!keyPopoverOpen) return;
      const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
      if (slot.contains(e.target) || path.includes(slot)) return;
      keyPopoverOpen = false;
      keyStatusMessage = '';
      renderStandaloneKeyControl(false);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && keyPopoverOpen) {
        keyPopoverOpen = false;
        keyStatusMessage = '';
        renderStandaloneKeyControl(false);
      }
    });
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
  EA.hydrateCachedNews = hydrateCachedNews;
  EA.fetchMarketHistory = fetchMarketHistory;
  EA.fetchMarketNews = fetchMarketNews;
  EA.fetchLiveQuotes = fetchLiveQuotes;
  EA.scheduleAutoRefresh = scheduleAutoRefresh;
  EA.wireStandaloneKeyControl = wireStandaloneKeyControl;
  EA.wirePriceFeedEvents = wirePriceFeedEvents;
})();
