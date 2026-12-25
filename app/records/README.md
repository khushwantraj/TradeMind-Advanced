# TradeMind exchange records

Open TradeMind.html in a browser. Everything required for price lookup, historical filtering, exports and the dated constituent explorer is embedded. There are no portfolio projections, order assumptions, simulated trades or example profits. A historical signal is a condition evaluated on recorded closes. No account performance can be established without broker records.

## Later Nifty 200 files

Open Nifty 200 records and use Browse to switch between files, notices, symbol changes and file comparisons. There are nine later CSV captures through 17 December 2026, including eight archived downloads. The full time series remains incomplete. See Nifty200-guide.md. The price archive has a separate end date.

## Using the tools

Choose a symbol in the price tab. Specify the dates and add one or more conditions. Check history shows the sessions that met the conditions. Open the NSE link beside a session to audit the reported value. In the index tab, choose a published date and check that list against your filters. A security without sufficient EQ observations is unavailable. There is no forward filling of missing quotes or membership.

On the original computer, Start TradeMind.cmd in the Records folder starts a local Python server and the installed Qwen 2.5 1.5B Instruct model via llama.cpp. The model interprets topics and follow-ups. Only recorded observations, computed indicator values and predefined educational explanations are returned. Ambiguous language can still be misunderstood. Verify the displayed symbol, rule and date. The portable HTML uses local search without model inference.

## Provenance and limits

The quote view includes positive-volume EQ observations from daily NSE reports. The ticker list is the union of symbols in the archived constituent documents and the December 2026 list. The data begins in 2012 for historical indicator context and ends on 17 December 2026. Exchange archives can have gaps. Records are keyed by ticker, with no stitching of renamed securities. Original unadjusted prices can jump at corporate actions. Indicators restart after detected missing EQ records, known ISIN changes or daily price moves above 25%. Smaller events can remain undetected.

The 106 CNX 200 and Nifty 200 month-end reports from June 2013 through March 2022 identify membership only on each published date. Daily membership since 2013 remains unavailable. The reports contain 21,250 rows. All 21,211 EQ and 39 BE closes agree with their corresponding exchange reports. The BE checks are separate from the EQ-only signal history.

reports.csv lists exchange source locations and SHA-256 digests of the underlying CSVs. constituents.csv includes each monthly PDF name, download location and digest. Validation confirms consistency with the saved source records. It cannot certify the exchange records themselves or calendar completeness.

Monthly reports are available at https://www.niftyindices.com/reports/monthly-reports . Historical membership data services are described at https://www.niftyindices.com/offerings/data-subscription . Check the providers’ redistribution terms before sharing market records.

