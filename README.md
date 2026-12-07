# Equity Ascending — Mag7, Semis & Smart Money Flow

Live institutional equity, options flow, and quantitative strategy backtesting terminal tracking 15 flagship **Magnificent 7 & Semiconductor** equities (`AAPL`, `NVDA`, `MSFT`, `GOOGL`, `AMZN`, `META`, `TSLA`, `TSM`, `AVGO`, `ASML`, `AMD`, `QCOM`, `ARM`, `MU`, `MRVL`) plus `SPY`, `QQQ`, and `SOXX` benchmarks.

---

## 1. Architecture & Modular File Breakdown

Each tab and data concern in the GitHub Pages static build lives in its own focused file so debugging or customizing a single section is fast and clean:

- `index.html` — Semantic HTML5 shell loading `styles.css` and the ordered `js/*.js` modules
- `styles.css` — Responsive dual Light/Dark theme stylesheet with `tabular-nums` monospace alignment
- `js/market-data.js` — Baseline equities (15 stocks), ETF benchmarks, Big Money 6 trackers, sweeps, dark pool ledger, and shared `window.EquityAscending` state helpers
- `js/price-feed.js` — **Dedicated Price & History Collection module**: On GitHub Pages, pulls live Finnhub quotes directly using your browser-saved key (`Connect Finnhub Key` or `#finnhub_key=` bookmark link), falls back to the AI Studio proxy backup, retries quietly on transient errors, and fetches 3Y weekly candles (`/api/market/history`)
- `js/markets-tab.js` — Markets tab: MoneyVest Greed Index, Market-Cap Treemap Heatmap, Watchlist Tape & 7D sparklines
- `js/bigmoney-tab.js` — Big Money tab: Nancy Pelosi + Coatue, Duquesne, Berkshire, Tiger Global, Bridgewater + Dark Pool ledger + Clone to Backtest
- `js/options-tab.js` — Options & Chain tabs: 15-Stock Alpha Score & IV Rank screener, Unusual Sweeps, Call/Put splits, and Spot-Centered Option Chain Ladder
- `js/strategy-tab.js` — **Dedicated Strategy & Backtest module**: 3 sub-tabs (**Strategy Matrix** YTD & 3Y comparison on a $100,000 baseline, **Portfolio PnL** real weekly historical chart & weight editor, and **Rebalance & AI** digest + Gemini Advisor)
- `js/pulse-tab.js` — Pulse tab & bootloader: Sector Rotation SVG (`1D`/`1W`/`1M`/`1Q`), persistent Flow Alert Rules, theme/navigation wiring
- `README.md` — Architecture, standalone Finnhub setup, strategies, and GitHub Pages guide

```
┌──────────────────────────────────────────────────────────────────────┐
│ Standalone GitHub Pages (index.html + js/*.js)                       │
│  1. Saved/Hash Finnhub Key ─► Direct Finnhub REST (/quote + /profile)│
│  2. Backup Fallback        ─► AI Studio Proxy (/api/market/quotes)   │
│  3. Offline / Quiet Retry  ─► Cached Snapshot + Calm Background Sync │
└──────────────────────────────┬───────────────────────────────────────┘
                               │ Recalculates & renders modules:
                               ▼
  markets-tab.js · bigmoney-tab.js · options-tab.js · strategy-tab.js · pulse-tab.js
```

---

## 2. Live Market Feed Setup (GitHub Pages & AI Studio)

### Direct Finnhub Sync on GitHub Pages (Zero Exposed Keys)

1. **Browser-Only Key Storage**: To keep your Finnhub API key out of public GitHub commits, click **Connect Finnhub Key** in the top bar on your GitHub Pages site to save your key locally in your browser. Once saved, live quotes pull directly from Finnhub (`finnhub.io`) with full CORS support.
2. **One-Click Bookmark Link**: After saving your key, click **Copy Auto-Load Bookmark Link** inside the popover. Opening that private `#finnhub_key=...` URL automatically saves the key in `localStorage` and immediately strips the token from the address bar.
3. **AI Studio Proxy Backup & Quiet Retries**: If no browser key is set or direct Finnhub hits a limit, `js/price-feed.js` automatically falls back to your AI Studio backend proxy (`/api/market/quotes`). Temporary failures retain cached quotes cleanly (`Cached (<time>) · Reconnecting quietly…`) and retry in the background.
4. **3-Year Weekly Historical Candles**: `js/price-feed.js` fetches aligned 3-year weekly adjusted-close prices (`/api/market/history`) stitched to live Finnhub spot quotes with a deterministic 3Y weekly baseline when offline.

### AI Studio Server Environment Variables (`.env.example`)

| Variable | Purpose | Details |
| --- | --- | --- |
| `FINNHUB_API_KEY` | Server-side Finnhub live quote feed | Powers `GET /api/market/quotes` |
| `GEMINI_API_KEY` | Powers **Gemini Strategy & Strike Advisor** | Required for `POST /api/gemini/backtest` (`gemini-4-hydrogen`) |
| `GITHUB_CLIENT_ID` & `GITHUB_CLIENT_SECRET` | GitHub OAuth popup login & repository commits | Callback URL: `<APP_URL>/auth/callback` |
| `APP_URL` | Public origin for OAuth redirect URI resolution | Matches dev or shared runtime URL |

---

## 3. Quantitative Strategies & Historical Backtesting ($100,000 Baseline)

- **Your Portfolio**: Custom holdings normalized to a **$100,000** starting portfolio baseline.
- **Cap-Weight (15)**: Allocates proportionally to live market capitalization (`capB / sum(capB)`).
- **Equal-Weight (15)**: Assigns an equal `6.67%` weight across all 15 tracked Mag7 and Semis names.
- **6M Momentum (Top 5)**: Concentrates `30% / 25% / 20% / 15% / 10%` into the top 5 leaders ranked by actual trailing 6-month (~26-week) historical price momentum.
- **Rebalance Digest**: Computes inverse-volatility risk-parity target bands capped per position and highlights Semis vs. Mag7 allocation drift.
- **Options Alpha Score (18–98)**: Combines institutional net flow, Put/Call skew demand, relative volume expansion, live session momentum, and dark-pool share across all 15 equities.
- **MoneyVest Greed Index (0–100)**: Blends live market breadth (advancers/15), average session momentum, and `SOXX vs SPY` relative risk appetite.

---

## 4. GitHub Pages Deployment & Repository Cleanup

1. Click **GitHub Publish** in the top bar and authenticate with your GitHub OAuth App.
2. **New Repository**: Creates a public repository and commits all 10 modular files to `main`, enabling GitHub Pages automatically.
3. **Existing Repository & Repo Cleanup Scanner**: Publish into the root or a subfolder, or scan the repository to remove legacy `app.js` monoliths, duplicate subfolder copies, and leftovers so only the clean 10-file modular layout remains.
4. **Offline Static ZIP**: Download the complete modular ZIP bundle anytime via **Download ZIP**.
