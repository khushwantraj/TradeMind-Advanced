import concurrent.futures as cf,csv,io,json,datetime as dt,urllib.request as u,zipfile,gzip,hashlib,time,pathlib,threading
P=pathlib.Path
folder=P('exchange')
folder.mkdir(exist_ok=True)
def url(d,legacy):
 return ('https://nsearchives.nseindia.com/content/historical/EQUITIES/'+d.strftime('%Y/%b/cm%d%b%Y').upper().replace('/CM','/cm')+'bhav.csv.zip' if legacy else 'https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_'+d.strftime('%d%m%Y')+'.csv')
halt=threading.Event()
def one(day):
 if halt.is_set():return
 out=folder/(day+'.gz')
 if out.exists():return
 d=dt.date.fromisoformat(day)
 for legacy in ([True,False] if day<'2024-07-08' else [False]):
  uri=url(d,legacy)
  try:
   time.sleep(.2)
   req=u.Request(uri,headers={'User-Agent':'TradeMind research/1.0'})
   b=u.urlopen(req,timeout=15).read()
   if legacy:
    z=zipfile.ZipFile(io.BytesIO(b));b=z.read(z.namelist()[0])
   rows={}
   for x in csv.DictReader(io.StringIO(b.decode('latin1')),skipinitialspace=True):
    if x['SERIES'].strip()!='EQ':continue
    date=x['TIMESTAMP' if legacy else 'DATE1'].strip()
    assert date.upper()==d.strftime('%d-%b-%Y').upper(),date
    sym=x['SYMBOL'].strip()
    close=x['CLOSE' if legacy else 'CLOSE_PRICE'].strip()
    v=int(x['TOTTRDQTY' if legacy else 'TTL_TRD_QNTY'])
    if float(close)>0 and v>0:
     assert sym not in rows
     rows[sym]=[close,v,x.get('ISIN','').strip()]
   assert len(rows)>100
   tmp=out.with_suffix('.temp')
   tmp.write_bytes(gzip.compress(json.dumps([uri,hashlib.sha256(b).hexdigest(),rows],separators=(',',':')).encode(),compresslevel=2));tmp.replace(out)
   return True
  except Exception as e:
   err=str(e)
   if getattr(e,'code',0)==429:halt.set();break
 return day+' '+err
if __name__=='__main__':
 quotes=json.loads(P('universe.json').read_bytes())['stocks']
 days=sorted({row[0] for _,a,_ in quotes.values() for row in a},reverse=True)
 # Interleave years for early coverage checks
 days=[t for j in range(20) for t in days[j::20]]
 with cf.ThreadPoolExecutor(5) as pool,open('exchange-progress.log','w') as log:
  for i,t in enumerate(pool.map(one,days)):
   if t and t!=True:print(t,file=log,flush=True)
   if i%100==0:print(i,len(days),file=log,flush=True)
 print('archived',len(list(folder.glob('*.gz'))),len(days))

