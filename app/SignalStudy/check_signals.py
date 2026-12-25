"""Reconstruct every training example and sizing input independently, broken down by strategy and trading friction."""
import csv,json,math,itertools,collections,statistics
from pathlib import Path
p=Path('Results')
def rows(f):
 with Path(f).open(encoding='utf-8-sig') as h:return list(csv.DictReader(h))
def key(x):return x['window'],x['strategy'],x['policy'],x['slip']
def close(x,y):
 assert math.isclose(float(x),float(y),rel_tol=1e-9,abs_tol=1e-10),(x,y)
prior={key(x):x for x in rows('prior-summary.csv')}
current=rows(p/'summary.csv')
assert len(prior)==len(current)==len(set(map(key,current)))==130
checks=0;out=[]
for x in current:
 old=prior[key(x)]
 if x['policy'] in ('equal','reduced','passive'):
  assert old==x,key(x)
  checks+=1
 baseline=prior.get((x['window'],x['strategy'],'equal',x['slip']),old)
 out.append({**{k:x[k] for k in ('window','strategy','policy','slip')},**{t+'_'+f:r[f] for f in ['return','drawdown','sharpe','trades','exposure','costs','final'] for t,r in [('equal',baseline),('previous',old),('current',x)]}})
assert checks==55
def write(f,a):
 with (p/f).open('w',newline='') as h:
  w=csv.DictWriter(h,fieldnames=list(a[0]));w.writeheader();w.writerows(a)
write('comparison.csv',out)
ref=collections.defaultdict(list)
for x in rows(p/'reference.csv'):
 assert x['reason']!='end' and x['signal']<x['entry']<x['exit']
 buy=float(x['buy'])*int(x['shares']);sell=float(x['sell'])*float(x['exitShares'])
 slip=float(x['slip'])/10000
 paid=buy*(1+.001+.00015+(.0000307+.000001+.000000001)*1.18+slip)
 net=sell*(1-.001-(.0000307+.000001+.000000001)*1.18-slip)-15.34
 close(x['paid'],paid);close(x['netReturn'],net/paid-1)
 ref[x['strategy'],x['slip']].append(x)
for a in ref.values():
 assert len({(x['symbol'],x['signal']) for x in a})==len(a)
 a.sort(key=lambda x:x['exit'])
moments=lambda:[0,0,0,0]
def add(m,t):
 m[0]+=1;m[1]+=t;m[2]+=t*t;m[3]+=int(t>0)
weights=rows(p/'weights.csv')
group=lambda x:(x['strategy'],x['slip'],x['policy'])
for (s,slip,policy),bucket in itertools.groupby(sorted(weights,key=group),key=group):
 a=ref[s,slip];i=0;pool=moments();stock=collections.defaultdict(moments);exits=set()
 for x in sorted(bucket,key=lambda v:v['date']):
  while i<len(a) and a[i]['exit']<=x['date']:
   v=a[i];r=float(v['netReturn'])
   add(pool,r);add(stock[v['symbol']],r);exits.add(v['exit']);i+=1
  local=stock[x['k']];n=local[0];m=i-n;ready=i>=20 and len(exits)>=5
  assert n==int(x['stockClosed']) and i==int(x['closed']) and int(x['exitDays'])==len(exits)
  assert (x['ready']=='true')==ready and x['lastExit']==(a[i-1]['exit'] if i else '')
  w=(n/(n+20) if m else 1) if n else 0
  close(w,x['stockShare'])
  def mix(j):return (local[j]/n*w if n else 0)+((pool[j]-local[j])/m*(1-w) if m else 0)
  if i:
   close(x['mean'],mix(1));close(x['sigma'],math.sqrt(max(0,mix(2)-mix(1)**2)))
   close(x['win'],mix(3));close(x['edge'],mix(1)*.5)
  else:assert x['edge']==''
  if not ready or mix(1)<=0:close(x['weight'],0)
  assert 0<=float(x['full'])<=.20000001
  close(x['weight'],float(x['full'])*{'full':1,'quarter':.25,'half':.5}[policy])
sample=[]
for s in sorted({x['strategy'] for x in weights}):
 a=[x for x in weights if x['strategy']==s and x['window']=='test' and x['policy']=='half' and x['slip']=='5']
 sample.append(dict(strategy=s,training_exits=int(a[0]['closed']),signals=len(a),cold=sum(x['ready']=='false' for x in a),nonpositive=sum(x['ready']=='true' and float(x['edge'])<=0 for x in a),allocated=sum(float(x['weight'])>1e-9 for x in a),last_exit=a[-1]['lastExit']))
write('learning.csv',sample)
msg=f'{len(weights):,} target decisions checked for timing, net means, dispersion, pooling, Kelly fractions and cash rules. All {checks} non-Kelly control summaries match the previous study exactly.'
print(msg);(p/'signal-check.txt').write_text(msg)

