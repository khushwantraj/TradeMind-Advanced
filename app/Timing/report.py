import csv,os
from pathlib import Path
os.chdir(Path(__file__).parent)
r=list(csv.DictReader(open('results.csv')))
names={'Momentum':'Momentum','Four':'Four factors','Leader':'126-session leader','Trend':'200-day trend switch','Tilt':'Two-thirds to leader'}
out=['''<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>TradeMind | Timing study</title>
<style>body{max-width:930px;margin:4% auto;padding:1rem;color:#112448;font:16px/1.5 system-ui}summary{cursor:pointer;padding:12px;background:#edf4ff;margin:10px 0;font-weight:bold}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}td,th{padding:8px;text-align:right;border-bottom:1px solid #dde5ee}td:first-child,th:first-child{text-align:left}.win{background:#cef5e9;color:#064634;font-weight:bold}section{overflow:auto}small{color:#456}h1{line-height:1.1}</style>
<small>TRADEMIND KELLY &nbsp; / &nbsp; HISTORICAL RESEARCH</small><h1>When did switching pay off?</h1>
<p>On 76 stocks at 5 bps per side, four factors with Kelly led in 2020–25. The 200-day switch with Kelly led in 2026 through 17 December. Neither beat all three benchmarks in both periods.</p>
<p>The trend switch holds momentum above the Nifty 200 TRI 200-session average and four factors otherwise. The leader rule follows the better trailing 126-session portfolio without Kelly. It starts 50/50 until ready. The two-thirds version keeps one-third in the other strategy.</p>
<p>Half exposure means halving stock targets below the moving average and leaving the balance in cash. Signals use the previous close. Orders use the next close. Each window starts at ₹10 lakh. Green returns beat all three benchmarks. Drawdown measures the worst decline from a previous peak.</p>
<p>Both periods had already been examined. The 76-stock screen favors survivors. The 80-stock test adds four exits. The 30-stock cohort was selected before 2020. Costs are estimates. Stock portfolios hold gross dividends separately while TRI reinvests them.</p>''']
for b in ['76','30','80']:
 for s in ['5','0','10']:
  out.append(f'<details {"open" if b=="76" and s=="5" else ""}><summary>{b} stocks · {s} bps slippage per side</summary>')
  for period in ['test','recent']:
   a={(x['rule'],x['guard'],x['sizing']):x for x in r if (x['basket'],x['slip'],x['period'])==(b,s,period)}
   x=next(iter(a.values()))
   out.append(f"<h3>{x['lo']} to {x['hi']}</h3><p>Monthly equal weight {float(x['monthly']):.2%} · Nifty 50 TRI {float(x['tri50']):.2%} · Nifty 200 TRI {float(x['tri200']):.2%}</p><section><table><tr><th>Strategy<th>No Kelly<th>Kelly<th>Drawdown<br>no Kelly<th>Drawdown<br>Kelly</tr>")
   for g in ['0','1']:
    out.append('<tr><th colspan=5>'+('Normal exposure' if g=='0' else 'Half exposure below average')+'</tr>')
    for k,name in names.items():
     out.append('<tr><td>'+name)
     for field in ['net','draw']:
      for z in ['Equal','Kelly']:
       y=a[k,g,z];style='win' if field=='net' and y['beatAll']=='true' else ''
       out.append(f'<td class="{style}">{float(y[field]):.2%}</td>')
     out.append('</tr>')
   out.append('</table></section>')
  out.append('</details>')
html=''.join(out)
assert html.count('<td ')==720
Path('Comparison.html').write_text(html,encoding='utf8')

