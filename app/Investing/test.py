from inputs import *
from statistics import fmean,stdev
from functools import lru_cache
from collections import Counter
from datetime import date as Date
facts,div=prepare()
root=Path('../Portfolio')
m=json.loads((root/'market.json').read_bytes());days=m['days'];idx={d:i for i,d in enumerate(days)}
ctx=json.loads((root/'context.json').read_bytes())['levels']
acts=json.loads(Path('../data/actions.json').read_bytes())['actions']
P={k:{i:float(v)for i,v,*_ in m['prices'][k]}for k in keys}
notices=list(csv.DictReader((root/'Results/notices.csv').open(encoding='utf-8-sig')))
cashdiv=Counter()
for x in div:
 assert x['ex'] in idx
 cashdiv[idx[x['ex']],x['symbol']]+=x['amount']
def split(k,i):return acts.get(k,{}).get(days[i],[1])[0]
def ok(k,d):return not any(x['symbol']==k and x['order']<=d<x['eligible'] for x in notices)
A={}
for k in keys:
 f=1;A[k]={}
 for i,v in P[k].items():
  f*=split(k,i) or 1;A[k][i]=v*f
def normalize(a):
 order=sorted(a,key=a.get)
 return {k:(order.index(k)+1)/len(a) for k in order}
def ranks(i):
 d=days[i];names=[k for k in keys if ok(k,d)]
 values={k:[A[k][i]/A[k][i-n]-1 for n in (63,126,252)]for k in names}
 mom=[normalize({k:v[j]for k,v in values.items()})for j in range(3)]
 blend={k:fmean(a[k] for a in mom)for k in names}
 qual={};value={};risk={};versions={}
 for k in names:
  a=[r for r in facts if r['symbol']==k and r['published']<d and (Date.fromisoformat(d)-Date.fromisoformat(r['end'])).days<=550]
  if not a:continue
  r=max(a,key=lambda z:(z['end'],z['published']))
  if any(x['symbol']==k and r['end']<x['event']<=d for x in notices):continue
  mult=math.prod(v[0]for t,v in acts.get(k,{}).items()if r['end']<t<=d)
  assert mult>0
  qual[k]=r['quality'];value[k]=r['eps']/mult/P[k][i];versions[k]=r
  risk[k]=-stdev(A[k][j]/A[k][j-1]-1 for j in range(i-125,i+1))
 same={k:blend[k]for k in qual}
 factors=list(map(normalize,[same,qual,value,risk]))
 combo={k:fmean(x[k]for x in factors)for k in qual}
 assert len(combo)>=10,(d,len(combo))
 top=lambda a:sorted(a,key=lambda k:(-a[k],k))[:10]
 for k in names:
  audit.append(dict(signal=d,symbol=k,r63=values[k][0],r126=values[k][1],r252=values[k][2],blend=blend[k],statement=versions.get(k,{}).get('file'),published=versions.get(k,{}).get('published'),quality=qual.get(k),yieldEPS=value.get(k),lowVol=risk.get(k),score=combo.get(k),selected=k in top(combo)))
 return {'Core':names,'3M':top(mom[0]),'6M':top(mom[1]),'12M':top(mom[2]),'Blend':top(blend),'Matched':top(same),'Factors':top(combo)}
@lru_cache(None)
def kelly(i,names):
 series=[[A[k][j]/A[k][j-1]-1 for j in range(i-251,i+1)]for k in names]
 mu=[fmean(r) for r in series]
 h=[[sum((a-u)*(b-v) for a,b in zip(x,y))/251+.25*u*v for v,y in zip(mu,series)]for u,x in zip(mu,series)]
 # Pairwise coordinate ascent including cash, retaining the simplex constraint.
 n=len(names);w=[0.]*n+[1.]
 for _ in range(1500):
  g=[u*.5-sum(a*b for a,b in zip(row,w)) for row,u in zip(h,mu)]+[0.]
  buy=max((j for j in range(n+1) if j==n or (w[j]<.2-1e-12 and mu[j]>0)),key=g.__getitem__)
  sell=min((j for j in range(n+1) if w[j]>1e-12),key=g.__getitem__)
  if g[buy]-g[sell]<1e-10:break
  H=lambda a,b:h[a][b] if max(a,b)<n else 0
  move=min(w[sell],(.2 if buy<n else 1)-w[buy],(g[buy]-g[sell])/max(1e-15,H(buy,buy)+H(sell,sell)-2*H(buy,sell)))
  w[buy]+=move;w[sell]-=move
 assert abs(sum(w)-1)<1e-7 and max(w[:-1])<=.20000001
 return dict(zip(names,w))
def weights(i,method,policy):
 groups=plans[i];core=groups['Core'];name=method.replace('70+','')
 names=groups[name];mix=.7 if method.startswith('70+')else 0
 base=kelly(i,tuple(names))if policy=='Kelly'else dict.fromkeys(names,1/len(names))
 return {k:mix/len(core)+(1-mix)*base.get(k,0) for k in core}
def run(window,lo,hi,method,policy,slip,cut=None):
 tag=dict(window=window,rule=method,sizing=policy,slip=slip)
 capital=cash=peak=1000000;income=costs=dd=exposure=0;qty=Counter();n=0;path=[];prev=capital;rr=[]
 fee=.001+(.0000307+.000001+.000000001)*1.18+slip/10000
 for i in range(lo,(cut or hi)+1):
  d=days[i];signal=days[i-1]
  for k in list(qty):
   if not qty[k]:continue
   income+=qty[k]*cashdiv[i,k]
   assert split(k,i)>0
   qty[k]*=split(k,i);assert qty[k].is_integer() if isinstance(qty[k],float) else True
   qty[k]=int(qty[k])
  target=None
  if i==hi:target={}
  elif i==lo or (method!='Static' and i-1 in plans):
   w=weights(i-1,'Core' if method=='Static' else method,policy)
   equity=cash+sum(q*P[k][i-1]/split(k,i) for k,q in qty.items() if q)
   target={k:int(equity*v*split(k,i)/P[k][i-1])for k,v in w.items()}
  for x in notices:
   if x['close']==d:
    if target is None:target=dict(qty)
    target[x['symbol']]=0
  if target is not None:
   buys={k:target.get(k,0)-qty[k] for k in keys if target.get(k,0)>qty[k]}
   def fill(k,q):
    nonlocal cash,costs,n
    if not q:return
    price=P[k][i];charge=abs(q)*price*(fee+(.00015 if q>0 else 0))+(15.34 if q<0 else 0)
    cash-=q*price+charge;qty[k]+=q;costs+=charge;n+=1
    assert qty[k]>=0 and cash>=-.0001
    if slip==5 and not cut:orders.append({**tag,'signal':signal,'date':d,'symbol':k,'qty':q,'price':price,'cost':charge})
   for k in keys:
    if qty[k]>target.get(k,0):fill(k,target.get(k,0)-qty[k])
   total=sum(q*P[k][i]*(1+fee+.00015) for k,q in buys.items())
   if total:
    scale=min(1,cash/total)
    for k,q in buys.items():fill(k,int(q*scale))
  holdings=sum(q*P[k][i] for k,q in qty.items() if q)
  equity=cash+income+holdings
  exposure+=holdings/equity;peak=max(peak,equity);dd=min(dd,equity/peak-1);rr.append(equity/prev-1);prev=equity
  path.append(equity)
  if slip==5 and not cut:daily.append({**tag,'date':d,'cash':cash,'dividends':income,'equity':equity})
 if cut:return path
 assert not holdings
 benchmarks=[ctx[days[hi]][j]/ctx[days[lo]][j]-1 for j in (0,1)]
 net=equity/capital-1
 return {**tag,'first':days[lo],'last':days[hi],'net':net,'priceOnly':cash/capital-1,'final':equity,'dividends':income,'costs':costs,'orders':n,'drawdown':dd,'exposure':exposure/len(rr),'sharpe':fmean(rr)*math.sqrt(252)/stdev(rr) if stdev(rr) else None,'tri50':benchmarks[0],'tri200':benchmarks[1],'gap200':net-benchmarks[1]},path
audit=[];summary=[];orders=[];daily=[]
plans={i-1:ranks(i-1) for i,d in enumerate(days) if d>='2020' and days[i-1][:7]!=d[:7]}
for window,lo,hi in [('test',idx['2020-01-01'],idx['2025-12-31']),('recent',idx['2026-01-01'],idx['2026-12-17'])]:
 for method in ['Static','Core','3M','6M','12M','Blend','Matched','Factors','70+Blend','70+Factors']:
  for policy in (['Equal'] if method in ('Static','Core')else ['Equal','Kelly']):
   for slip in [5,0,10]:
    x,path=run(window,lo,hi,method,policy,slip);summary.append(x)
    if slip==5:
     cut=lo+(hi-lo)//2
     assert run(window,lo,hi,method,policy,slip,cut)==path[:cut-lo+1]
     print(window,method,policy,*[round(x[k]*100,2) for k in ('net','drawdown','gap200')])
save('results',summary);save('signals',audit);save('orders',orders);save('daily',daily)
print(len(summary),len(daily),len(orders))
inputs=dict(keys=keys,exits={x['close']:x['symbol'] for x in notices},
            dividends={days[i]+'|'+k:v for (i,k),v in cashdiv.items() if v},
            targets={days[i]:{method+policy:weights(i,method,policy)
                      for method in ['Core','3M','6M','12M','Blend','Matched','Factors','70+Blend','70+Factors']
                      for policy in (['Equal'] if method=='Core' else ['Equal','Kelly'])} for i in plans})
Path('monthly.json').write_text(json.dumps(inputs,separators=(',',':')))
