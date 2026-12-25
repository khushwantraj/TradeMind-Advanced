"""Separate accounting pass and matched annual comparisons using original daily closes."""
import math,json,csv,statistics,collections
from pathlib import Path
p=Path('Results')
def rows(f):
 with (p/(f+'.csv')).open(encoding='utf-8-sig') as h:yield from csv.DictReader(h)
data=json.loads((p/'report.json').read_bytes())
m=json.loads(Path('market.json').read_bytes())
ca=json.loads(Path('../data/actions.json').read_bytes())['actions']
dates=m['days'];indices={d:i for i,d in enumerate(dates)}
prices={k:{dates[i]:float(v) for i,v,*_ in m['prices'][k]} for k in data['keys']}
def key(x):return (x['window'],x['strategy'],x['policy'])
def check(a,b,tol=1e-5):assert abs(float(a)-float(b))<tol,(a,b)
trades=collections.defaultdict(dict)
events=data['events']
for x in rows('trades'):
 s=x['symbol'];a=x['entry'];b=x['exit'];q=int(x['shares'])
 assert a<b and x['window'] in ('train','test','recent')
 check(x['buy'],prices[s][a]);check(x['sell'],prices[s][b])
 check(indices[b]-indices[a],x['sessions'])
 if x['policy']!='passive':
  assert indices[x['signal']]+1==indices[a] and 0<int(x['sessions'])<=10
  if x['reason']=='scheduled':assert int(x['sessions'])==10
  assert float(x['weight'])<=.20000001
  if x['policy']=='half':assert float(x['weight'])<=.10000001
  if x['policy']=='quarter':assert float(x['weight'])<=.05000001
 for ev in events:
  if s==ev['k']:assert not(a<ev['ex']<=b)
 ratio=math.prod(f for d,(f,_) in ca.get(s,{}).items() if a<d<=b)
 check(x['exitShares'],q*ratio)
 buy=q*prices[s][a];sell=q*ratio*prices[s][b]
 fees=buy*.00015+(buy+sell)*(.001+(.0000307+.000001+.000000001)*1.18)+15.34
 slip=(buy+sell)*.0005
 check(fees,x['fees']);check(slip,x['slippage'])
 check(x['pnl'],sell-buy-fees-slip)
 k=key(x);idx=(s,a,b)
 assert idx not in trades[k];trades[k][idx]=x
eq=collections.defaultdict(list)
for x in rows('equity'):
 if x['slip']=='5':eq[key(x)].append((x['date'],float(x['equity']),float(x['cash'])))
base={key(t):t for t in data['totals'] if t['slip']==5}
for k,t in base.items():
 items=trades[k]
 assert len(items)==t['trades'],k
 check(sum(float(x['pnl']) for x in items.values())+1e6,t['final'])
 check(sum(float(x['fees'])+float(x['slippage']) for x in items.values()),t['costs'])
 if k[2]!='passive':assert set(items)<=set(trades[k[:2]+('equal',)])
 assert len(eq[k])==t['sessions']
 check(eq[k][-1][1],t['final'])
 prev=peak=1e6;dd=0;rets=[]
 for d,v,cash in eq[k]:
  assert -.001<=cash<=v+.001
  rets.append(v/prev-1);prev=v;peak=max(peak,v);dd=min(dd,v/peak-1)
 check(dd,t['drawdown'])
 check(statistics.stdev(rets)*math.sqrt(252),t['vol'])
 if statistics.stdev(rets):check(statistics.mean(rets)/statistics.stdev(rets)*math.sqrt(252),t['sharpe'])
 else:assert t['sharpe'] is None
 check(math.prod(1+y['return'] for y in data['yearly'] if key(y)==k),t['final']/1e6)
for x in rows('weights'):
 if x['policy']!='half' or x['slip']!='5' or x['window']!='test':continue
 assert indices[x['date']]-indices[x['from']]==252
 check(x['target'] if 'target' in x else x['weight'],float(x['full'])/2)
 s=x['k'];d=x['date']
 t=next((t for (k,a,b),t in trades[key(x)].items() if s==k and d==t['signal']),None)
 if t:check(x['weight'],t['weight'])
summary=[]
for name,_ in data['protocol']['strategies']:
 u=('test',name)
 a,b=[base[u+(k,)] for k in ['equal','walk']]
 ys={k:{y['year']:y['return'] for y in data['yearly'] if key(y)==u+(k,)} for k in ['equal','walk']}
 alpha=[]
 for k in ['equal','walk']:
  v=[1e6]+[x[1] for x in eq[u+(k,)]]
  alpha.append([math.log(v[i]/v[i-1])for i in range(1,len(v))])
 diff=[y-x for x,y in zip(*alpha)]
 avg=statistics.mean(diff);n=len(diff);z=[x-avg for x in diff]
 cov=lambda lag:sum(z[t]*z[t-lag]for t in range(lag,n))/n
 se=math.sqrt((cov(0)+2*sum((1-lag/21)*cov(lag) for lag in range(1,21)))/n)
 summary.append(dict(strategy=name,rupees=b['final']-a['final'],return_pp=100*(b['return']-a['return']),drawdown_relief_pp=100*(b['drawdown']-a['drawdown']),sharpe_delta=b['sharpe']-a['sharpe'],years_ahead=sum(ys['walk'][y]>ys['equal'][y]for y in ys['walk']),annual_log_gap_pp=avg*25200,lower95_pp=(avg-1.96*se)*25200,upper95_pp=(avg+1.96*se)*25200))
with (p/'paired.csv').open('w',newline='') as h:
 w=csv.DictWriter(h,fieldnames=list(summary[0]));w.writeheader();w.writerows(summary)
print('PASS',sum(map(len,trades.values())),'trade records checked across',len(base),'baseline runs. Checks include archived closes, split and bonus ratios, fees, trade dates, wealth, Sharpe, drawdown, compounding and matching opportunity sets.')
(p/'accounts.txt').write_text(f"{sum(map(len,trades.values())):,} closed trades checked across {len(base)} base runs against saved closes, action ratios, costs, timing, daily risk and final balances.")

