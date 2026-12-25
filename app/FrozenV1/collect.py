from pathlib import Path
import os,csv,json
os.chdir(Path(__file__).parent)
src=Path('../Broader/fetch.py').read_text()
src=src[:src.index('keys=')]+src[src.index('def get('):src.index("if __name__")]
src=src.replace('17-12-2026','31-03-2022').replace("<2019","not in (2019,2020,2021)")
exec(src)
names=sorted({x['symbol'] for x in csv.DictReader(open('snapshot/records/constituents.csv')) if x['as_of']>='2019-12' and x['series']=='EQ'})
for k in names:
 for p in Path('../Broader/filings').glob(k+'*'):
  if p.name==k+'.json' or p.name.startswith(k+'-') and p.name[len(k)+1:-4].isdigit():
   if not (folder/p.name).exists():(folder/p.name).write_bytes(p.read_bytes())
with cf.ThreadPoolExecutor(4) as pool:list(pool.map(fetch,names))

