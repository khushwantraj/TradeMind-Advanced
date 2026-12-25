import csv,json,math,hashlib,collections
from pathlib import Path
def read(name):
 with open(name+'.csv',encoding='utf-8-sig')as h:return list(csv.DictReader(h))
def check(a,b):assert math.isclose(float(a),float(b),abs_tol=.00001),(a,b)
m=json.loads(Path('../Portfolio/market.json').read_bytes());days=m['days'];dates={t:i for i,t in enumerate(days)}
prices={k:{days[i]:float(p)for i,p,*_ in v}for k,v in m['prices'].items()}
events=json.loads(Path('../data/actions.json').read_bytes())['actions']
tri={x['date']:x for x in read('../Portfolio/benchmarks')}
div=collections.Counter()
for x in read('dividends'):div[x['symbol'],x['ex']]+=float(x['amount'])
def key(x):return x['window'],x['rule'],x['sizing']
bydate=collections.defaultdict(list);portfolio=collections.defaultdict(list)
orders=read('orders');daily=read('daily')
for x in orders:
 assert dates[x['date']]==dates[x['signal']]+1
 bydate[key(x),x['date']].append(x)
for x in daily:portfolio[key(x)].append(x)
f={x['file']:x for x in read('fundamentals')}
for name,r in f.items():assert hashlib.sha256(Path('filings',name).read_bytes()).hexdigest()==r['sha256']
selections=collections.defaultdict(list)
for x in read('signals'):
 if x['statement']:
  a=f[x['statement']];assert a['published']<x['signal'] and x['symbol']==a['symbol']
  selections[x['signal']].append(x)
for d,a in selections.items():
 assert {x['symbol']for x in sorted(a,key=lambda x:(-float(x['score']),x['symbol']))[:10]}=={x['symbol']for x in a if x['selected']=='True'}
results=read('results');assert len(results)==108
for x in results:
 for n in ['50','200']:
  field='Nifty '+n+' TRI'
  check(float(tri[x['last']][field])/float(tri[x['first']][field])-1,x['tri'+n])
 check(float(x['priceOnly'])+float(x['dividends'])/1e6,x['net'])
 if x['slip']!='5':continue
 cash=peak=1e6;inc=costs=dd=0;qty=collections.Counter();num=0
 for b in portfolio[key(x)]:
  d=b['date']
  for k in list(qty):
   inc+=qty[k]*div[k,d];qty[k]*=events.get(k,{}).get(d,[1])[0]
  for row in bydate[key(x),d]:
   k=row['symbol'];q=int(row['qty']);gross=q*prices[k][d];num+=1
   check(prices[k][d],row['price'])
   fee=abs(gross)*(.0015+(.0000307+.000001+.000000001)*1.18+(.00015 if q>0 else 0))+(15.34 if q<0 else 0)
   check(fee,row['cost']);costs+=fee;qty[k]+=q;cash-=gross+fee
   assert cash>=-.00001 and qty[k]>=0
  net=cash+inc+sum(q*prices[k][d]for k,q in qty.items()if q)
  peak=max(peak,net);dd=min(dd,net/peak-1)
  check(inc,b['dividends']);check(cash,b['cash']);check(net,b['equity'])
 assert num==int(x['orders']) and not sum(qty.values())
 check(net,x['final']);check(dd,x['drawdown']);check(costs,x['costs'])
msg=f'Checked {len(results)} pairs of TRI returns and {len(f)} filing digests. Independently reconciled {len(orders):,} orders, {len(daily):,} balances, dividends and drawdowns at 5 bps. Eligible filings covered {min(map(len,selections.values()))} to {max(map(len,selections.values()))} names per month.'
print(msg);Path('checks.txt').write_text(msg)
