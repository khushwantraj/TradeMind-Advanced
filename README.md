# TradeMind Advanced

[**Open the public website**](https://khushwantraj.github.io/TradeMind-Advanced/) · [**Run a custom backtest**](https://khushwantraj.github.io/TradeMind-Advanced/lab.html)

TradeMind Advanced is an Indian equity research application for comparing rule-based portfolio strategies and Kelly position sizing. The website works without a login or installation.

## Explore the research

Select a strategy, period, basket and slippage estimate. The site reads saved aggregate backtests. It displays cumulative returns, balances, worst drawdowns and comparisons against monthly equal weighting, Nifty 50 TRI and Nifty 200 TRI. The 76-stock tests at 5 bps include month-end balance charts.

The selector uses volatility, market breadth and trend to choose between momentum and four-factor portfolios. See the [selector protocol](app/Selector/protocol.md), [breadth study](app/Breadth/protocol.md) and [forward evaluation plan](app/FrozenV1/forward.md). The broader basket contains survivorship bias. The separate 18-month check omits 10 months with data problems. None of these retrospective tests establishes future performance.

## Run your own strategy

1. Open the strategy lab. Select a CSV with Date, Symbol, Close and Volume. Use YYYY-MM-DD dates, INR prices adjusted for splits and bonuses, positive volume and a shared daily calendar. Include a warm-up period and select the desired start date. Check the data and market calendar yourself.
2. Choose Ask Inder and try the multi-step example. You can also use the visual rule editor. Set the fees, slippage, capital and holding limit.
3. Review the rules before running. Compare equal weighting against quarter, half and full Kelly, inspect individual trades, and export the results.

The CSV is processed in the browser. The static website supports Inder's rule parser and strategy prompts. Free-form language-model interpretation requires the separate local AI service. The custom lab does not fetch stock prices, include dividends, or send orders. It needs a supplied history to calculate results. Market index signals and research basket replays require the original data environment.

## Run the public app locally

With Python 3 installed, run `python -m http.server 8080 --bind 127.0.0.1 --directory docs` from the project root. Visit http://127.0.0.1:8080/. Run `python build.py` to regenerate the Pages files from the browser engine and website source.

- [site](site) contains the public dashboard, file importer and saved aggregate research. Returns are stored as fractions. Each research configuration contains net return, worst drawdown, final rupee balance, monthly equal-weight return, Nifty 50 TRI return and Nifty 200 TRI return in that order.
- [app](app) contains the original desktop engine, strategy parser, Inder service, pricing and research scripts. The desktop README describes the original installation. The research scripts depend on separate local data and are provided for methodology review.
- [docs](docs) is the deployed GitHub Pages build. Rebuild it after changing the source.

## Sources and scope

Historical studies used [NSE reports](https://www.nseindia.com/all-reports), company filings, corporate action histories and [NSE Indices](https://www.niftyindices.com/reports/historical-data). The public repository excludes raw market archives, licensed records, the local model, machine-specific files and third-party runtime binaries. No price series is generated to fill missing observations.

Educational software. Backtests model trades and costs. They are not brokerage statements or investment advice.

