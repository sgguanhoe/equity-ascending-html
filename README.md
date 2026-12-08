# Equity Ascending — Mag7, Semis & Smart Money Flow

Live institutional equity, options flow, and quantitative strategy backtesting terminal tracking 15 flagship **Magnificent 7 & Semiconductor** equities (`AAPL`, `NVDA`, `MSFT`, `GOOGL`, `AMZN`, `META`, `TSLA`, `TSM`, `AVGO`, `ASML`, `AMD`, `QCOM`, `ARM`, `MU`, `MRVL`) plus `SPY`, `QQQ`, and `SOXX` benchmarks.

---

## 1. Architecture & Modular File Breakdown

Each tab and data concern in the GitHub Pages static build lives in its own focused file so debugging or customizing a single section is fast and clean:

- `index.html` — Semantic HTML5 shell loading `styles.css` and the ordered `js/*.js` modules
- `styles.css` — Responsive dual Light/Dark theme stylesheet with `tabular-nums` monospace alignment
- `js/market-data.js` — Baseline equities (15 stocks), ETF benchmarks, Big Money 6 trackers, sweeps, dark pool ledger, and shared `window.EquityAscending` state helpers
- `js/price-feed.js` — **Dedicated Price & History Collection module**: On GitHub Pages, pulls **1. Finnhub Direct** using your browser-saved key (`Connect Finnhub Key` or `#finnhub_key=` bookmark link), falls back to **2. AI Studio Server Proxy** (`/api/market/quotes`, which executes **Finnhub -> Yahoo Finance Backup -> Server Cache**), retries quietly on transient failures, and fetches 3Y weekly candles (`/api/market/history`)
- `js/markets-tab.js` — Markets tab: MoneyVest Greed Index, Market-Cap Treemap Heatmap, Watchlist Tape & 7D sparklines
- `js/bigmoney-tab.js` — Big Money tab: Nancy Pelosi + Coatue, Duquesne, Berkshire, Tiger Global, Bridgewater + Dark Pool ledger + Clone to Backtest
- `js/options-tab.js` — Options & Chain tabs: 15-Stock Alpha Score & IV Rank screener, Unusual Sweeps, Call/Put splits, and Spot-Centered Option Chain Ladder
- `js/strategy-tab.js` — **Dedicated Strategy & Backtest module**: 3 sub-tabs (**Strategy Matrix** YTD & 3Y comparison on a $100,000 baseline with Max Drawdown & Reason + Positive/Negative Driver Analysis, **Portfolio PnL** real weekly historical chart + Max 5/7 Stock + Cash weight editor, and **Rebalance & AI** digest + Gemini Advisor)
- `js/pulse-tab.js` — Pulse tab & bootloader: Sector Rotation SVG (`1D`/`1W`/`1M`/`1Q`), persistent Flow Alert Rules, theme/navigation wiring
- `README.md` — Architecture, standalone Finnhub/Yahoo cascade setup, concentrated strategies, and GitHub Pages guide

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ Standalone GitHub Pages (index.html + js/*.js)                              │
│  1. Saved/Hash Finnhub Key ─► Direct Finnhub REST (/quote + /profile)       │
│  2. AI Studio Proxy Backup ─► /api/market/quotes (Finnhub -> Yahoo -> Cache)│
│  3. Offline / Quiet Retry  ─► Cached Snapshot + Calm Background Sync        │
└──────────────────────────────┬──────────────────────────────────────────────┘
                               │ Recalculates & renders modules:
                               ▼
  markets-tab.js · bigmoney-tab.js · options-tab.js · strategy-tab.js · pulse-tab.js
```

---

## 2. Live Market Feed Setup (GitHub Pages & AI Studio)

### Finnhub Direct -> Yahoo Backup -> AI Studio Server Cascade

1. **Browser-Only Key Storage**: To keep your Finnhub API key out of public GitHub commits, click **Connect Finnhub Key** in the top bar on your GitHub Pages site to save your key locally in your browser. Once saved, clicking **Save & Sync** immediately pulls live quotes directly from Finnhub (`finnhub.io`) over CORS without interruption.
2. **One-Click Bookmark Link**: After saving your key, click **Copy Auto-Load Bookmark Link** inside the popover. Opening that private `#finnhub_key=...` URL automatically saves the key in `localStorage` and immediately strips the token from the address bar.
3. **Yahoo Backup via AI Studio Server & Quiet Retries**: Because Yahoo Finance blocks direct browser requests from `github.io` via CORS, `js/price-feed.js` falls back cleanly to your AI Studio server proxy (`/api/market/quotes`), which automatically runs **Finnhub -> Yahoo Finance Backup -> Server Cache**. Temporary network hiccups retain cached quotes cleanly (`Cached (<time>) · Reconnecting quietly…`) and retry in the background.
4. **3-Year Weekly Historical Candles**: `js/price-feed.js` fetches aligned 3-year weekly adjusted-close prices (`/api/market/history`) stitched to live spot quotes with a deterministic 3Y weekly baseline when offline.

### AI Studio Server Environment Variables (`.env.example`)

| Variable | Purpose | Details |
| --- | --- | --- |
| `FINNHUB_API_KEY` | Server-side Finnhub live quote feed | Primary feed in `GET /api/market/quotes` before Yahoo Finance backup |
| `GEMINI_API_KEY` | Powers **Gemini Strategy & Strike Advisor** | Required for `POST /api/gemini/backtest` (`gemini-4-hydrogen`) |
| `GITHUB_CLIENT_ID` & `GITHUB_CLIENT_SECRET` | GitHub OAuth popup login & repository commits | Callback URL: `<APP_URL>/auth/callback` |
| `APP_URL` | Public origin for OAuth redirect URI resolution | Matches dev or shared runtime URL |

---

## 3. Concentrated Strategies & Historical Backtesting ($100,000 Baseline)

Every strategy and custom portfolio honors a selectable **Max 5 + Cash** or **Max 7 + Cash** equity cap at any point in time, with any unallocated weight below `100%` automatically compounding in a **Cash reserve (~4.0% APY, 0% intraday move)**:

- **Your Portfolio**: Custom holdings (up to 5 or 7 stocks + Cash reserve) normalized to a **$100,000** starting portfolio baseline.
- **Cap-Weight (Top 5/7 + Cash)**: Concentrates `90%` proportionally by market cap (`capB`) across the top 5 or 7 mega-cap leaders plus `10%` Cash.
- **Equal-Weight (Top 5/7 + Cash)**: Assigns equal weights summing to `90%` (`18.0%` each for 5 stocks, `12.86%` each for 7 stocks) plus `10%` Cash.
- **6M Momentum (Walk-Forward)**: Rebalances quarterly (every 13 weeks) using **strictly trailing 26-week returns up to week `t`** (zero look-ahead bias), allocating `90%` across the top 5 or 7 leaders (`[27, 22, 18, 13, 10]%` or `[22, 18, 15, 12, 10, 7, 6]%`) plus `10%` Cash.
- **Max Drawdown Reason & Driver Analysis**: Computes exact peak-to-trough drawdown windows across 3 years, identifies top equity detractors driving each pullback, and summarizes **Positive Drivers** and **Negative Drivers** per strategy.
- **Rebalance Digest**: Computes inverse-volatility risk-parity target bands across your active concentrated holdings while preserving your Cash allocation, and highlights Semis vs. Mag7 drift.
- **Options Alpha Score (18–98) & MoneyVest Greed Index (0–100)**: Combines live breadth, net options flow, Put/Call skew, relative volume, and `SOXX vs SPY` spread.

---

## 4. GitHub Pages Deployment & Repository Cleanup

1. Click **GitHub Publish** in the top bar and authenticate with your GitHub OAuth App.
2. **New Repository**: Creates a public repository and commits all 10 modular files to `main`, enabling GitHub Pages automatically.
3. **Existing Repository & Repo Cleanup Scanner**: Publish into the root or a subfolder, or scan the repository to remove legacy `app.js` monoliths, duplicate subfolder copies, and leftovers so only the clean 10-file modular layout remains.
4. **Offline Static ZIP**: Download the complete modular ZIP bundle anytime via **Download ZIP**.
