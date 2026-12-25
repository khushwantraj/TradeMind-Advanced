# TradeMind Kelly

Open **Start TradeMind.cmd** in this folder for the full Windows app. Keep its console open while you use it. The launcher starts the included Qwen2.5 1.5B Instruct model locally, checks its file hash and opens the lab in your browser. The model can take a while to load or reply. Use the local address printed in the console if needed. Close the console to stop the service.

**TradeMind.html** also works directly. It has the same engine, charts and specific strategy commands. Free-form explanations and AI-generated ideas need the launcher. The portable ZIP excludes the model and runtime. The full installation uses the existing Python 3.12 installation. No account or broker connection is involved.

## A short walkthrough

1. Choose **Ask Inder** and wait for **Local AI ready**.
2. Type “Design a strategy for buying dips in an uptrend on TCS.” Inder proposes editable rules. Check the stocks, dates, exit rules, costs and sizing. A proposal is an idea to investigate, never a reported market observation.
3. Say “Run it”. For a direct test you can instead type “Backtest TCS and INFY from 2020 to 2024. Enter when RSI is below 30 and price is above the 200-day SMA. Hold for 10 trading days with half Kelly and ₹10 lakh.”
4. Ask “What if I hold for 20 days instead?”, then “Compare with the previous run” or “Compare sizing methods”. Use the **Compare** tab to change the holding period without changing other rules.
5. **Trades** shows the actual source closes used for each modelled trade. **Kelly** shows target weights. **Monthly** compounds daily changes in test equity. Use the export buttons for detailed CSVs. **Data & verification** opens the separate historical-records browser and membership archive.
6. Say “Explain Kelly in simple words” or “What was the worst trade?” Check the displayed interpretation after any edit. Short follow-ups reuse existing settings, including costs and exit rules. The preset selector replaces the entry and exit indicator rules. Risk settings remain until you change them.

The last eight runs stay in the open page. Up to fifteen input configurations are saved in local browser storage, subject to browser settings and the local address used. Set up a new chat with **New conversation**. This clears messages without resetting the strategy. No model response is used as a price, historical return, or fill. Inder can misread a request or explain something incorrectly. The tables, source files and explicit calculation rules take precedence.

## What the lab measures

Results describe a historical simulation. They are neither broker transactions nor forecasts. Long-only custom baskets can have 1 to 40 exchange symbols. Tests start no earlier than 1 January 2013. The last market session in this build is 17 December 2026. The available exchange archive includes earlier prices for warm-up. Actual coverage varies by stock. Whole-index Nifty 200 tests remain unavailable. A file captured on one date cannot prove daily membership. Selecting a basket today and testing it in the past can introduce selection and survivorship bias.

### Orders and accounting

- At a session close, evaluate all entry rules or any entry rule as selected. Indicators use observations available through that close. The model buys at the next recorded close using a budget determined at the signal. The number of shares is the largest whole number that fits that budget and available cash after costs. An exact closing fill is a modelling convention.
- One long position per symbol, no borrowing. New positions respect available slots. Cash and slots pending release from a sale are unavailable when orders are planned. Equal weight reserves an equal share of equity per permitted slot, up to the stock cap. Simultaneous ties use symbol order. Caps apply to new targets. Market movements can change actual weights.
- Exit on the next close after any exit signal or stop or target trigger, or exactly at the holding limit. A one-session hold is one close-to-close interval after entry. A stop cannot guarantee a sale at the trigger level. The last test close liquidates remaining positions. No opening order is scheduled for that close.
- Fees and slippage are user inputs in basis points charged separately on both entry and exit value. Both default to zero. The model excludes taxes unless incorporated in those inputs, as well as dividends, cash interest, liquidity constraints, intraday prices and market impact. Buy and hold spends equal budgets at the first close and sells at the last, applying identical costs.
- Published split and bonus ratios change the number of units on their ex-dates, including proportional fractional entitlements. Future actions are never applied to earlier signal prices. Known unresolved events, detected ISIN discontinuities, missing individual sessions or unexplained adjusted jumps above 25% can block a window. Corporate action classification is based on notice text. It can miss events. A missing market-wide session cannot be detected from one symbol alone.

### Kelly and statistics

**Completed strategy trades** is the default for new tests. An equal-weight reference follows the same basket, entry and exit rules, holding period and costs even when Kelly stays in cash. The app uses available prior history from 2013 and updates at each signal close. Only trades already closed at that point count. Forced end-of-test exits are excluded. The first allocation requires 20 closed trades across at least five exit dates.

For a stock with n completed trades, give its own returns weight n/(n+20) and the rest to trades from other stocks with the same setup. If only one stock has traded, use its history. Shrink the blended mean toward zero by 50% by default. Combine the net trade volatility with stock correlations from 252 daily returns. The solver uses a second-order approximation to log growth. Nonpositive estimated returns get zero new weight. Existing holdings stay fixed and the solver respects cash and position limits. Half and quarter Kelly scale new targets. These estimates cannot guarantee a profit or limit losses.

Choose **Stock returns · original model** to use the prior solver based on 252 daily returns. In Inder, try “Rerun with original Kelly” and “Rerun with strategy-specific Kelly”. In the full project, open **SignalStudy/Results/TradeMind validation.html** for the 30-stock comparison. That study uses a common trade schedule and itemized delivery charges. The interactive builder uses its own fee and slippage controls.

Drawdown is the worst fall from a running equity peak, starting at initial capital. Sharpe and Sortino use daily returns, 252 sessions per year and a zero hurdle. Sortino downside deviation includes zero contributions for positive days. Profit factor divides profitable trade P&L by the absolute losing P&L. Undefined ratios and CAGR for windows shorter than a year show a dash. Winners have positive net P&L. The best trade is a historical observation from the test, not a maximum possible profit.

### Adaptive Kelly and walk-forward testing

Run a strategy, open **Compare**, then select **Run walk-forward comparison**. You can also ask Inder to “Run walk-forward validation”. The comparison always uses closed strategy trades. Download the year-by-year choices and validation trades below the tables.

The first scored year needs three preceding calendar years of continuous history. Available observations since 2013 can be used before the chosen start. If the history is too short, the panel displays a later evaluation start or explains the missing coverage. Half the estimate uses outcomes from the last 252 sessions when at least 20 trades closed over five dates in that window. Above-normal 63-session volatility reduces new sizes. Each January, the strongest net Sharpe among adaptive quarter, half and full Kelly determines the next fraction. Undefined scores are skipped. No valid score means no new allocation.

The risk-targeted equal method adjusts its normal dollar budget using the prior three-year volatility ratio. A separate diagnostic scales annual arithmetic returns down to the lower realized risk after the test. Only the prior estimates influence order sizes. The builder applies your fee and slippage fields. For the fixed 30-stock study with itemized costs, see **WalkForward/Results/TradeMind walk-forward.html** in the full project.

## Data and reproducibility

- [Daily report URLs and hashes](records/reports.csv) accompany the saved prices. [Corporate action register](data/actions.csv) includes exact source descriptions and download hashes. Original yearly responses are stored under data/actYYYY. See [NSE corporate actions](https://data.nseindia.com/corporate-actions).
- The separate [Nifty 200 guide](records/Nifty200-guide.md) explains what the dated files and [NSE Indices releases](https://www.niftyindices.com/press-release) establish. The source archive is records/Nifty200-evidence.zip in the full installation.
- With Node.js and Python available, run **python prepare.py**, **node audit.cjs**, **node test.cjs**, then **node build.cjs** from the installation folder. The build checks the verified market file digest. The accounting tests use saved historical observations. Browser tests depend on the installed Chrome and Playwright runtime.
- [Model source](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) · [Kelly background](https://web.stanford.edu/~boyd/papers/kelly.html). Check data and software license terms before distributing the archive.

## Inder strategy drafts

Choose Ask Inder → Build a strategy. Supply NSE symbols, a buy rule, dates and a maximum hold across separate messages. Ask for a review, make changes, then choose Run draft or Edit in builder. Cancel leaves the active strategy unchanged. A fully specified direct backtest can still run immediately.

For a bearish RSI setup near resistance, choose RSI near resistance and send the proposed prompt. The starting draft uses the selected stocks, holding limit and costs. Prior RSI(14) uses sessions before the signal. Resistance uses the earlier closing highs. Run near requires a close at the prior high or strictly within the gap below it. Run breakout requires an upward cross. Both use a long entry at the following close. Review the fee and slippage assumptions before running. Custom tests exclude dividends.

The guided flow supports a limited set of daily rules and the specific RSI sequence. Use the builder to check complex inputs. The portable file supports draft commands offline. Launch Start TradeMind.cmd for local AI conversation.

## Multi-step strategies in Inder

Choose Try a multi-step strategy in Inder. Change the prompt and send it. The preview shows the exact grouped entry and exit logic, holding limit, capital and costs. Use Run draft to compare equal-weight sizing with quarter, half and full Kelly. If the draft has two thresholds, use a precise edit such as “Change entry 35 to 32”. The builder also accepts edits to the text of grouped conditions.

Use “buy when” before the entry and “exit when” before exit conditions. Set a holding limit in trading sessions. AND binds more tightly than OR. Parentheses override grouping. “A then within 10 sessions B” requires A at least once during the 10 sessions strictly preceding B. Multiple steps can be chained. “A for 3 consecutive sessions” includes the signal close. Entry, indicator exits and trailing stops execute at the next available session close in a continuous price history. The trailing stop tracks the highest split-adjusted close since entry. Absolute stops use the entry close. Neither guarantees execution at the threshold.

Available inputs include RSI, price and SMA or EMA pairs, MACD, bands, rate of change, relative volume, prior closing highs and lows and Nifty 50 or 200 TRI comparisons to an SMA. Use explicit parameters. Local AI can suggest an indicator for an unfamiliar qualitative clause. Check its proposed interpretation and all the displayed rules. The portable app uses the deterministic parser without the AI service. Short selling, options, intraday bars, missing membership data, order-book and news events are unavailable. Custom account dividends are excluded. A signal Kelly account may make very few trades if evidence is limited or the estimated edge is negative.
