# TradeMind walk-forward study

Open **Results/TradeMind walk-forward.html** offline. The default view is the six-year evaluation with five basis points of slippage per side. Use the controls to change rules, cost assumptions or evaluation period. Daily curves and individual trade records are supplied for the base case. Prices come from the saved NSE tape. Orders, charges, slippage and outcomes are modelled. Historical executions are unknown.

## Reproduce locally

From the WalkForward directory, using Node.js and Python 3.12 with their standard libraries, run these commands in order.

1. `node run.cjs` reads the hashed market and action files, recreates the stock list and writes all runs.
2. `node run.cjs --prefix` replays two shortened histories to check earlier decisions against the longer run.
3. `python check_study.py` checks price, accounting and timing details for the 143 base runs. It compares the walk-forward portfolio against ordinary equal weighting using the same sessions.
4. `python verify.py` compares with the 130 rows from the previous study and independently checks fold selection, sizing rules and normalized statistics.
5. Optionally run `python check_prices.py PATH_TO_EXCHANGE` on the research machine. The extra raw exchange extracts and original annual files are external to the ZIP. The earlier comparison output is included.
6. `python package.py` embeds the results and checks in a standalone dashboard and verifies the archive. The file manifest uses SHA-256. Comply with market data licensing terms before redistribution.

## Study design

This is a retrospective validation using previously examined dates. Training eligibility requires continuous history through 2019 and can favor survivors. The 30 stocks are drawn from the June 2013 CNX 200 snapshot, fixed at the training stage. This is not an index replication. There are no fabricated price points. Six recorded events suspend trading and two names retire. The book excludes dividends and cash interest. Costs use one [published delivery schedule](https://zerodha.com/charges/) across years. See protocol.json for exact assumptions and event links.

* Each variant starts with ₹10 lakh at each window boundary. The 2014–2019 and 2020–2025 windows each have three slippage settings. 2026 through 17 December has the base setting. The 327 runs comprise seven sets of 41 runs (one passive and eight policies for each of five strategies), plus two new policies per rule on four evaluation settings. The results are dependent comparisons on the same prices.
* Each stock's conditional distribution mixes its own and peer outcomes from equal-size reference trades with identical rule and cost settings. The reference includes skipped Kelly opportunities, excluding forced window-end exits. Outcomes become available at the close of exit. New orders fill no earlier than the next recorded close. A 20-trade and five-date minimum applies. The average is shrunk by 50%. The optimizer approximates expected log growth using the first two moments and trailing daily correlations.
* Adaptive Kelly gives the trailing 252-session distribution half of the mixture when eligible, including within-sample and between-sample variance. The expanding distribution already includes those recent trades. Volatility scaling uses the lower of one and the ratio of 252- to 63-session stock standard deviations. These parameters were selected as design assumptions.
* Beginning in 2020, the previous three complete calendar years of net daily results determine the best adaptive fraction for the coming year by annualized Sharpe. The candidate portfolios run continuously inside each study window. Smaller fractions win ties. If all scores are undefined, new capital stays in cash. New orders use the signal year's decision. Existing holdings continue. The expanding trade history persists across windows, while capital and positions reset.
* The equal-weight risk control adjusts its 10% slot using the selected candidate's historical volatility divided by ordinary equal-weight volatility. Zero denominator means zero allocation. The control follows the same schedule without stock-specific Kelly weights. Both methods respect available cash and a 20% position cap. Actual volatility may diverge. A separate retrospective diagnostic multiplies each annual arithmetic mean by the lower realized volatility divided by its own volatility. This is a statistic with no new orders, not an investable return series.

## Audit trail

**summary.csv** holds all portfolio runs. **comparison.csv** gives matched rows, with returns and volatility expressed as fractions. **folds.csv** records each yearly choice, dates, scores and sizing multiplier. **streams.csv** contains the underlying candidate and control returns. **reference.csv** contains completed learning samples. **weights.csv** records sizing for fixed Half, adaptive Half, walk-forward and risk-targeted equal. Read fraction and brake on Kelly rows and flat on risk-targeted rows. **equity.csv**, **yearly.csv** and **trades.csv** are the base records. **paired.csv** reports Kelly minus ordinary equal with approximate Newey–West intervals on annualized daily log differences, using 20 lags. **prices.csv**, **notices.csv** and **universe.csv** document sources, events and eligibility. Training-period performance is descriptive. No period is a guarantee of future results.
