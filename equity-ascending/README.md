# Equity Ascending — Mag7, Semis & Smart Money Flow

Live institutional equity, options flow, and quantitative strategy backtesting terminal tracking 15 flagship **Magnificent 7 & Semiconductor** equities (`AAPL`, `NVDA`, `MSFT`, `GOOGL`, `AMZN`, `META`, `TSLA`, `TSM`, `AVGO`, `ASML`, `AMD`, `QCOM`, `ARM`, `MU`, `MRVL`) plus `SPY`, `QQQ`, and `SOXX` benchmarks.

---

## 1. Architecture Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│ Equity Ascending Frontend (React SPA / Static GitHub Pages Build)    │
│ • Markets (MoneyVest Greed Index, Cap Treemap, Watchlist Sparklines) │
│ • Big Money (Pelosi, Coatue, Duquesne, Berkshire, Tiger, Bridgewater)│
│ • Options (15-Stock Alpha Screener) & Live Option Chain Ladder       │
│ • Backtest (3-Strategy Matrix, Rebalance Digest, Gemini Advisor)     │
│ • Pulse (Sector Rotation SVG & Local Flow Alert Threshold Rules)     │
└──────────────────────────────┬───────────────────────────────────────┘
                               │ 15s / 20s / 30s Visibility-Aware Poll
                               ▼
┌──────────────────────────────────────────────────────────────────────┐
│ Express Proxy Server (Port 3000)                                     │
│ • GET /api/market/quotes  → Finnhub Live Quotes + 15s Server Cache   │
│ • POST /api/gemini/backtest → @google/genai (gemini-4-hydrogen)      │
│ • /api/github/* → OAuth Popup + Additive Git Tree Publish & Restore  │
└──────────────────────────────────────────────────────────────────────┘
```

### Key Static Bundle Files

- `index.html` — Semantic HTML5 entry point (zero Apple PWA manifest or service worker clutter)
- `styles.css` — Responsive dual Light/Dark theme stylesheet with `tabular-nums` monospace alignment
- `app.js` — Vanilla JS Finnhub quote poller, `localStorage` cache, Treemap, Options Alpha Screener, Option Chain, 3-Strategy Backtest engine, and Gemini chat client
- `README.md` — Setup, strategy formulas, and GitHub Pages publishing guide

---

## 2. Finnhub, Gemini & GitHub Setup

All API keys remain strictly server-side in environment variables—never hardcoded in browser JavaScript or published static bundles.

### Required & Optional Environment Variables (`.env.example`)

| Variable | Purpose | Details |
| --- | --- | --- |
| `FINNHUB_API_KEY` | Live equity quotes & company market-cap profiles | Sole market feed for `GET /api/market/quotes` |
| `GEMINI_API_KEY` | Powers **Gemini Strategy & Strike Advisor** | Required for `POST /api/gemini/backtest` (`gemini-4-hydrogen`) |
| `GITHUB_CLIENT_ID` & `GITHUB_CLIENT_SECRET` | GitHub OAuth popup login & repository commits | Callback URL: `<APP_URL>/auth/callback` |
| `APP_URL` | Public origin for OAuth redirect URI resolution | Matches dev or shared runtime URL |

### Live Market Quote Engine & Resilience

1. **Finnhub Live Feed**: Batches stale ticker quotes and company market-cap profiles via Finnhub with a 15-second server TTL cache.
2. **Server & Browser Cache**: If Finnhub hits a temporary rate limit, the server returns the latest cached snapshot and the browser preserves `localStorage` quotes seamlessly.
3. **Configurable Polling Cadence**: Supports manual **Refresh** and visibility-aware **15s / 20s / 30s / Off** auto-refresh intervals.

---

## 3. Quantitative Strategies & Signal Formulas

### Backtest 3-Strategy Comparison Matrix

- **Cap-Weight (15)**: Allocates proportionally to live market capitalization (`capB / sum(capB)`).
- **Equal-Weight (15)**: Assigns an equal `6.67%` weight across all 15 tracked Mag7 and Semis names to reduce mega-cap concentration.
- **Momentum (Top 5)**: Concentrates `30% / 25% / 20% / 15% / 10%` into the top 5 session return leaders, recalculated dynamically on every live quote refresh.
- **Rebalance Digest**: Computes inverse-volatility risk-parity target weights capped per position, highlights Semis vs. Mag7 allocation drift, and offers 1-click **Apply Target**.

### Options Alpha Score, Chain & Greed Index

- **Options Alpha Score (18–98)**: Combines institutional net flow, Put/Call skew demand, relative volume expansion, live session momentum, and dark-pool share across all 15 equities.
- **Option Chain Ladder**: Centers strikes dynamically around live spot (`$1` to `$15` increments by price tier), calculates intrinsic/time value midpoints, implied volatility skew, approximate Delta, Open Interest, **Max Pain**, and **Net Gamma** regime.
- **MoneyVest Greed Index (0–100)**: Blends live market breadth (advancers/15), average session momentum, and `SOXX vs SPY` relative risk appetite.

---

## 4. GitHub Pages Deployment

1. Click **GitHub Publish** in the top bar and authenticate with your GitHub OAuth App.
2. **New Repository**: Creates a public repository and commits `index.html`, `styles.css`, `app.js`, and `README.md` to `main`, enabling GitHub Pages automatically.
3. **Existing Repository (Safe Additive Mode)**: Publishes into a configurable subfolder (default `/equity-ascending/`) so your root `index.html` and existing files remain untouched.
4. **Commit History Recovery & In-Place Root Upgrade**: Inspect commit trees, auto-detect snapshots right before any earlier overwrite, restore original repository files, or upgrade root files in place while preserving existing sibling page links.
5. **Offline Static ZIP**: Download the complete 4-file static bundle anytime via **Download Static ZIP**.
