"""Run five simultaneous strategy sleeves from the same cash account on recorded NSE closes."""
from pathlib import Path
from collections import defaultdict
from functools import lru_cache
from statistics import fmean,stdev
import csv, math, json, sys
p=Path('Results')
def read(f):
 with open(f,encoding='utf-8-sig') as h:yield from csv.DictReader(h)
def rows(f):return read(p/(f+'.csv'))
def save(name,records):
 with (p/(name+'.csv')).open('w',newline='') as h:
  w=csv.DictWriter(h,fieldnames=list(records[0]));w.writeheader();w.writerows(records)
plan=json.loads(Path('protocol.json').read_bytes())
rules=[x[0] for x in plan['strategies']]
C=plan['costs'];capital=plan['capital']
fee_sell=C['stt']+(C['exchange']+C['sebi']+C['ipft'])*(1+C['gst'])
fee_buy=fee_sell+C['buyStamp']
market=json.loads(Path('market.json').read_bytes())
days=market['days'];ix={d:i for i,d in enumerate(days)}
indices=list(read('benchmarks.csv'))
assert [r['date'] for r in indices]==days
tri={n:[float(x['Nifty '+n+' TRI']) for x in indices] for n in ['50','200']}
level=tri['200'];change=[None]+[b/a-1 for a,b in zip(level,level[1:])]
regime=['Warmup']*len(days);obs=[]
for i in range(252,len(days)):
 ma=fmean(level[i-199:i+1]);past=fmean(level[i-220:i-20])
 fast=stdev(change[i-20:i+1]);slow=stdev(change[i-251:i+1])
 label='High volatility' if fast>1.5*slow else 'Uptrend' if level[i]>ma>past else 'Downtrend' if level[i]<ma<past else 'Sideways'
 regime[i]=label
 obs.append(dict(date=days[i],nifty50=tri['50'][i],nifty200=level[i],ma200=ma,priorMA=past,sd21=fast,sd252=slow,regime=label))
save('regimes',obs)
states=['Uptrend','Sideways','Downtrend','High volatility']
# Reference returns and order weights are computed under the identical fee scenario.
history=defaultdict(dict)
for x in rows('streams'):
 if x['policy']=='equal':history[int(x['slip']),ix[x['date']]][x['strategy']]=float(x['r'])
walk={(int(x['slip']),x['date'],x['strategy'],x['k']):float(x['weight']) for x in rows('weights') if x['policy']=='walk'}
opps=defaultdict(list)
for x in rows('opportunities'):
 assert ix[x['entry']]==ix[x['signal']]+1 and x['entry']<x['exit']
 opps[x['signal']].append(x)
assert len(walk)==sum((3 if d<'2026' else 1)*len(v) for d,v in opps.items())
actions=json.loads(Path('../data/actions.json').read_bytes())['actions']
symbols={x['k'] for a in opps.values() for x in a}
prices={k:{i:float(v) for i,v,*_ in market['prices'][k]}for k in symbols}
def norm(r):
 z=[min(.4,max(0,x)) for x in r]
 if sum(z)<=1:return z
 lo,hi=0,max(r)
 for _ in range(43):
  t=(lo+hi)/2
  if sum(min(.4,max(0,x-t)) for x in r)>1:lo=t
  else:hi=t
 return [min(.4,max(0,x-hi)) for x in r]
def solve(mu,h):
 # Quadratic expected log growth with means shrunk by half, covariance retained.
 scale=max(1e-16,max(sum(map(abs,row))for row in h))
 z=[0.]*5
 for _ in range(600):
  nextz=norm([v+(m-sum(a*b for a,b in zip(row,z)))/scale if m>0 else 0 for v,m,row in zip(z,mu,h)])
  if max(abs(x-y) for x,y in zip(nextz,z))<1e-10:return nextz
  z=nextz
 return z
@lru_cache(None)
def moments(slip,first,state):
 # Classify a historical return by the prior close, never by its own closing level.
 sample=[history[slip,j] for j in range(first-756,first) if not state or regime[j-1]==state]
 assert all(len(x)==5 for x in sample)
 n=len(sample)
 if not n:return 0,None,None
 cols=[[s[k] for s in sample]for k in rules]
 return n,[fmean(c)for c in cols],[[sum(a*b for a,b in zip(x,y))/n for y in cols]for x in cols]
@lru_cache(None)
def allocation(slip,first,state):
 n,mu,h=moments(slip,first,None)
 assert n==756
 count=0
 if state:
  count,local,cross=moments(slip,first,state)
  if count>=60:
   mu=[(a+b)/2 for a,b in zip(mu,local)]
   h=[[(a+b)/2 for a,b in zip(x,y)]for x,y in zip(h,cross)]
 h=[[x-.75*mu[i]*mu[j] for j,x in enumerate(row)] for i,row in enumerate(h)]
 return solve([x*.5 for x in mu],h),count
def stats(values,initial):
 peak=prev=initial;dd=0;returns=[]
 for v in values:
  peak=max(peak,v);dd=min(dd,v/peak-1);returns.append(v/prev-1);prev=v
 sd=stdev(returns)
 return dict(final=prev,net=prev/initial-1,drawdown=dd,vol=sd*math.sqrt(252),sharpe=fmean(returns)/sd*math.sqrt(252) if sd else None)
def portfolio(window,slip,method,stock,cut=None):
 lo,hi=[next(i for i,d in enumerate(days) if d>=plan[window][0]),max(i for i,d in enumerate(days) if d<=plan[window][1])]
 if cut:hi=min(hi,ix[cut])
 tag=dict(window=window,slip=slip,method=method,stock=stock)
 cash=capital;held=[];orders=[];daily=[];closed=[];events=[];fees=0;month=None
 for i in range(lo,hi+1):
  d=days[i]
  if d[:7]!=month:month=d[:7];first=i
  v=lambda t:t['units']*prices[t['k']][i]
  billed=set()
  for t in held.copy():
   k=t['k'];factor=actions.get(k,{}).get(d,[1])[0]
   assert factor>0
   t['units']*=factor
   if t['exit']==d:
    gross=v(t);charge=gross*(fee_sell+slip/10000)+(0 if k in billed else C['sellDP'])
    billed.add(k);fees+=charge;cash+=gross-charge;held.remove(t)
    closed.append({**tag,**t,'sell':prices[k][i],'exitCost':charge,'pnl':gross-charge-t['paid']})
  for order in orders:
   price=prices[order['k']][i];unit=price*(1+fee_buy+slip/10000)
   qty=math.floor(min(order['budget'],cash)/unit)
   if qty:
    cash-=qty*unit;fees+=qty*(unit-price)
    held.append({**order,'qty':qty,'units':qty,'buy':price,'paid':unit*qty})
  orders=[]
  equity=cash+sum(map(v,held));assert cash>=-1e-6
  daily.append({**tag,'date':d,'equity':equity,'cash':cash,'regime':regime[i-1]})
  if method=='equal':w,count=[.2]*5,0
  else:w,count=allocation(slip,first,regime[i] if method=='regime' else None)
  assert min(w)>=0 and sum(w)<=1+1e-9
  events.append({**tag,'date':d,'state':regime[i],'historyEnd':days[first-1] if method!='equal' else '', 'stateCount':count,**dict(zip(rules,w))})
  # Only new orders change. Respect prior unsold lots and scale competing orders pro rata.
  for rule,weight in zip(rules,w):
   free=max(0,weight*equity-sum(v(t) for t in held if t['strategy']==rule))
   pending=[]
   for x in opps[d]:
    if x['strategy']!=rule:continue
    base=.1 if stock=='fixed' else walk[slip,d,rule,x['k']]
    if base>0:pending.append({**x,'budget':equity*weight*base})
   total=sum(x['budget']for x in pending)
   if total and free:
    for x in pending:x['budget']*=min(1,free/total);orders.append(x)
  assert sum(x['budget']for x in orders)<=cash+.00001
 if not cut:
  assert not held and not orders
  assert abs(cash-capital-sum(x['pnl']for x in closed))<1e-4
 values=[x['equity'] for x in daily]
 return ({**tag,**stats(values,capital),'costs':fees,'trades':len(closed),'exposure':fmean(1-x['cash']/x['equity']for x in daily)},daily,closed,events)
def by_state(tag,values,dates,initial):
 prior=initial;groups=defaultdict(list)
 for d,v in zip(dates,values):
  label=regime[ix[d]-1];groups[label].append(v/prior-1);prior=v
 for label in states:
  r=groups[label]
  if r:yield {**tag,'state':label,'sessions':len(r),'compound':math.prod(1+x for x in r)-1,'mean':fmean(r)}
def comparison(tag,net,dates):
 out={**tag,'first':dates[0],'last':dates[-1],'return':net}
 for n,s in tri.items():
  b=s[ix[dates[-1]]]/s[ix[dates[0]]]-1
  out['tri'+n]=b;out['gap'+n]=net-b
 return out
def main():
 output=[];trades=[];curves=[];targets=[];slices=[];benchmarks=[];checks=0
 for window,slip in [('test',5),('test',0),('test',10),('recent',5)]:
  for method in ['equal','pooled','regime']:
   for stock in ['fixed','walk']:
    row,daily,closed,events=portfolio(window,slip,method,stock)
    dates=[x['date'] for x in daily];values=[x['equity'] for x in daily]
    tag=dict(window=window,slip=slip,strategy='Portfolio',policy=method+'-'+stock)
    output.append(row);trades.extend(closed);curves.extend(daily)
    if stock=='fixed':targets.extend(events)
    slices.extend(by_state(tag,values,dates,capital))
    benchmarks.append(comparison(tag,row['net'],dates))
    if slip==5 and window=='test':
     for cut in ['2021-07-01','2024-11-01']:
      _,part,_,_=portfolio(window,slip,method,stock,cut)
      assert part==daily[:len(part)];checks+=len(part)
 runs=defaultdict(list)
 for x in rows('equity'):runs[x['window'],int(x['slip']),x['strategy'],x['policy']].append((x['date'],float(x['equity'])))
 assert len(runs)==327
 for (window,slip,s,k),series in runs.items():
  dates,values=zip(*series)
  tag=dict(window=window,slip=slip,strategy=s,policy=k)
  benchmarks.append(comparison(tag,values[-1]/capital-1,dates))
  slices.extend(by_state(tag,values,dates,capital))
 for window in ['train','test','recent']:
  dates=[d for d in days if plan[window][0]<=d<=plan[window][1]]
  for n,l in tri.items():
   values=[l[ix[d]] for d in dates]
   slices.extend(by_state(dict(window=window,slip='',strategy='Nifty '+n+' TRI',policy='benchmark'),values,dates,values[0]))
 save('portfolios',output);save('portfolio-trades',trades);save('portfolio-equity',curves);save('strategy-budgets',targets)
 save('regime-performance',slices);save('relative-returns',benchmarks)
 print(len(output),'portfolios',len(trades),'trades',checks,'matching daily replay observations')
 for x in output:
  if x['slip']==5:print(x['window'],x['method'],x['stock'],*[round(100*x[k],2) for k in ['net','drawdown','vol','exposure']])
if __name__=='__main__':main()
