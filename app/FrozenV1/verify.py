from pathlib import Path
import csv,os,json,math,collections,statistics,hashlib
os.chdir(Path(__file__).parent)
def rows(f):return list(csv.DictReader(open(f+'.csv',encoding='utf-8-sig')))
def check(a,b):assert math.isclose(float(a),float(b),abs_tol=.000001,rel_tol=1e-10),(a,b)
r=rows('results');cov=rows('coverage')
assert len(r)==sum(not x['blocked'] for x in cov)
tri={x['date']:[float(v) for v in list(x.values())[1:]] for x in rows('snapshot/Portfolio/benchmarks')}
for x in rows('fundamentals'):assert hashlib.sha256(Path('filings',x['file']).read_bytes()).hexdigest()==x['sha256']
for x in rows('rankings'):
 if x['published']:assert x['published']<x['signal']
data=json.load(open('../Portfolio/market.json'));days=data['days']
prices={k:{days[i]:float(p) for i,p,*_ in a}for k,a in data['prices'].items()}
for x in rows('renames'):
 for d in days:
  if x['day']<=d<=x['end']:prices[x['symbol']][d]=prices[x['new']][d]
acts=json.load(open('../data/actions.json'))['actions']
dv=json.load(open('monthly.json'))['dividends']
trades=collections.defaultdict(list)
for x in rows('trades'):trades[x['account'],x['date']].append(x)
daily={(x['account'],x['date']):x for x in rows('daily')}
for x in r:
 start=x['start'];end=x['end']
 for i,key in enumerate(['tri50','tri200']):check(tri[end][i]/tri[start][i]-1,x[key])
 for account in ['Equal','Kelly','Core']:
  cash=1e6;div=0;q=collections.Counter()
  for d in days[days.index(start):days.index(end)+1]:
   for k in q:
    div+=q[k]*dv.get(d+'|'+k,0)
    q[k]*=acts.get(k,{}).get(d,[1])[0]
   for order in trades.pop((account,d),[]):
    k=order['symbol'];n=int(order['shares']);p=prices[k][d]
    check(order['price'],p);fee=abs(n)*p*(.0015+.000031701*1.18+(.00015 if n>0 else 0))+(15.34 if n<0 else 0)
    check(order['charges'],fee);cash-=p*n+fee;q[k]+=n
    assert cash>=-.000001 and q[k]>=0
   a=daily.pop((account,d));check(a['cash'],cash);check(a['dividends'],div)
   total=cash+div+sum(v*prices[k][d] for k,v in q.items())
   check(total,a['equity'])
  assert not any(q.values())
  check(x['monthly' if account=='Core' else account.lower()],total/1e6-1)
assert not trades and not daily
print(len(r),'months',len(rows('daily')),'balances',len(rows('trades')),'orders')
print(min(int(x['eligible']) for x in r),max(int(x['eligible']) for x in r))
for k in ['equal','kelly','monthly','tri50','tri200']:
 vals=[float(x[k]) for x in r];print(k,statistics.mean(vals),statistics.median(vals))
print('Kelly better',sum(float(x['kelly'])>float(x['equal']) for x in r))

