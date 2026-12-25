from inputs import *
from statistics import fmean,stdev
from functools import lru_cache
from collections import Counter
from datetime import date as Date

facts=list(csv.DictReader(open('../Broader/fundamentals.csv')))
for r in facts:
 for k in ('eps','book','quality'):r[k]=float(r[k])
core=json.loads(Path('../Broader/monthly.json').read_bytes())
extra=keys.copy()
keys=core['keys']+extra
audit=[]
root=Path('../Portfolio')
m=json.loads((root/'market.json').read_bytes());days=m['days'];idx={d:i for i,d in enumerate(days)}
ctx=json.loads((root/'context.json').read_bytes())['levels']
acts=json.loads(Path('../data/actions.json').read_bytes())['actions']
P={k:{i:float(v)for i,v,*_ in m['prices'][k]}for k in keys}
notices=list(csv.DictReader((root/'Results/notices.csv').open(encoding='utf-8-sig')))

for k in extra:
 notices.append(dict(symbol=k,order='2020-10-22' if k=='HEXAWARE' else '2020-03-05',eligible='outside study',event='2020-11-02' if k=='HEXAWARE' else '2020-03-20'))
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

_,div=prepare()
for x in div:core['dividends'][x['ex']+'|'+x['symbol']]=x['amount']
core['keys']=keys
core['exits']['2020-03-06']=extra[:3];core['exits']['2020-10-23']=['HEXAWARE']
plans={idx[d]:ranks(idx[d])for d in core['targets'] if d<'2020-10-22'}
for i in plans:
 core['targets'][days[i]]={s+t:weights(i,s,t) for s,t in [('Core','Equal'),('Blend','Equal'),('Blend','Kelly'),('Factors','Equal'),('Factors','Kelly')]}
Path('exit-basket.json').write_text(json.dumps(core,separators=(',',':')))
save('exit-signals',audit)
print(len(plans),'monthly selections recalculated')
