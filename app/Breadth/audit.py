from pathlib import Path
import os
os.chdir(Path(__file__).parent)
v=Path('../Timing/verify.py').read_text()
v=v[:v.index('for x in S:')]+"""targets={str(len(t['keys'])):t['targets'] for t in (json.load(open('../'+p+'.json')) for p in ['Investing/monthly','Broader/monthly','Dynamic/exit-basket'])}
assert len(S)==756
hist=collections.defaultdict(list)
for x in S:
 d=x['signal'];i=days.index(d)
 assert x['date']==days[i+1]
 changes=[tri[days[j]][1]/tri[days[j-1]][1]-1 for j in range(i-62,i+1)]
 vol=statistics.stdev(changes)*math.sqrt(252)
 check(vol,x['vol']);check(min(1,.15/vol),x['risk'])
 members=targets[x['basket']][d]['CoreEqual']
 above=0
 for a in members:
  scale=1;total=0
  for day in reversed(days[i-199:i+1]):
   total+=prices[a][day]/scale
   scale*=act.get(a,{}).get(day,[1])[0]
  above+=prices[a][d]*200>total
 check(above/len(members),x['breadth'])
 state=1 if above*2>len(members) else -1 if above*2<len(members) else 0
 check(state,x['state'])
 for k,f in [(state,'conditional'),('all','pooled')]:
  h=hist[x['basket'],x['slip'],k]
  check((1+sum(h))/(len(h)+2),x[f])
  if x['mom']:
   a,b=float(x['mom']),float(x['fac'])
   h.append(.5 if a==b else int(a>b))
for x in rows('../Dynamic/results'):
 if x['method']=='Fixed':
  y=R[x['basket'],x['slip'],x['period'],'Fixed','0',x['sizing']]
  for k in ['net','monthly','tri50','tri200']:check(x[k],y[k])
for x in rows('../Timing/results'):
 if x['rule'] in ['Momentum','Four'] and x['guard']=='0':check(x['net'],R[key(x)]['net'])
"""+v[v.index('for k,x in R.items():'):v.index("for p in ['test'")]
Path('verify.py').write_text(v.replace('==360','==432').replace('==40','==48'))

