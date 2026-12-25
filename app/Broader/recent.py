from fetch import *
def fetch_recent(k):
 url='https://www.nseindia.in/api/integrated-filing-results?symbol='+up.quote(k)+'&from_date=01-01-2025&to_date=17-12-2026&page=1&size=100'
 f=folder/(k+'-new.json')
 if not f.exists():
  time.sleep(.4)
  b=u.urlopen(u.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=25).read()
  assert 'data' in json.loads(b)
  f.write_bytes(b)
 data=json.loads(f.read_bytes())
 assert int(data['totalCount'])<=len(data['data'])
 for x in data['data']:
  if x['symbol']==k and x['consolidated']=='Consolidated' and x['qe_Date'].upper().startswith('31-MAR-') and x['audited']=='Audited':
   get(x['xbrl'],folder/(k+'-new-'+str(int(x['seq_Id']))+'.xml'))
def safe(k):
 try:fetch_recent(k)
 except Exception as e:print(k,repr(e))
with cf.ThreadPoolExecutor(4) as pool:list(pool.map(safe,keys[30:]))
print(len(list(folder.glob('*-new-*.xml'))))
