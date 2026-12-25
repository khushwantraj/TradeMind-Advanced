"""Derive the action register from the saved, unmodified NSE JSON files."""
from pathlib import Path
import json,csv,re,datetime,hashlib,collections
D=Path('data')
m=json.loads(Path('records/market.json').read_bytes())
assert m['days']==sorted(set(m['days'])) and len(m['days'])==len(m['refs'])
assert len(m['prices'])==423 and m['days'][-1]=='2026-12-17'
actions={};meta={};counts=collections.Counter()
with (D/'actions.csv').open('w',newline='',encoding='utf-8-sig') as f:
 w=csv.writer(f);w.writerow(['symbol','ex_date','description','share_multiplier','source','source_sha256'])
 for y in range(2012,2027):
  url='https://www.nseindia.in/api/corporates-corporateActions?index=equities&from_date=01-01-'+str(y)+'&to_date='+('31-12-' if y!=2026 else '17-12-')+str(y)
  b=(D/f'act{y}').read_bytes()
  meta[y]=[url,hashlib.sha256(b).hexdigest()]
  for r in json.loads(b):
   k=r['symbol']
   if r['series']!='EQ' or k not in m['prices']:continue
   s=r['subject'].strip()
   if not re.search('bonus|spl(i)?t|sub.?divisi|right|merg|scheme|arrange|amalgam|capital red|consolida|spin.off|restruct|capital reduc|reduction of|face value',s,re.I):continue
   date=datetime.datetime.strptime(r['exDate'],'%d-%b-%Y').date().isoformat()
   assert date.startswith(str(y))
   action=0
   bonus=re.search(r'\bbonus\s*(?:issue)?[\s-]*(\d+)\s*:\s*(\d+)',s,re.I)
   split=re.search(r'(?:spl(?:i)?t|sub.?division).*?(?:rs|re)\.?\s*(\d+(?:\.\d+)?).*?\bto\s*(?:rs|re)\.?\s*(\d+(?:\.\d+)?)',s,re.I)
   if not re.search('right|merg|scheme|arrange|amalgam|prefer|debenture|reduction|warrant',s,re.I):
    if bonus and not re.search('spl(i)?t',s,re.I):action=1+int(bonus[1])/int(bonus[2])
    elif split and not re.search('bonus',s,re.I):action=float(split[1])/float(split[2])
   if not 1<action<=100:action=0
   rows=actions.setdefault(k,{})
   if date in rows:action=0;s=rows[date][1]+' / '+s
   rows[date]=[action,s]
   counts['ratio' if action else 'boundary']+=1
   w.writerow([k,date,s,action or 'Review needed',*meta[y]])
(D/'actions.json').write_text(json.dumps(dict(actions=actions,meta=meta),separators=(',',':')).replace('<','\\u003c'))
print(counts)
for k in ['TCS','INFY','HDFCBANK','RELIANCE','ITC','ICICIBANK','SBIN']:print(k,actions.get(k))

