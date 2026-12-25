# TradeMind Kelly validation

Open **Results/TradeMind validation.html**. The charts and tables work offline. The study runs separately from the original app so the prior two-stock demo remains reproducible.

The main question is whether Half Kelly beats a fixed budget of 10% per position on the same opportunities. All five strategies use the same 30 stocks and ₹10 lakh starting balance. The Bollinger strategy was selected by training Sharpe. Quarter Kelly, Full Kelly and fixed 5% are secondary comparisons. See the report for the full rules, source links and limitations.

## Reproduce

Run the following from Research with Node and Python 3.12. No remote services or model are needed. The package includes the input market tape, action register and strategy engine. The research engine reuses the app’s signal and Kelly functions and supplies its own trade scheduling, event handling and cost accounting.

1. Run `node study.cjs` to create the study CSVs.
2. Run `node study.cjs --prefix` to compare decisions with shortened histories.
3. Run `python check_study.py` to check the main trade logs, daily drawdowns, year-end compounding, risk ratios, allocation dates and costs, and generate paired.csv.
4. The optional command `python check_prices.py PATH_TO_EXCHANGE` compares the input tape against the original locally archived NSE extracts. It also checks the annual action file hashes. These additional original files are external to the ZIP. The supplied Results/price-check.txt records this check from the research machine.
5. Run `python package.py` to rebuild the standalone report and archive.

## Files

- summary.csv contains all 130 runs. Each return, exposure and drawdown is a decimal fraction. A negative drawdown is measured from the previous peak.
- trades.csv contains base-case simulated orders, fill dates, gross prices, quantities, costs and net profit. Cash-only Kelly decisions do not create trades.
- equity.csv and yearly.csv contain daily and annual results at 5 bps per side. Each test window restarts with cash. Calendar years within it continue from the previous year.
- paired.csv shows the difference between Half Kelly and equal weight over the main 2020–2025 test. Differences are Kelly minus equal. Positive drawdown relief means a smaller loss. The confidence intervals concern annualized differences in daily log returns, not cumulative returns.
- weights.csv lists Half Kelly targets for each scheduled test opportunity including zero weights. The calculation uses synchronized daily price returns through the signal close. A weight is a fraction of total equity. The "from" date is the base close before 252 daily changes.
- universe.csv logs all June 2013 candidates, their eligibility and training-era activity rank. notices.csv links to notices used to suspend entries before major events. prices.csv lists the corresponding daily exchange URLs and SHA-256 digests. The protocol and full numerical results are also in JSON.

## Interpretation

This is a retrospective, cost-adjusted historical simulation. Actual prices are observed, whereas trades, fees and execution are modelled. The original data and price checks cannot certify completeness of exchange calendars, actions or executable fills. Dividends and interest are excluded. Apply the publishers’ market-data terms before redistribution.

The 2014–2019 training filter requires continuous data through 2019, so training results can be biased toward surviving companies. The original 30 remain in the universe during the test, subject to announced corporate actions. The test is a fixed-basket study, not a daily Nifty 200 backtest. The allocation estimates use past stock returns and do not learn each signal's conditional return distribution. The benchmark is a buy-and-hold basket with cash exits for interruptions. Do not interpret any result as a forecast.

