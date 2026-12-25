from pathlib import Path
import csv,html,collections,zipfile
def read(f):return list(csv.DictReader(open(f+'.csv')))
def pct(x):return f'{100*float(x):.2f}%'
def gap(x):return f'{100*float(x):+.2f} pp'
data=read('results');choices=read('mix')
def table(head,rows):
 return '<div class="scroll"><table><thead><tr>'+''.join('<th>'+x+'</th>' for x in head)+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+str(v)+'</td>' for v in row)+'</tr>'for row in rows)+'</tbody></table></div>'
s="""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TradeMind · Dynamic allocation</title><style>body{background:#f2f6fa;color:#153254;font:16px/1.55 system-ui;margin:0 auto;width:min(1150px,94%)}header,section,details{background:white;padding:22px;border-radius:14px;margin:18px 0}header{background:#13334f;color:white}h1,h2{margin:0;line-height:1.25}table{border-collapse:collapse;width:100%;font-size:14px;text-align:right;white-space:nowrap}.scroll{overflow:auto;margin:16px 0}td,th{padding:10px;border-bottom:1px solid #dae5ec}th{background:#e9f0f8}td:first-child,th:first-child{text-align:left}strong{color:#097561}summary{cursor:pointer;font-weight:700}a{color:#135798}small{color:#556a80}</style><header>TRADEMIND KELLY · HISTORICAL RESEARCH<h1>Momentum or four factors?</h1><p>Dynamic Kelly beat all three benchmarks in 2020–2025 on the 76-stock basket. The lead disappeared in 2026 and on the original 30-stock basket.</p></header>
<section><h2>How the money moved</h2><p>Every month, the stronger portfolio over the last 126 trading sessions received two thirds of the budget. The other got one third. Both sizing methods followed exactly the same allocation signal. Equal stock weights and Kelly were tested separately inside each strategy. Duplicate orders were combined. The comparison holds the split at 50/50.</p><p>₹10 lakh starting balance per window. Cumulative net returns include delivery charges, 5 bps slippage each way and gross dividends kept apart from trading cash. Both TRI indices reinvest dividends. Maximum drawdown measures the worst fall from a previous peak.</p></section>"""
for size,title in [('76','76 stocks · Broader basket'),('30','30 stocks · Pre-2020 selection'),('80','80 stocks · Four additional departures')]:
 s+='<section><h2>'+title+'</h2>'
 for period in ['test','recent']:
  a=[r for r in data if r['basket']==size and r['period']==period and r['slip']=='5']
  b=a[0]
  s+='<h3>'+b['first']+' to '+b['last']+'</h3><p>Monthly equal weight <strong>'+pct(b['monthly'])+'</strong> · Nifty 50 TRI '+pct(b['tri50'])+' · Nifty 200 TRI '+pct(b['tri200'])+'</p>'
  s+=table(['Allocation','Stock sizing','Return','Final ₹','Drawdown','vs monthly','vs 50 TRI','vs 200 TRI'],[[r['method'],r['sizing'],pct(r['net']),f"{float(r['final']):,.0f}",pct(r['drawdown']),*[gap(r[k]) for k in ['vsMonthly','vs50','vs200']]]for r in a])
  c=collections.Counter(round(float(x['momentumBudget'])*3,1)for x in choices if x['basket']==size and x['slip']=='5' and b['first']<=x['execution']<=b['last'])
  s+=f'<small>Months favoring momentum · {c[2]} &nbsp; | &nbsp; Four factors · {c[1]} &nbsp; | &nbsp; Equal split · {c[1.5]}</small>'
 s+='</section>'
s+='<details><summary>Slippage sensitivity · dynamic allocation on 76 stocks</summary>'+table(['Period','Stock sizing','bps each way','Net','vs monthly','vs 50 TRI','vs 200 TRI'],[[r['last'][:4],r['sizing'],r['slip'],pct(r['net']),*[gap(r[k])for k in ['vsMonthly','vs50','vs200']]]for r in data if r['basket']=='76' and r['method']=='Dynamic'])+'</details>'
s+='<details><summary>Monthly allocation decisions · 76 stocks</summary>'+table(['Signal','Next trade','Momentum return','Factor return','Momentum budget','Factor budget'],[[x['signal'],x['execution'],*[pct(x[k])if x[k]else 'Warmup' for k in ['momentum','factors','momentumBudget','factorBudget']]]for x in choices if x['basket']=='76' and x['slip']=='5'])+'</details>'
s+="""<section><h2>Limits and verification</h2><p>The 76-stock screen favored companies with complete histories. The original top 30 used information through 2019 and retained later exits. The 80-stock check adds Allahabad Bank, Andhra Bank and Syndicate Bank until 6 March 2020 and Hexaware until 23 October 2020. These modeled sales follow the <a href="https://www.pib.gov.in/pressreleasepage.aspx?lang=2&prid=1605147&reg=48">merger announcement</a> and <a href="https://nsearchives.nseindia.com/corporate/HEXAWARE_21102020193702_Newspaperclipping.pdf">delisting disclosure</a>. None of these four qualified for the financial screen. The full historical Nifty 200 constituent list remains incomplete.</p>
<p>The first 126 sessions use a balanced split until enough history exists. The switch uses returns of two continuous no-Kelly reference accounts net of matching costs. Weights use split-adjusted daily price returns over 252 sessions, half the sample mean, a quadratic log-growth approximation, no borrowing and a 20% limit per stock. Four factors combine momentum, low volatility, earnings yield and estimated profitability using dated annual filings.</p><p>Both periods had already been examined. The locked January–December 2027 evaluation has no results yet.</p>"""
s+='<p>'+Path('checks.txt').read_text()+' '+Path('extra-check.txt').read_text()+'</p></section></html>'
Path('Comparison.html').write_text(s,encoding='utf8')
with zipfile.ZipFile('Dynamic-results.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in sorted(Path('.').iterdir()):
  if f.is_file() and f.suffix in ('.md','.csv','.txt','.html','.json','.cjs','.py'):z.write(f)
with zipfile.ZipFile('Dynamic-results.zip') as z:assert z.testzip() is None
print('Verified report bundle')
