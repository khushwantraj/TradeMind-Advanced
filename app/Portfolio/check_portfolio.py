"""Reconcile the portfolio account, dated decisions, raw TRI records and every relative result independently."""
import csv,math,json,hashlib,statistics as st
from pathlib import Path
from collections import defaultdict
from datetime import datetime
def read(path):
 with open(path,encoding='utf-8-sig') as h:yield from csv.DictReader(h)
def rows(f):return read('Results/'+f+'.csv')
def near(a,b):assert math.isclose(float(a),float(b),abs_tol=.000005,rel_tol=1e-10),(a,b)
m=json.loads(Path('market.json').read_bytes());days=m['days'];idx={d:i for i,d in enumerate(days)}
prices={k:{days[i]:float(p) for i,p,*_ in a} for k,a in m['prices'].items()}
actions=json.loads(Path('../data/actions.json').read_bytes())['actions']
raw=defaultdict(dict)
for f in read('index-files.csv'):
 data=Path('indices',f['file']).read_bytes()
 assert hashlib.sha256(data).hexdigest()==f['sha256']
 for rec in json.loads(data):
  date=datetime.strptime(rec['Date'],'%d %b %Y').date().isoformat()
  k=rec['Index Name'].upper().strip().split()[-1]
  assert k in ('50','200') and date not in raw[k]
  raw[k][date]=float(rec['TotalReturnsIndex'])
assert all(sorted(raw[n])==days for n in ['50','200'])
for x in read('benchmarks.csv'):
 for n in raw:assert float(x['Nifty '+n+' TRI'])==raw[n][x['date']]
reg={}
for x in rows('regimes'):
 d=x['date'];i=idx[d]
 series=[raw['200'][k] for k in days[i-252:i+1]]
 r=[a/b-1 for a,b in zip(series[1:],series)]
 label='High volatility' if st.stdev(r[-21:])>1.5*st.stdev(r) else 'Uptrend' if series[-1]>st.mean(series[-200:])>st.mean(series[-221:-21]) else 'Downtrend' if series[-1]<st.mean(series[-200:])<st.mean(series[-221:-21]) else 'Sideways'
 assert x['regime']==label
 reg[d]=label
budget={}
for x in rows('strategy-budgets'):
 d=x['date'];assert reg[d]==x['state']
 if x['historyEnd']:assert x['historyEnd'][:7]<d[:7]
 w={k:float(x[k]) for k in ('Pullback','Breakout','Trend','MACD','Reversion')}
 assert sum(w.values())<=1.0000001 and min(w.values())>=0 and max(w.values())<=.400000001
 budget[x['slip'],x['method'],d]=w
def key(x):return (x['window'],x['slip'],x['method'],x['stock'])
books=defaultdict(list);transactions=defaultdict(list)
for x in rows('portfolio-equity'):books[key(x)].append(x)
for x in rows('portfolio-trades'):transactions[key(x)].append(x)
lookup={(r['strategy'],r['k'],r['signal']):r['exit'] for r in rows('opportunities')}
count=0
for summary in rows('portfolios'):
 group=key(summary);daily=books[group];log=transactions[group]
 assert len(log)==int(summary['trades'])
 prev=peak=cash=1e6;draw=0;cost=0;changes=defaultdict(float);lots=defaultdict(list);paid=set();ret=[]
 charges=.001+(.0000307+.000001+.000000001)*1.18+int(summary['slip'])/10000
 signals=defaultdict(float)
 for t in log:
  a,b,k=t['entry'],t['exit'],t['k'];qty=int(t['qty']);s=t['signal'];rule=t['strategy']
  assert idx[s]+1==idx[a]<idx[b]<=idx[a]+10 and lookup[rule,k,s]==b
  assert budget[t['slip'],t['method'],s][rule]>0
  near(prices[k][a],t['buy']);near(prices[k][b],t['sell'])
  value=qty*prices[k][a];purchase=value*(1+charges+.00015)
  assert purchase<=float(t['budget'])+1e-6
  near(t['paid'],purchase);changes[a]-=purchase;signals[s]+=purchase
  for d in days[idx[a]:idx[b]]:
   if d!=a:qty*=actions.get(k,{}).get(d,[1])[0]
   assert qty>0;lots[d].append(qty*prices[k][d])
  qty*=actions.get(k,{}).get(b,[1])[0]
  near(qty,t['units']);sale=qty*prices[k][b]
  fee=charges*sale+(0 if (b,k) in paid else 15.34);paid.add((b,k))
  near(fee,t['exitCost']);changes[b]+=sale-fee;cost+=fee+purchase-value
  near(sale-fee-purchase,t['pnl']);count+=1
 for x in daily:
  d=x['date'];cash+=changes[d];total=cash+sum(lots[d])
  assert cash>=-1e-5 and signals[d]<=cash+1e-5 and x['regime']==reg[days[idx[d]-1]]
  near(cash,x['cash']);near(total,x['equity'])
  peak=max(total,peak);draw=min(draw,total/peak-1);ret.append(total/prev-1);prev=total
 near(prev,summary['final']);near(cost,summary['costs']);near(draw,summary['drawdown']);near(st.stdev(ret)*math.sqrt(252),summary['vol'])
assert len(books)==len(transactions)==24
def tag(x):return (x['window'],x['slip'],x['strategy'],x['policy'])
returns={tag(x):float(x['return'])for x in rows('summary')}
for x in rows('portfolios'):returns[x['window'],x['slip'],'Portfolio',x['method']+'-'+x['stock']]=float(x['net'])
parts=defaultdict(lambda:1.)
for x in rows('regime-performance'):parts[tag(x)]*=1+float(x['compound'])
comp=list(rows('relative-returns'))
assert len(comp)==len(returns)==351
for x in comp:
 net=returns[tag(x)];near(net,x['return']);near(net,parts[tag(x)]-1)
 for n in raw:
  result=raw[n][x['last']]/raw[n][x['first']]-1
  near(result,x['tri'+n]);near(net-result,x['gap'+n])
msg=f'{len(days):,} dates matched for both official TRI series. Reconstructed {count:,} portfolio trades and {sum(map(len,books.values())):,} daily balances. Verified all 351 return gaps against both indices and compounded regime breakdowns.'
print(msg);Path('Results/portfolio-check.txt').write_text(msg)
