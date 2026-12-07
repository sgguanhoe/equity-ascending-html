# Equity Ascending — Mag7, Semis & Smart Money Flow

Live institutional equity, options flow, and quantitative strategy backtesting terminal tracking 15 flagship **Magnificent 7 & Semiconductor** equities (`AAPL`, `NVDA`, `MSFT`, `GOOGL`, `AMZN`, `META`, `TSLA`, `TSM`, `AVGO`, `ASML`, `AMD`, `QCOM`, `ARM`, `MU`, `MRVL`) plus `SPY`, `QQQ`, and `SOXX` benchmarks.

---

## 1. Architecture & Modular File Breakdown

Each tab and data concern in the GitHub Pages static build lives in its own focused file so debugging or customizing a single section is fast and clean:

- `index.html` — Semantic HTML5 shell loading `styles.css` and the ordered `js/*.js` modules
- `styles.css` — Responsive dual Light/Dark theme stylesheet with `tabular-nums` monospace alignment
- `js/market-data.js` — Baseline equities (15 stocks), ETF benchmarks, Big Money 6 trackers, sweeps, dark pool ledger, and shared `window.EquityAscending` state helpers
- `js/price-feed.js` — **Dedicated Price Collection module**: Finnhub Direct API primary (on GitHub Pages) -> AI Studio Shared App backup proxy -> browser `localStorage` cache + 15s/20s/30s/Off polling
- `js/markets-tab.js` — Markets tab: MoneyVest Greed Index, Market-Cap Treemap Heatmap, Watchlist Tape & 7D sparklines
- `js/bigmoney-tab.js` — Big Money tab: Nancy Pelosi + Coatue, Duquesne, Berkshire, Tiger Global, Bridgewater + Dark Pool ledger + Clone to Backtest
- `js/options-tab.js` — Options & Chain tabs: 15-Stock Alpha Score & IV Rank screener, Unusual Sweeps, Call/Put splits, and Spot-Centered Option Chain Ladder
- `js/strategy-tab.js` — **Dedicated Strategy & Backtest module**: Portfolio builder, Rebalance Digest, 3-Strategy Comparison Matrix (`Cap-Weight` vs `Equal-Weight` vs `Momentum`), and Gemini Strategy Advisor
- `js/pulse-tab.js` — Pulse tab & bootloader: Sector Rotation SVG (`1D`/`1W`/`1M`/`1Q`), persistent Flow Alert Rules, theme/navigation wiring
- `README.md` — Architecture, Finnhub setup, strategies, and GitHub Pages guide

```
┌──────────────────────────────────────────────────────────────────────┐
│ Standalone GitHub Pages (index.html + js/*.js)                       │
│  1. js/price-feed.js → Finnhub Direct API (browser localStorage key) │
│  2. Automatic Backup → AI Studio Shared App (/api/market/quotes)     │
│  3. Offline Fallback → Browser Cache → Baseline Snapshot             │
└──────────────────────────────┬───────────────────────────────────────┘
                               │ Recalculates & renders modules:
                               ▼
  markets-tab.js · bigmoney-tab.js · options-tab.js · strategy-tab.js · pulse-tab.js
```

---

## 2. Finnhub Direct, AI Studio Backup & GitHub Setup

### Standalone GitHub Pages (Finnhub Direct Primary + AI Studio Backup)

1. **Finnhub Direct Primary**: On `*.github.io`, click **Set Finnhub Key** in the sync bar (or open `https://your-site.github.io/#finnhub_key=YOUR_KEY`). Your token is saved strictly in your browser's `localStorage` (never committed to GitHub) and `js/price-feed.js` pulls live quotes directly from `finnhub.io/api/v1/quote`.
2. **AI Studio Shared App Backup**: If no browser Finnhub token is saved—or if a direct Finnhub request fails or hits a rate limit—`js/price-feed.js` automatically fails over to your AI Studio Shared App `/api/market/quotes` backend (`FINNHUB_API_KEY` held securely server-side).
3. **Resilient Caching**: Both server (15s TTL) and browser (`localStorage`) retain the latest quotes so 15s / 20s / 30s auto-refresh and manual Refresh never blank out charts.

### AI Studio Server Environment Variables (`.env.example`)

| Variable | Purpose | Details |
| --- | --- | --- |
| `FINNHUB_API_KEY` | Server-side Finnhub backup & AI Studio live quotes | Powers `GET /api/market/quotes` |
| `GEMINI_API_KEY` | Powers **Gemini Strategy & Strike Advisor** | Required for `POST /api/gemini/backtest` (`gemini-4-hydrogen`) |
| `GITHUB_CLIENT_ID` & `GITHUB_CLIENT_SECRET` | GitHub OAuth popup login & repository commits | Callback URL: `<APP_URL>/auth/callback` |
| `APP_URL` | Public origin for OAuth redirect URI resolution | Matches dev or shared runtime URL |

---

## 3. Quantitative Strategies & Signal Formulas

- **Cap-Weight (15)**: Allocates proportionally to live market capitalization (`capB / sum(capB)`).
- **Equal-Weight (15)**: Assigns an equal `6.67%` weight across all 15 tracked Mag7 and Semis names.
- **Momentum (Top 5)**: Concentrates `30% / 25% / 20% / 15% / 10%` into the top 5 session return leaders, recalculated dynamically on every quote update.
- **Rebalance Digest**: Computes inverse-volatility risk-parity target weights capped per position and highlights Semis vs. Mag7 allocation drift.
- **Options Alpha Score (18–98)**: Combines institutional net flow, Put/Call skew demand, relative volume expansion, live session momentum, and dark-pool share across all 15 equities.
- **MoneyVest Greed Index (0–100)**: Blends live market breadth (advancers/15), average session momentum, and `SOXX vs SPY` relative risk appetite.

---

## 4. GitHub Pages Deployment

1. Click **GitHub Publish** in the top bar and authenticate with your GitHub OAuth App.
2. **New Repository**: Creates a public repository and commits all 10 modular files to `main`, enabling GitHub Pages automatically.
3. **Existing Repository (Safe Additive Mode)**: Publishes into a configurable subfolder (default `/equity-ascending/`) so your root `index.html` and existing files remain untouched.
4. **Commit History Recovery & In-Place Root Upgrade**: Inspect commit trees, auto-detect snapshots right before any earlier overwrite, restore original repository files, or upgrade root files in place while preserving existing sibling page links.
5. **Offline Static ZIP**: Download the complete modular ZIP bundle anytime via **Download ZIP**.
