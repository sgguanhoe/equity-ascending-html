# Equity Ascending — Mag7, Semis & Smart Money Flow

Live institutional equity, options flow, and quantitative strategy backtesting terminal tracking 15 flagship **Magnificent 7 & Semiconductor** equities (`AAPL`, `NVDA`, `MSFT`, `GOOGL`, `AMZN`, `META`, `TSLA`, `TSM`, `AVGO`, `ASML`, `AMD`, `QCOM`, `ARM`, `MU`, `MRVL`) plus `SPY`, `QQQ`, and `SOXX` benchmarks.

---

## 1. Architecture & Modular File Breakdown

Each tab and data concern in the GitHub Pages static build lives in its own focused file so debugging or customizing a single section is fast and clean:

- `index.html` — Semantic HTML5 shell loading `styles.css` and the ordered `js/*.js` modules
- `styles.css` — Responsive dual Light/Dark theme stylesheet with `tabular-nums` monospace alignment
- `js/market-data.js` — Baseline equities (15 stocks), ETF benchmarks, Big Money 6 trackers, sweeps, dark pool ledger, and shared `window.EquityAscending` state helpers
- `js/price-feed.js` — **Dedicated Price & History Collection module**: Automatic live quote & 3Y weekly candle syncing via the AI Studio backend (`/api/market/quotes` + `/api/market/history`) with browser `localStorage` caching and 15s/20s/30s/Off polling (zero visitor key prompts)
- `js/markets-tab.js` — Markets tab: MoneyVest Greed Index, Market-Cap Treemap Heatmap, Watchlist Tape & 7D sparklines
- `js/bigmoney-tab.js` — Big Money tab: Nancy Pelosi + Coatue, Duquesne, Berkshire, Tiger Global, Bridgewater + Dark Pool ledger + Clone to Backtest
- `js/options-tab.js` — Options & Chain tabs: 15-Stock Alpha Score & IV Rank screener, Unusual Sweeps, Call/Put splits, and Spot-Centered Option Chain Ladder
- `js/strategy-tab.js` — **Dedicated Strategy & Backtest module**: 3 sub-tabs (**Strategy Matrix** YTD & 3Y comparison on a $100,000 baseline, **Portfolio PnL** real weekly historical chart & weight editor, and **Rebalance & AI** digest + Gemini Advisor)
- `js/pulse-tab.js` — Pulse tab & bootloader: Sector Rotation SVG (`1D`/`1W`/`1M`/`1Q`), persistent Flow Alert Rules, theme/navigation wiring
- `README.md` — Architecture, automatic Finnhub setup, strategies, and GitHub Pages guide

```
┌──────────────────────────────────────────────────────────────────────┐
│ Standalone GitHub Pages (index.html + js/*.js)                       │
│  1. js/price-feed.js → AI Studio Backend (/api/market/quotes &       │
│                        /api/market/history) — Zero Key Prompts       │
│  2. Offline Fallback → Browser Cache → Calibrated Baseline Snapshot  │
└──────────────────────────────┬───────────────────────────────────────┘
                               │ Recalculates & renders modules:
                               ▼
  markets-tab.js · bigmoney-tab.js · options-tab.js · strategy-tab.js · pulse-tab.js
```

---

## 2. Automatic Market Feed & AI Studio Backend Setup

### Zero-Prompt Automatic Sync on GitHub Pages

1. **Automatic Finnhub Proxy**: Visitors never need to enter an API key. `js/price-feed.js` automatically pulls live Finnhub quotes from your AI Studio Shared App backend (`/api/market/quotes`), where `FINNHUB_API_KEY` is secured server-side.
2. **Real 3-Year Historical Weekly Candles**: `js/price-feed.js` also fetches aligned 3-year weekly adjusted-close prices (`/api/market/history`) stitched to live Finnhub spot quotes so **YTD**, **1Y**, and **3Y** PnL charts and $100,000 strategy gains reflect actual historical market performance.
3. **Resilient Caching**: Both server (15s quote / 6h history TTL) and browser (`localStorage`) retain snapshots so 15s / 20s / 30s auto-refresh and manual Refresh never blank out charts.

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
