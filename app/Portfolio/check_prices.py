"""Compare the study panel with saved raw daily EQ extracts and source IDs."""
import json,csv,gzip,hashlib,sys
from pathlib import Path
base=Path(sys.argv[1])
m=json.loads(Path('market.json').read_bytes())
keys=json.loads(Path('Results/report.json').read_bytes())['keys']
panel={k:{i:[p,v,isin] for i,p,v,isin in m['prices'][k]} for k in keys}
n=0
for i,d in enumerate(m['days']):
 url,h,q=json.loads(gzip.decompress(((Path('exchange') if (Path('exchange')/(d+'.gz')).exists() else base)/(d+'.gz')).read_bytes()))
 assert [url,h]==m['refs'][i],d
 for k in keys:
  assert q.get(k)==panel[k].get(i),(k,d)
  n+=int(k in q)
for y,(url,h) in json.loads(Path('../data/actions.json').read_bytes())['meta'].items():assert hashlib.sha256(Path('../data/act'+y).read_bytes()).hexdigest()==h
msg=f'{n:,} EQ observations across {len(keys)} symbols checked against {len(m["days"]):,} saved daily NSE extracts. All 15 annual corporate-action file hashes match.'
Path('Results/price-check.txt').write_text(msg)
print(msg)
