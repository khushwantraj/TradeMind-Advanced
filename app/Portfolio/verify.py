"""Independent validation of controls, year-by-year selection and new position sizes."""
import csv, statistics as st, math
from pathlib import Path
from collections import defaultdict
p=Path('Results')
def read(name):
 with open(name,encoding='utf-8-sig') as f:yield from csv.DictReader(f)
def rows(f):return read(p/(f+'.csv'))
def key(x):return tuple(x[k] for k in ('window','strategy','slip','policy'))
def close(a,b):
 if a in (None,'') or b in (None,''):assert a in (None,'') and b in (None,''),(a,b)
 else:assert math.isclose(float(a),float(b),abs_tol=1e-10,rel_tol=1e-9),(a,b)
current={key(x):x for x in rows('summary')}
prior=list(read('previous327.csv'))
assert len(prior)==327 and len(current)==327
assert set(map(key,prior))==set(current)
with (p/'calendar-impact.csv').open('w',newline='') as out:
 w=csv.writer(out);w.writerow(['window','strategy','slip','policy','previousReturn','correctedReturn','previousSessions','correctedSessions'])
 for x in prior:
  y=current[key(x)]
  assert int(y['sessions'])==int(x['sessions'])+(x['window']!='train')
  w.writerow([*key(x),x['return'],y['return'],x['sessions'],y['sessions']])
history=defaultdict(list)
for x in rows('streams'):
 history[x['strategy'],x['slip'],x['policy']].append((x['date'],float(x['r'])))
folds={}
for f in rows('folds'):
 year=int(f['year'])
 def train(policy):
  a=[(t,r) for t,r in history[f['strategy'],f['slip'],policy] if year-3<=int(t[:4])<year]
  assert (a[0][0],a[-1][0],len(a))==(f['first'],f['last'],int(f['sessions']))
  v=[r for _,r in a]
  return st.mean(v),st.stdev(v)
 options=[]
 for k in [25,50,100]:
  name='adaptive'+str(k)
  m,s=train(name)
  score=m*math.sqrt(252)/s if s else None
  close(f[name],score)
  if s:options.append((score,k/100,s))
 _,frac,vol=max(options,key=lambda z:z[0],default=(None,0,0))
 eq=train('equal')[1]
 close(frac,f['fraction']);close(vol*math.sqrt(252),f['vol']);close(eq*math.sqrt(252),f['equalVol'])
 close(min(2,vol/eq) if eq else 0,f['multiplier'])
 folds[f['strategy'],f['slip'],str(year)]=f
assert len(folds)==95
n=0
for w in rows('weights'):
 if w['policy'] not in ('matched','walk','adaptive50'):continue
 n+=1
 f=folds.get((w['strategy'],w['slip'],w['date'][:4]))
 if w['policy']=='matched':
  close(float(f['multiplier'])/10,w['flat'])
  assert 0<=float(w['weight'])<=float(w['flat'])+1e-10
  continue
 assert w['lastExit']<=w['date']
 close(w['fraction'],.5 if w['policy']=='adaptive50' else f['fraction'])
 assert 0<=float(w['brake'])<=1
 close(w['weight'],float(w['fraction'])*float(w['full'])*float(w['brake']))
 if w['ready']=='false' or float(w['edge'] or 0)<=0:close(w['weight'],0)
for x in rows('comparison'):
 for policy,column in [('equal','equalAnnual'),('walk','kellyAnnual')]:
  y=current[x['window'],x['strategy'],x['slip'],policy]
  close(y['return'],x[policy])
  if float(x['target']):close(float(y['sharpe'])*float(x['target']),x[column])
msg=f'All 327 prior configurations rerun on the corrected calendar. Verified 95 annual selections, {n:,} sizing records and the equal-volatility calculations.'
print(msg);(p/'verification.txt').write_text(msg)
