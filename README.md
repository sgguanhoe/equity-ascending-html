# Equity Ascending — Mag7, Semis & Smart Money Flow

Live institutional equity, options flow, and quantitative strategy backtesting terminal tracking 15 flagship **Magnificent 7 & Semiconductor** equities (`AAPL`, `NVDA`, `MSFT`, `GOOGL`, `AMZN`, `META`, `TSLA`, `TSM`, `AVGO`, `ASML`, `AMD`, `QCOM`, `ARM`, `MU`, `MRVL`) plus `SPY`, `QQQ`, and `SOXX` benchmarks.

---

## 1. Architecture & Modular File Breakdown

Each of the **4 core tabs** (`Markets`, `Big Money`, `Options`, `Backtest`) and live data service in the GitHub Pages static build lives in its own focused file:

- `index.html` — Responsive 4-tab shell with desktop header navigation, ergonomic 4-button mobile bottom bar, and slide-over **Strike Drawer**
- `styles.css` — Mobile-overflow-safe Light/Dark stylesheet with `tabular-nums` monospace alignment
- `js/market-data.js` — Baseline equities (15 stocks), ETF benchmarks, Big Money 6 trackers, sweeps, dark pool ledger, market news wire, and shared `window.EquityAscending` state + proxy URL helpers
- `js/price-feed.js` — **Dedicated Price, History & News Collection module**: On GitHub Pages, pulls **1. Finnhub Direct** using your session/device-cached key from the inline sync banner (or `#finnhub_key=` bookmark link), falls back to **2. AI Studio Server Proxy** (`/api/market/quotes`, `/api/market/history`, `/api/market/news`), and retries quietly on transient hiccups
- `js/markets-tab.js` — **Markets** tab: Benchmarks Strip, MoneyVest Greed Index, Market-Cap Treemap Heatmap, Interactive Stock Price Chart (`1D`/`1W`/`1M`/`3M`/`1Y`/`3Y` crosshair scrubbing), and Watchlist with **Watchlist Tape** + **PCR & 4-Pillar Sentiment (`-5` to `+5`)** sub-tabs
- `js/bigmoney-tab.js` — **Big Money** tab: **Trackers (6)** (Pelosi, Coatue, Duquesne, Berkshire, Tiger Global, Bridgewater + `Backtest <Fund>`), **Dark Pool** institutional block ledger, and **News** catalyst wire (`All`/`Macro`/`Semis`/`Company`/`13F & Policy`)
- `js/options-tab.js` — **Options** tab & **Strike Drawer**: **All Tracked Stocks (15)** 1D vs 1W Cumulative Flow & Acceleration/Deceleration Matrix, **Live Whale Prints & Sweeps**, and slide-over Spot-Centered Option Chain Ladder
- `js/strategy-tab.js` — **Backtest** tab: 3 sub-tabs — **Strategy Matrix** (3 concentrated benchmarks: `Cap-Weight`, `Equal-Weight`, `6M Momentum` with Max 5/7 + 10% Cash, Max DD Reason & Driver Attribution), **Strategy PnL** (sleeve switcher + interactive benchmark chart), and **Rebalance & AI** (risk-parity digest + Gemini Strategy & Strike Advisor)
- `js/pulse-tab.js` — 4-tab router, View/Theme toggles, Strike Drawer `Escape` handler, and application bootloader
- `README.md` — Architecture, Finnhub + AI Studio Proxy cascade setup, strategy formulas, and GitHub Pages guide

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ Standalone GitHub Pages (index.html + js/*.js)                              │
│  1. Saved/Hash Finnhub Key ─► Direct Finnhub REST (/quote + /profile)       │
│  2. AI Studio Proxy Backup ─► /api/market/quotes · /history · /news · gemini│
│  3. Offline / Quiet Retry  ─► Cached Snapshot + Calm Background Sync        │
└──────────────────────────────┬──────────────────────────────────────────────┘
                               │ Recalculates & renders modules:
                               ▼
     markets-tab.js · bigmoney-tab.js · options-tab.js · strategy-tab.js
```

---

## 2. Live Market Feed Setup (GitHub Pages & AI Studio)

### Finnhub Direct -> Yahoo Backup -> AI Studio Server Proxy Cascade

1. **AI Studio Live Sync Proxy (`DEFAULT_API_BASE`)**: Every exported bundle pre-configures your AI Studio backend URL inside `js/market-data.js` so GitHub Pages immediately receives live Yahoo/Finnhub quotes, 3-year weekly candles, live market news, and Gemini AI replies without committing any private keys to GitHub.
2. **Inline Banner Finnhub Key & Proxy Override**: Use the top sync banner (or click **Finnhub Key**) on GitHub Pages to paste your Finnhub token once for the current browser session (with optional device persistence and private `#finnhub_key=...` bookmark export), or edit and test your AI Studio proxy URL directly.
3. **Quiet Retries**: Temporary network hiccups retain cached quotes cleanly (`Cached (<time>) · Reconnecting quietly…`) and retry in the background.

### AI Studio Server Environment Variables (`.env.example`)

| Variable | Purpose | Details |
| --- | --- | --- |
| `FINNHUB_API_KEY` | Server-side Finnhub live quote & news feed | Primary feed in `GET /api/market/quotes` & `/api/market/news` before Yahoo Finance backup |
| `GEMINI_API_KEY` | Powers **Gemini Strategy & Strike Advisor** | Required for `POST /api/gemini/backtest` (`gemini-4-hydrogen`) |
| `GITHUB_CLIENT_ID` & `GITHUB_CLIENT_SECRET` | GitHub OAuth popup login & repository commits | Callback URL: `<APP_URL>/auth/callback` |
| `APP_URL` | Public origin for OAuth redirect URI resolution | Matches dev or shared runtime URL |

---

## 3. Concentrated Strategies & Sentiment Scoring ($100,000 Baseline)

Every strategy honors a selectable **Max 5 + Cash** or **Max 7 + Cash** stock limit, compounding the **10% T-bill Cash reserve (~4.0% APY, 0% intraday move)**:

- **Cap-Weight (Top 5/7 + Cash)**: Concentrates `90%` proportionally by market cap (`capB`) across the top 5 or 7 mega-cap leaders plus `10%` Cash.
- **Equal-Weight (Top 5/7 + Cash)**: Assigns equal weights summing to `90%` plus `10%` Cash.
- **6M Momentum (Walk-Forward)**: Rebalances quarterly (every 13 weeks) using **strictly trailing 26-week returns up to week `t`** (zero look-ahead bias), allocating `90%` across top leaders plus `10%` Cash.
- **PCR & 4-Pillar Sentiment (`-5` to `+5`)**: Combines Put/Call Ratio (`Call Vol / Put Vol`), `13F Smart Money`, `Options Delta Skew`, `Retail / Social Hood`, and `News & Macro Wire` signals.
- **1D vs 1W Options Flow Velocity**: Classifies all 15 equities as **Accelerating Bull**, **Accelerating Bear**, or **Decelerating** flow regimes, linked to the slide-over **Strike Drawer**.

---

## 4. GitHub Pages Deployment & Repository Cleanup

1. Click **GitHub Publish** in the top bar, confirm or customize the **Live Sync Proxy Server URL**, and authenticate with GitHub.
2. **New Repository** or **Existing Repository**: Commits all 10 modular static files cleanly to `main` and configures GitHub Pages.
3. **Offline Static ZIP**: Download the complete modular ZIP bundle anytime via **Download ZIP**.
