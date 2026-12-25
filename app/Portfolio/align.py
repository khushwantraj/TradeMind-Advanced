"""Build a new study tape, preserving the earlier study files unchanged."""
import json,gzip,hashlib,csv
from pathlib import Path
raw=Path('../records/market.json').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='4b904bd4aacd9a2b7905eb3b8b3e272bd17f5ae6e583962727d9b85df29a8ec5'
m=json.loads(raw);dates=m['days']
tri=list(csv.DictReader(open('benchmarks.csv')))
all_dates=[x['date'] for x in tri]
assert all_dates==sorted(set(all_dates)) and set(dates)<=set(all_dates)
assert all(float(x['Nifty 50 TRI'])>0 and float(x['Nifty 200 TRI'])>0 for x in tri)
idx={d:i for i,d in enumerate(all_dates)}
extra={d:json.loads(gzip.decompress(Path('exchange',d+'.gz').read_bytes())) for d in set(all_dates)-set(dates)}
assert sorted(extra)==['2012-01-07','2020-02-01','2026-11-08']
refs=dict(zip(dates,m['refs']))
for d,(url,h,rows) in extra.items():refs[d]=[url,h]
for k,quotes in m['prices'].items():
 for x in quotes:x[0]=idx[dates[x[0]]]
 for d,(_,_,rows) in extra.items():
  if k in rows:quotes.append([idx[d],*rows[k]])
 quotes.sort()
m['days']=all_dates;m['refs']=[refs[d] for d in all_dates]
tape=json.dumps(m,separators=(',',':')).encode()
Path('market.json').write_bytes(tape)
print(len(all_dates),hashlib.sha256(tape).hexdigest())
