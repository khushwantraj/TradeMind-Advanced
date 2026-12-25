# TradeMind monthly tests

Keep the Timing engine, periods, starting balances, sizing, baskets, costs and benchmark conventions. Primary 76 stocks at 5 bps each side. Both windows have been examined before. No tuning or invented prices.

Breadth is the share of monthly core stocks closing above their 200-session mean, adjusted to current share units for splits and bonuses. Require complete observations. Use momentum above 50%, four factors below and equal on ties. Compare with standalone and fixed equal mix.

Confidence allocates the historical fraction of months momentum beat four factors in continuous equal-sized shadow portfolios. Use completed month returns through the signal close only. Count ties as half. Start equal, with one prior win for each to damp small samples. Test pooled and conditional on the breadth state at the start of those prior months. Carry history into 2026.

Cross each with ordinary sizing and Kelly, with and without a volatility cap. Multiply stock targets by the lesser of one and 15% divided by the annualized sample standard deviation of the last 63 Nifty 200 TRI daily returns. Leave remainder idle. Execute next close. The combined rule uses breadth-conditioned confidence and this cap.
