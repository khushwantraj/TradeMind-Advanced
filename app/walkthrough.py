from pathlib import Path
import json,base64,csv,zipfile,html
p=Path('Inder walkthrough')
def rows(f):
 with (p/(f+'.csv')).open(encoding='utf-8-sig') as h:return list(csv.DictReader(h))
def img(f):return 'data:image/png;base64,'+base64.b64encode((p/(f+'.png')).read_bytes()).decode()
a,b=rows('equal-trades'),rows('half-trades')
w=rows('half-weights')
r={x['date']:x['source'] for x in csv.DictReader(open('records/reports.csv'))}
trades=[]
for x,y,h in zip(a,b,w,strict=True):
 assert all(x[k]==y[k] for k in ('signal','entry','exit','symbol','entryClose','exitClose'))
 assert h['date']==x['signal'] and h['symbol']==x['symbol']
 trades.append(dict(x,half=y['shares'],halfPnl=y['pnl'],weight=h['target'],entrySource=r[x['entry']],exitSource=r[x['exit']]))
assert len(trades)==10
eq=[]
for u,v in zip(rows('equal-equity'),rows('half-equity'),strict=True):
 assert u['date']==v['date']
 eq.append([u['date'],round(float(u['e']),2),round(float(v['e']),2)])
with (p/'matched-trades.csv').open('w',encoding='utf-8-sig',newline='') as f:
 keys=['symbol','signal','entry','exit','sessions','entryClose','exitClose','shares','pnl','weight','half','halfPnl','entrySource','exitSource']
 wr=csv.writer(f);wr.writerow(keys[:7]+['equal_shares','equal_pnl','half_kelly_target_fraction','half_kelly_shares','half_kelly_pnl','entry_NSE','exit_NSE'])
 for t in trades:wr.writerow([round(float(t[k]),2) if k in ['pnl','halfPnl'] else t[k] for k in keys])
s=Path('walkthrough-template.html').read_text(encoding='utf8')
for k,v in {'TRADES':trades,'EQ':eq,'SHOTS':[img(n)for n in ['01-strategy','02-response','05-comparison','06-sizing','07-trades']]}.items():s=s.replace('__'+k+'__',json.dumps(v,separators=(',',':')))
(p/'Walkthrough.html').write_text(s,encoding='utf8')
with zipfile.ZipFile('Inder demo.zip','w',compression=zipfile.ZIP_DEFLATED) as z:
 for f in p.iterdir():
  if f.suffix in ('.html','.csv','.json','.png'):z.write(f,f.name)
with zipfile.ZipFile('Inder demo.zip') as z: assert z.testzip() is None
print('Checked',len(trades),'trades and',len(eq),'sessions')
