# TradeMind signal-specific Kelly validation

Open **Results/TradeMind validation.html**. The charts and tables work offline. The study runs separately from the original app so the prior two-stock demo remains reproducible.

The main question is whether Half Kelly beats a fixed budget of 10% per position on the same opportunities. All five strategies use the same 30 stocks and ₹10 lakh starting balance. The Bollinger strategy was selected by training Sharpe. Quarter Kelly, Full Kelly and fixed 5% are secondary comparisons. See the report for the full rules, source links and limitations.

## Reproduce

Run the following from Research with Node and Python 3.12. No remote services or model are needed. The package includes the input market tape, action register and strategy engine. The research engine reuses the app’s indicator functions and the new signal-specific Kelly solver and supplies its own trade scheduling, event handling and cost accounting.

1. Run `node study.cjs` to create the study CSVs.
2. Run `node study.cjs --prefix` to compare decisions with shortened histories.
3. Run `python check_study.py` to check the main trade logs, daily drawdowns, year-end compounding, risk ratios, allocation dates and costs, and generate paired.csv.
4. Run **python check_signals.py** to compare prior controls and independently reconstruct the expanding trade history, net edge, dispersion and sample eligibility at every sizing decision.
5. The optional command `python check_prices.py PATH_TO_EXCHANGE` compares the input tape against the original locally archived NSE extracts. It also checks the annual action file hashes. These additional original files are external to the ZIP. The supplied Results/price-check.txt records this check from the research machine.
6. Run `python package.py` to rebuild the standalone report and archive.

## Files

- summary.csv contains all 130 runs. Each return, exposure and drawdown is a decimal fraction. A negative drawdown is measured from the previous peak.
- trades.csv contains base-case simulated orders, fill dates, gross prices, quantities, costs and net profit. Cash-only Kelly decisions do not create trades.
- equity.csv and yearly.csv contain daily and annual results at 5 bps per side. Each test window restarts with cash. Calendar years within it continue from the previous year.
- paired.csv shows the difference between Half Kelly and equal weight over the main 2020–2025 test. Differences are Kelly minus equal. Positive drawdown relief means a smaller loss. The confidence intervals concern annualized differences in daily log returns, not cumulative returns.
- weights.csv contains all signal-Kelly decisions, including zeros. The "from" date is the base close for 252 daily correlations. The "lastExit" date bounds the net return history used at the decision. Reference.csv provides the actual backtested equal-weight trade results for each rule and cost assumption. A weight is a fraction of total equity. Inputs are decimal fractions. Comparison.csv includes original versus signal-specific results for each of the 130 scenarios. The original study summary is preserved in prior-summary.csv.
- Each strategy has a separate expanding ledger. Only observations with exit date on or before the signal close are used. Equal-weight positions that Kelly itself would have declined are included to avoid a feedback loop. The equal reference trades use matching fees, whole shares, capital and slippage. An end-of-window liquidation cannot train the model. The 0 and 10 bps tests each recompute their own 2014–2019 reference trades. The 2026 check learns from both prior windows.
- The optimizer uses a second-order approximation to expected log growth, μᵀw − ½wᵀ(Σ + μμᵀ)w. The mean is the 50% shrunk, stock-and-peer pooled net trade return, and the diagonal standard deviations are from that same mixture before shrinkage. The off-diagonal dependence is estimated from 252 daily stock returns. The history minimum is 20 trades with at least five distinct exit dates in the same strategy. If the stock has n observations and peers exist, the local share is n/(n+20), with the rest coming from those peers. These choices were fixed before rerunning and have no claim to optimality. The solver uses projected gradient ascent, prohibits negative or leveraged exposure and freezes existing positions. The quadratic approximation can differ from exact expected log growth, particularly for large returns. The correlation input is a proxy for dependence of trade returns, not direct evidence of synchronized trade outcomes.
- universe.csv logs all June 2013 candidates, their eligibility and training-era activity rank. notices.csv links to notices used to suspend entries before major events. prices.csv lists the corresponding daily exchange URLs and SHA-256 digests. The protocol and full numerical results are also in JSON.

## Interpretation

This is a retrospective, cost-adjusted historical simulation. Actual prices are observed, whereas trades, fees and execution are modelled. The original data and price checks cannot certify completeness of exchange calendars, actions or executable fills. Dividends and interest are excluded. Apply the publishers’ market-data terms before redistribution.

The 2014–2019 training filter requires continuous data through 2019, so training results can be biased toward surviving companies. The original 30 remain in the universe during the test, subject to announced corporate actions. The test is a fixed-basket study, not a daily Nifty 200 backtest. This is a rerun on previously examined data. Position estimates use completed same-rule trades. Changes versus the original model reflect both the estimator and the optimizer. The benchmark is a buy-and-hold basket with cash exits for interruptions. Do not interpret any result as a forecast.

