"""Collect the TotalReturnsIndex field only from the Nifty Indices public historical data form."""
import csv,json,datetime as dt,urllib.request as u,hashlib,concurrent.futures as cf,time,math,sys
from pathlib import Path
folder=Path('indices');folder.mkdir(exist_ok=True)
url='https://www.niftyindices.com/BackPage/getTotalReturnIndexString'
headers={'User-Agent':'Mozilla/5.0','Content-Type':'application/json; charset=utf-8','Referer':'https://www.niftyindices.com/reports/historical-data','X-Requested-With':'XMLHttpRequest','Origin':'https://www.niftyindices.com','Accept':'application/json, text/javascript, */*; q=0.01'}
days=json.loads(Path('../records/market.json').read_bytes())['days']
def load(pair):
 n,y=pair
 name=f'NIFTY {n}'
 end=dt.date.fromisoformat(min(days[-1],f'{y}-12-31')).strftime('%d-%b-%Y')
 start=f'01-Jan-{y}'
 body=json.dumps({"cinfo":"{'name':'%s','startDate':'%s','endDate':'%s','indexName':'%s'}"%(name,start,end,name)}).encode()
 path=folder/f'{n}-{y}.json'
 for attempt in range(3):
  try:
   raw=path.read_bytes() if path.exists() else u.urlopen(u.Request(url,body,headers),timeout=35).read()
   result=json.loads(raw)
   if not isinstance(result,list) or not result:raise ValueError(str(raw[:100]))
   obs={}
   for rec in result:
    day=dt.datetime.strptime(rec['Date'],'%d %b %Y').date().isoformat()
    v=rec['TotalReturnsIndex']
    if rec['Index Name'].upper().strip()!=name or day in obs or int(day[:4])!=y or day>days[-1] or not (float(v)>0 and math.isfinite(float(v))):raise ValueError(rec)
    obs[day]=v
   if not path.exists():path.write_bytes(raw)
   print(n,y,len(obs),min(obs),max(obs),flush=True)
   return n,obs,[path.name,name,start,end,len(obs),hashlib.sha256(raw).hexdigest(),url,body.decode()]
  except Exception as e:
   print('Failed',pair,repr(e)[:200],flush=True)
   if path.exists() or attempt==2:raise
   time.sleep(3)
pairs=[(n,y)for n in (50,200) for y in range(max(2012,int(days[0][:4])),int(days[-1][:4])+1)]
if '--offline' in sys.argv:assert all((folder/f'{n}-{y}.json').exists() for n,y in pairs)
data={50:{},200:{}}
with cf.ThreadPoolExecutor(3) as pool:
 jobs=[pool.submit(load,k)for k in pairs]
 with open('index-files.csv','w',newline='') as h:
  w=csv.writer(h);w.writerow(['file','name','start','end','rows','sha256','source','request'])
  for j in jobs:
   n,obs,meta=j.result();data[n].update(obs);w.writerow(meta)
with open('benchmarks.csv','w',newline='') as h:
 w=csv.writer(h);w.writerow(['date','Nifty 50 TRI','Nifty 200 TRI'])
 for d in sorted(set(days)|set(data[50])|set(data[200])):w.writerow([d,data[50].get(d),data[200].get(d)])
for n,a in data.items():
 missing=sorted(set(days)-set(a));extra=sorted(set(a)-set(days))
 print(n,len(a),'missing',len(missing),missing[:15],'extra',len(extra),extra[:15])
