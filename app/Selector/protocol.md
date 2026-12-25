# Monthly market selector

Predefined for this run. No threshold search. Earlier studies already looked at both periods. This is exploratory.

1. If 63-session Nifty 200 TRI volatility exceeds its trailing 252-session volatility, use four factors. Both are sample deviations of simple daily returns.
2. Otherwise when at least 60% or at most 40% of eligible basket stocks close above their split-adjusted 200-session mean, follow the breadth model. High breadth buys momentum and low breadth buys four factors.
3. Otherwise use the regime switch. Hold momentum when the Nifty 200 TRI exceeds its 200-session mean and four factors otherwise.

Compute at the previous close, trade the next monthly opening session at its close. Use the same decision for equal stock weighting and existing stock-level Kelly. The three policies ultimately choose between two sets of stock weights. Rebalance one account, including costs when switching. No added volatility scaling.

Use the two original windows and separate INR 1 million accounts. Primary 76 stocks at 5 bps per side plus delivery costs. Sensitivity 30 and 80 stocks and 0 and 10 bps. Compare monthly equal weighting and both total return indices over identical dates. Gross dividends stay in cash.
