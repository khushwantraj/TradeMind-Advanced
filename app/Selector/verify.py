import csv,math,json,collections,statistics
from pathlib import Path
import os
os.chdir(Path(__file__).parent)
def rows(p):
 with open(p+'.csv',encoding='utf-8-sig') as f:yield from csv.DictReader(f)
def check(a,b):assert math.isclose(float(a),float(b),abs_tol=1e-7,rel_tol=1e-10),(a,b)
def key(x):return tuple(x[k] for k in ('basket','slip','period','rule','sizing'))
R={key(x):x for x in rows('results')}
assert len(R)==36
S=list(rows('signals'))
mix={(x['basket'],x['slip'],x['signal']):x for x in rows('../Dynamic/mix')}
tri={x['date']:[float(v) for v in list(x.values())[1:]] for x in rows('../Portfolio/benchmarks')}
market=json.load(open('../Portfolio/market.json'))
days=market['days']
prices={k:{days[i]:float(v) for i,v,*_ in p} for k,p in market['prices'].items()}
act=json.load(open('../data/actions.json'))['actions']
div=json.load(open('../Broader/monthly.json'))['dividends']
targets={str(len(t['keys'])):t['targets'] for t in (json.load(open('../'+p+'.json')) for p in ['Investing/monthly','Broader/monthly','Dynamic/exit-basket'])}
assert len(S)==252
hist=collections.defaultdict(list)
for x in S:
 d=x['signal'];i=days.index(d)
 assert x['trade']==days[i+1]
 changes=[tri[days[j]][1]/tri[days[j-1]][1]-1 for j in range(i-62,i+1)]
 vol=statistics.stdev(changes)*math.sqrt(252)
 check(vol,x['vol'])
 members=targets[x['basket']][d]['CoreEqual']
 above=0
 for a in members:
  scale=1;total=0
  for day in reversed(days[i-199:i+1]):
   total+=prices[a][day]/scale
   scale*=act.get(a,{}).get(day,[1])[0]
  above+=prices[a][d]*200>total
 check(above/len(members),x['breadth'])
 long=statistics.stdev(tri[days[j]][1]/tri[days[j-1]][1]-1 for j in range(i-251,i+1))*math.sqrt(252)
 check(long,x['longVol'])
 avg=statistics.mean(tri[s][1] for s in days[i-199:i+1])
 check(avg,x['avg']);check(tri[d][1],x['index'])
 policy='Factors' if vol>long else 'Breadth' if abs(2*above-len(members))*5>=len(members) else 'Trend'
 assert x['policy']==policy
 mom=(policy=='Breadth' and above*2>len(members)) or (policy=='Trend' and tri[d][1]>avg)
 assert x['holding']==('Momentum' if mom else 'Four')
for p in ['test','recent']:
 a=[x for x in S if x['basket']=='76' and (x['trade'][:4]=='2026')==(p=='recent')]
 print(p,collections.Counter(x['policy'] for x in a),collections.Counter(x['holding'] for x in a),sum((float(x['index'])>float(x['avg']))!=(x['holding']=='Momentum') for x in a))
def recent(f):
 return [(x['sizing'],x['date'],x['symbol'],x['shares']) for x in rows(f) if x['period']=='recent' and x['rule'] in ['Trend','Selector'] and x.get('guard','0')=='0']
print('Same trades as regime',recent('orders')==recent('../Timing/orders'))
for x in rows('../Timing/results'):
 if x['rule']=='Trend' and x['guard']=='0':
  y=R[x['basket'],x['slip'],x['period'],'Selector',x['sizing']]
  for k in ['monthly','tri50','tri200']:check(x[k],y[k])
  if x['sizing']=='Kelly':print(x['basket'],x['slip'],x['period'],round(100*float(y['net']),2),y['beatAll'])
orders=collections.defaultdict(list)
for x in rows('orders'):orders[key(x),x['date']].append(x)
accounts={}
for x in rows('daily'):
 k=key(x);d=x['date']
 q,cash,dv,peak,dd=accounts.get(k,({},1e6,0,1e6,0))
 for a in list(q):
  dv+=q[a]*div.get(d+'|'+a,0)
  q[a]*=act.get(a,{}).get(d,[1])[0]
 for t in orders.pop((k,d),[]):
  a=t['symbol'];n=int(t['shares']);p=prices[a][d];check(p,t['price'])
  fee=abs(n)*p*(.0015+.000031701*1.18+(.00015 if n>0 else 0))+(15.34 if n<0 else 0)
  check(fee,t['charges']);cash-=n*p+fee;q[a]=q.get(a,0)+n
  assert q[a]>=0 and cash>=-1e-5
  if not q[a]:del q[a]
 v=cash+dv+sum(n*prices[a][d] for a,n in q.items())
 check(v,x['equity']);check(dv,x['dividends']);check(cash,x['cash'])
 peak=max(peak,v);dd=min(dd,v/peak-1);accounts[k]=q,cash,dv,peak,dd
 if d==R[k]['hi']:assert not q;check(v,R[k]['final']);check(dd,R[k]['draw'])
assert not orders and len(accounts)==4
print('Verified',len(R),len(S),len(accounts))
