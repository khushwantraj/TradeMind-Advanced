import json,csv,hashlib,math,collections
from pathlib import Path
def rows(f):
 with open(f+'.csv',encoding='utf-8-sig')as h:yield from csv.DictReader(h)
def near(a,b):assert math.isclose(float(a),float(b),rel_tol=1e-9,abs_tol=1e-6),(a,b)
for f,h in json.load(open('freeze.json'))['digest'].items():assert hashlib.sha256(Path(f).read_bytes()).hexdigest()==h
tape=json.load(open('../Portfolio/market.json'))
days=tape['days'];idx={d:i for i,d in enumerate(days)}
prices={k:{days[i]:float(v)for i,v,*_ in z}for k,z in tape['prices'].items()}
acts=json.load(open('../data/actions.json'))['actions']
tri={x['date']:x for x in rows('../Portfolio/benchmarks')}
def key(x):return tuple(x[k]for k in ['basket','period','method','sizing'])
series=collections.defaultdict(list);orders=collections.defaultdict(list)
for r in rows('equity'):series[key(r)].append(r)
for t in rows('orders'):
 assert idx[t['date']]==idx[t['signal']]+1
 orders[key(t),t['date']].append(t)
n=0;nd=0
for size,name in [('30','../Investing'),('76','../Broader'),('80','.')]:
 m=json.load(open('exit-basket.json' if size=='80' else name+'/monthly.json'))
 if size!='80':
  old={(r['window'],r['rule'],r['slip']):r for r in rows(name+'/results') if r['sizing']=='Equal'}
  for x in rows('controls'):
   if x['basket']==size:
    y=old[x['period'],x['method'],x['slip']]
    for k in ['final','orders','drawdown','costs']:near(x[k],y[k])
 for r in rows('results'):
  if r['basket']!=size:continue
  for k in ['50','200']:
   col='Nifty '+k+' TRI';near(r['tri'+k],float(tri[r['last']][col])/float(tri[r['first']][col])-1)
  if r['slip']!='5':continue
  account=series[key(r)]
  cash=peak=1e6;fees=div=dd=0;qty=collections.Counter()
  for x in account:
   d=x['date'];nd+=1
   for k in list(qty):
    div+=qty[k]*m['dividends'].get(d+'|'+k,0)
    qty[k]*=acts.get(k,{}).get(d,[1])[0]
   for t in orders[key(r),d]:
    k=t['symbol'];q=int(t['qty']);n+=1;gross=q*prices[k][d]
    c=abs(gross)*(.0015+(.0000307+.000001+.000000001)*1.18+(.00015 if q>0 else 0))+(15.34 if q<0 else 0)
    near(t['cost'],c);near(prices[k][d],t['price']);fees+=c;cash-=gross+c;qty[k]+=q
    assert cash>=-.00001 and qty[k]>=0
   val=cash+div+sum(q*prices[k][d]for k,q in qty.items()if q)
   peak=max(peak,val);dd=min(dd,val/peak-1)
   near(val,x['equity']);near(cash,x['cash']);near(div,x['dividends'])
  assert sum(qty.values())==0
  near(r['drawdown'],dd);near(r['costs'],fees);near(r['final'],val)
mix=list(rows('mix'))
for r in mix:
 i=idx[r['signal']];assert idx[r['execution']]==i+1
 if r['start']:
  assert i-idx[r['start']]==126
  a,b=float(r['momentum']),float(r['factors'])
  near(r['momentumBudget'],.5 if a==b else 2/3 if a>b else 1/3)
 else:near(r['momentumBudget'],.5)
 near(float(r['momentumBudget'])+float(r['factorBudget']),1)
msg=f'{n:,} orders and {nd:,} balances reconciled at 5 bps. Checked {len(mix)} monthly decisions, 36 original control runs and both TRI returns across all 72 tests.'
print(msg);Path('checks.txt').write_text(msg)
