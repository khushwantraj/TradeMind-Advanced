import csv,math,json,collections,statistics
from pathlib import Path
import os
os.chdir(Path(__file__).parent)
def rows(p):
 with open(p+'.csv',encoding='utf-8-sig') as f:yield from csv.DictReader(f)
def check(a,b):assert math.isclose(float(a),float(b),abs_tol=1e-7,rel_tol=1e-10),(a,b)
def key(x):return tuple(x[k] for k in ('basket','slip','period','rule','guard','sizing'))
R={key(x):x for x in rows('results')}
assert len(R)==360
S=list(rows('signals'))
mix={(x['basket'],x['slip'],x['signal']):x for x in rows('../Dynamic/mix')}
tri={x['date']:[float(v) for v in list(x.values())[1:]] for x in rows('../Portfolio/benchmarks')}
market=json.load(open('../Portfolio/market.json'))
days=market['days']
prices={k:{days[i]:float(v) for i,v,*_ in p} for k,p in market['prices'].items()}
act=json.load(open('../data/actions.json'))['actions']
div=json.load(open('../Broader/monthly.json'))['dividends']
for x in S:
 d=x['signal'];i=days.index(d)
 assert x['date']==days[i+1]
 avg=statistics.mean(tri[t][1] for t in days[i-199:i+1])
 check(avg,x['avg']);check(float(x['risk']),.5 if tri[d][1]<avg else 1)
 check(x['trend'],int(tri[d][1]>avg))
 check((1+float(x['leader']))/3,mix[x['basket'],x['slip'],d]['momentumBudget'])
for x in rows('../Dynamic/results'):
 if x['method']=='Dynamic':
  y=R[x['basket'],x['slip'],x['period'],'Tilt','0',x['sizing']]
  for k in ['net','monthly','tri50','tri200']:check(x[k],y[k])
for k,x in R.items():
 for i in range(2):check(tri[x['hi']][i]/tri[x['lo']][i]-1,x[['tri50','tri200'][i]])
 if x['guard']=='0' and x['rule'] in ['Momentum','Four']:
  field=('next' if x['sizing']=='Equal' else 'kelly')+('Mom' if x['rule']=='Momentum' else 'Four')
  check(math.prod(1+float(t[field]) for t in S if (t['basket'],t['slip'],t['period'])==k[:3])-1,x['net'])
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
assert not orders and len(accounts)==40
print('Verified',len(R),len(S),len(accounts))
for p in ['test','recent']:
 for trend in ['1','0']:
  a=[x for x in S if x['period']==p and x['basket']=='76' and x['slip']=='5' and x['trend']==trend]
  print(p,trend,len(a),[(sum(float(x[m])>float(x[f]) for x in a),round(statistics.mean(float(x[m])-float(x[f]) for x in a)*100,2)) for m,f in [('nextMom','nextFour'),('kellyMom','kellyFour')]])
for k,x in R.items():
 if k[1]=='5' and x['beatAll']=='true':print(*k,round(float(x['net'])*100,2))

