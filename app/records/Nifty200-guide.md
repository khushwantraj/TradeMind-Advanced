# Nifty 200 records from April 2022 through 17 December 2026

## Which file should I use?

- **Nifty200-files.csv** contains the complete contents of each downloaded constituent list, including ISIN, series and the original industry and company names. Use the UTC capture timestamp to select one file. Eight captures come from the Internet Archive’s copies of the official NSE or NSE Indices CSV. The 17 December download was identical on both publishers’ websites. A capture records what the file contained when downloaded. It does not certify a particular market close. Live URLs can change.
- **Nifty200-notices.csv** contains proposed actions with stated effective dates, publication dates, links and PDF hashes. Filter out rows marked Revoked. One March 2024 addition and two September 2024 actions were revoked. Their corrections link to the later notices. Other rows describe announcements. An effective date in a notice alone cannot establish actual execution, particularly for conditional spin-off removals.
- **Nifty200-symbols.csv** distinguishes exchange symbol changes used in the reconciliation from additions and removals.
- **Nifty200-checks.csv** compares consecutive source files by symbol. Starting with the March 2022 month-end list, apply the non-revoked changes and symbol changes after each capture date up to and including the next capture date, compare to that file, then restart at the observed list. The check only compares symbols. It cannot verify the exact timing between files, changes that cancel out, or industry, series, prices, ISIN changes and weights.

## Limits

There is no complete published list here for April 2022. The first relevant notice located was published on 5 April for a change effective on 4 May. The first recovered file after March 2022 was captured on 3 August 2023. Dates without a file remain unavailable as complete lists. No daily or month-end lists were filled in.

An exchange code beginning with DUMMY denotes an index entry for a corporate action. It is preserved verbatim, never valued or used as a stock quote. The July 2023 inclusion notice names the company. Its DUMMYREL code comes from the August files. For reconciliation only, paired spin-off codes link the temporary entry with the security named in the exclusion notice. The data does not assign a date for a code transition. Some files contain 201 entries. Do not force the total to 200.

## Evidence and reproducibility

The separate evidence ZIP includes dated original CSVs, the March 2022 source archive, the 30 supporting PDFs, archived copies, checksums and extraction scripts. The saved NSE Indices press library is in evidence/pr. Among the notices screened, two links returned HTML instead of a PDF. Their titles concern SME Emerge and Nifty IPO. The public archive does not guarantee that every historical change was found.

The archived raw payloads match their CDX digests. CSV hashes refer to decompressed bytes. PDF hashes refer to the downloaded documents. Run python export200.py from the extracted directory to recheck the saved files and regenerate the tables using the included extracted text. Only publish or redistribute material if the source terms permit it.

[Press releases](https://www.niftyindices.com/press-release) · [Nifty 200](https://www.niftyindices.com/indices/equity/broad-based-indices/nifty-200) · [Historical data services](https://www.niftyindices.com/offerings/data-subscription)

