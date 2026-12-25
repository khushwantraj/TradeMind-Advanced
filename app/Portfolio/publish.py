"""Assemble offline views from checked outputs. Uses only observed levels and computed results."""
import json,csv
from pathlib import Path
from collections import defaultdict
p=Path('Results')
def read(f):
 with open(f,encoding='utf-8-sig') as h:yield from csv.DictReader(h)
def rows(n):return read(p/(n+'.csv'))
def encode(data):return json.dumps(data,separators=(',',':'),allow_nan=False).replace('<',r'\u003c')
def numeric(x):
 try:return float(x)
 except ValueError:return x or None
def records(n):return [{k:numeric(v) for k,v in x.items()}for x in rows(n)]
reg={x['date']:x['regime'] for x in rows('regimes')}
context={x['date']:[float(x['Nifty 50 TRI']),float(x['Nifty 200 TRI']),reg.get(x['date'],'Warmup')]for x in read('benchmarks.csv')}
accounts=records('portfolios')
Path('context.json').write_text(encode(dict(levels=context,portfolios=accounts)),encoding='utf8')
target=defaultdict(dict);curves=defaultdict(dict)
for x in rows('strategy-budgets'):
 target[x['window']+x['slip']+'-'+x['method']][x['date']]=[float(x[k])for k in ['Pullback','Breakout','Trend','MACD','Reversion']]
for x in rows('portfolio-equity'):
 curves[x['window']+x['slip']+'-'+x['method']+'-'+x['stock']][x['date']]=float(x['equity'])
report=dict(context=context,accounts=accounts,curves=curves,budgets=target,regimes=records('regime-performance'),relative=records('relative-returns'),single=records('summary'),checks=[(p/f).read_text()for f in ['portfolio-check.txt','price-check.txt','verification.txt','accounts.txt','prefix-check.txt']],rules=json.loads(Path('protocol.json').read_bytes())['strategies'])
invest=Path('../Investing')
report['tests']=[{k:numeric(v) for k,v in r.items()} for r in read(invest/'results.csv')]
report['review']=(invest/'checks.txt').read_text()
growth=defaultdict(dict)
for r in read(invest/'daily.csv'):
 growth[r['window']+r['rule']+r['sizing']][r['date']]=float(r['equity'])
report['growth']=growth
Path('invest.json').write_text(encode(report['tests']),encoding='utf8')
(p/'TradeMind-portfolio.html').write_text(Path('template.html').read_text(encoding='utf8').replace('__DATA__',encode(report)),encoding='utf8')
