from verify import *
from html import escape
a=['''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Frozen selector v1</title><style>body{font:16px/1.55 system-ui;color:#142548;max-width:1040px;margin:4% auto;padding:0 18px}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}td,th{padding:9px;text-align:right;border-bottom:1px solid #dae0eb}td:first-child,th:first-child{text-align:left}th{background:#eef3fc}section{overflow:auto}.win{color:#00634c;background:#e2f8ee;font-weight:bold}small{color:#485b79}summary{cursor:pointer;padding:12px;background:#edf3fd}h1{line-height:1.15}</style><small>TRADEMIND &nbsp; / &nbsp; FROZEN SELECTOR V1 &nbsp; / &nbsp; 23 DEC 2026</small>
<h1>Historical membership check</h1>
<p>18 independent months passed the data checks. Each starts at ₹10 lakh and closes all positions on the last session. The average gives every tested month equal weight. Ten excluded months include March 2020, so these averages cannot describe a continuous investment or a forward test.</p>
<section><table><tr><th>Portfolio<th>Mean monthly return<th>Median<th>Beat all three</tr>''']
keys=['equal','kelly','monthly','tri50','tri200']
for k,label in zip(keys,['No Kelly','Kelly','Monthly equal weighting','Nifty 50 TRI','Nifty 200 TRI']):
 v=[float(x[k]) for x in r]
 wins=sum(float(x[k])>max(float(x[z]) for z in keys[2:]) for x in r)
 a.append(f'<tr><td>{label}<td>{statistics.mean(v):.2%}<td>{statistics.median(v):.2%}<td>{str(wins)+" / "+str(len(r)) if k in keys[:2] else "—"}</tr>')
a.append('''</table></section><h2>Results by month</h2><p>Green returns beat all three benchmarks. Each dated Nifty 200 report supplies the starting universe. EQ eligibility uses prior history and corporate actions. The factor strategy ranks only companies with usable annual filings.</p><section><table><tr><th>Month<th>Eligible<th>Signal<th>No Kelly<th>Kelly<th>Equal basket<th>50 TRI<th>200 TRI</tr>''')
for x in r:
 a.append(f"<tr><td>{x['start'][:7]}<td>{x['eligible']}<td>{x['policy']}")
 for k in keys:
  win='win' if float(x[k])>max(float(x[z]) for z in keys[2:]) else ''
  a.append(f'<td class="{win}">{float(x[k]):.2%}')
 a.append('</tr>')
a.append('</table></section><p>Trading costs include 5 bps slippage per side and estimated delivery charges. Gross stock dividends stay in cash. TRI reinvests dividends.</p><details><summary>Excluded months and affected securities</summary>')
for x in cov:
 if x['blocked']:a.append('<p>'+x['start'][:7]+' · '+escape(x['blocked'])+'</p>')
a.append('</details><h2>Forward test</h2><p>First signal scheduled by the protocol for the final December 2026 close. No forward observations yet. See <a href="forward.md">fixed protocol</a> and <a href="manifest.json">checksums</a>.</p><h2>Inder · separate 12-year strategy tests</h2><p>TCS and INFY, 17 Dec 2014 to 17 Dec 2026. Long only. RSI(14) below 30 during the prior 20 sessions and price below its 200-day SMA at entry signal. Buy next close and hold up to 10 sessions. Assumed 11 bps fees and 5 bps slippage each side. Dividends excluded.</p>')
for label,z in zip(['Within 2% below resistance','Cross above resistance'],json.load(open('inder.json',encoding='utf8'))):
 a.append('<details><summary>'+label+'</summary>')
 for x in z['metrics'][:4]:a.append(f"<p>{x['policy']} · {x['count']} trades · {x['ret']:.2%} cumulative return · {x['draw']:.2%} drawdown</p>")
 a.append('</details>')
Path('Report.html').write_text(''.join(a),encoding='utf8')

