from pathlib import Path
import csv,json,os,math,re,hashlib,xml.etree.ElementTree as ET,collections
from statistics import stdev,fmean
from functools import lru_cache
from datetime import date as Date,datetime
os.chdir(Path(__file__).parent)
def load(p):return json.loads(Path(p).read_bytes())
def rows(p):return list(csv.DictReader(open(p,encoding='utf-8-sig')))
def csvout(p,a):
 if not a:return
 with open(p,'w',newline='',encoding='utf8') as h:
  w=csv.DictWriter(h,fieldnames=list(a[0]));w.writeheader();w.writerows(a)
members=collections.defaultdict(dict)
for x in rows('snapshot/records/constituents.csv'):
 if x['as_of']>='2019-12':
  assert x['status']=='Match'
  members[x['as_of']][x['symbol']]=float(x['exchange_close'])
folder=Path('filings')
keys=sorted(set().union(*members.values()))
src=Path('../Broader/inputs.py').read_text()
src=src[src.index('def save'):src.index('if __name__')].replace('[False,True]','[False]').replace("items=json.loads(f.read_bytes())","if not f.exists():continue\n   items=json.loads(f.read_bytes())").replace("end<'2019'","end>'2021-12-31' or end<'2019'").replace("range(2020,2027)","range(2020,2023)").replace("if r['series']","if date(r['exDate'])>'2022-04-30' or r['series']")
src=src.replace("amounts=re.findall", "s=re.sub(r'Special Dividend[- ]+(?=[0-9])','Special Dividend Rs ',s,flags=re.I)\n   amounts=re.findall")
# VEDL board notice dated 2 March 2022, https://www.vedantalimited.com/public/uploads/7186/Intimation-Declaration-of-3rd-interim-dividend.pdf
src=src.replace("amounts=re.findall","amounts=['13'] if k=='VEDL' and r['exDate']=='09-Mar-2022' and s=='Interim Dividend' else re.findall")
exec(src)
facts,div=prepare()
m=load('../Portfolio/market.json');days=m['days'];idx={d:i for i,d in enumerate(days)}
acts=load('../data/actions.json')['actions']
P={k:{i:float(p) for i,p,*_ in m['prices'][k]} for k in keys}
isin={k:{i:id for i,_,_,id in m['prices'][k]} for k in keys}
notices=rows('../Portfolio/Results/notices.csv')
for k in keys:
 for date_,ev in acts.get(k,{}).items():
  if not ev[0]:notices.append(dict(symbol=k,order=date_,eligible=date_,event=date_))
audit=[]
r=Path('snapshot/Dynamic/ranking.py').read_text()
exec(r[r.index('def split'):r.index('_,div=prepare')])
def bad(k,i):
 if not ok(k,days[i]):return 'notice'
 for j in range(i-252,i+1):
  if j not in P[k]:return 'history'
  if j==i-252:continue
  a=split(k,j)
  if not a or a%1 or abs(P[k][j]*a/P[k][j-1]-1)>.25:return 'action or jump'
  if isin[k][j] and isin[k][j-1] and isin[k][j]!=isin[k][j-1] and a==1:return 'ISIN'
 return ''
tri={x['date']:float(x['Nifty 200 TRI']) for x in rows('snapshot/Portfolio/benchmarks.csv')}
plans={};targets={};cuts=[];log=[];pool=set()
renames=[]
for d,universe in sorted(members.items()):
 i=idx[d];assert len(universe)>=200 and days[i+1][:7]!=d[:7]
 keys=[]
 for k,p in universe.items():
  if i in P[k]:assert P[k][i]==p
  reason=bad(k,i)
  if reason:cuts.append(dict(signal=d,symbol=k,reason=reason))
  else:keys.append(k)
 pool.update(keys)
 start=days[i+1];end=max(t for t in days if t[:7]==start[:7])
 risk=lambda n:stdev(tri[days[j]]/tri[days[j-1]]-1 for j in range(i-n+1,i+1))
 breadth=sum(A[k][i]>fmean(A[k][j] for j in range(i-199,i+1)) for k in keys)/len(keys)
 policy='Factors' if risk(63)>risk(252) else 'Breadth' if breadth>=.6 or breadth<=.4 else 'Trend'
 mom=policy=='Breadth' and breadth>.5 or policy=='Trend' and tri[d]>fmean(tri[t] for t in days[i-199:i+1])
 plans[i]=ranks(i)
 reasons=set()
 for k in keys:
  if not mom and not (folder/(k+'.json')).exists():reasons.add('missing filing index '+k)
  for j in range(i+1,idx[end]+1):
   if j not in P[k] and isin[k].get(j-1):
    matches=[s for s in isin if s!=k and isin[s].get(j)==isin[k][j-1] and j-1 not in P[s]]
    if len(matches)==1:
     other=matches[0]
     if all(z in P[other] and isin[other][z]==isin[k][j-1] and not acts.get(other,{}).get(days[z]) and not any(v['symbol']==other and v['ex']==days[z] for v in div) for z in range(j,idx[end]+1)):
      renames.append(dict(symbol=k,new=other,day=days[j],isin=isin[k][j-1],end=end))
      break
   if j not in P[k] or not split(k,j) or split(k,j)%1 or abs(P[k][j]*split(k,j)/P[k][j-1]-1)>.25:
    reasons.add('price or action '+k);break
 log.append(dict(signal=d,start=start,end=end,reported=len(universe),eligible=len(keys),factorNames=sum(x['signal']==d and x['score']!=None for x in audit),breadth=breadth,policy=policy,holding='Blend' if mom else 'Factors',blocked=' | '.join(sorted(reasons))))
 targets[d]={s+t:weights(i,s,t) for s,t in [('Core','Equal'),('Blend','Equal'),('Blend','Kelly'),('Factors','Equal'),('Factors','Kelly')]}
csvout('renames.csv',renames);csvout('coverage.csv',log);csvout('exclusions.csv',cuts);csvout('rankings.csv',audit)
dv=collections.Counter()
for x in div:dv[x['ex']+'|'+x['symbol']]+=x['amount']
Path('monthly.json').write_text(json.dumps(dict(keys=sorted(pool),targets=targets,exits={},dividends=dv)))

