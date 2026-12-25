from pathlib import Path
import urllib.request as u,urllib.parse as up,concurrent.futures as cf,json,csv,hashlib,time,xml.etree.ElementTree as ET
folder=Path('filings');folder.mkdir(exist_ok=True)
keys=[x['symbol'] for x in csv.DictReader(open('../Portfolio/Results/universe.csv',encoding='utf-8-sig')) if x['selected']=='true']
def get(url,f):
 if f.exists():return f.read_bytes()
 assert up.urlparse(url).hostname in ('www.nseindia.in','nsearchives.nseindia.in','nsearchives.nseindia.com')
 time.sleep(.35)
 data=u.urlopen(u.Request(url,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.nseindia.in/companies-listing/corporate-filings-financial-results'}),timeout=22).read()
 if f.suffix=='.xml':assert ET.fromstring(data).tag.endswith('xbrl')
 else:assert isinstance(json.loads(data),list)
 f.write_bytes(data);return data
def fetch(k):
 url='https://www.nseindia.in/api/corporates-financial-results?index=equities&symbol='+up.quote(k)+'&period=Annual&from_date=01-01-2018&to_date=17-12-2026'
 try:records=json.loads(get(url,folder/(k+'.json')))
 except Exception as e:print(k,str(e));return
 count=0
 for x in records:
  if x['symbol']!=k or x['period']!='Annual' or x['consolidated']!='Consolidated' or not (x.get('xbrl') or '').lower().endswith('.xml') or int(x['toDate'][-4:])<2019:continue
  try:get(x['xbrl'],folder/(k+'-'+str(int(x['seqNumber']))+'.xml'));count+=1
  except Exception as e:print(k,x['toDate'],str(e))
 print(k,count,flush=True)
if __name__=='__main__':
 with cf.ThreadPoolExecutor(4) as pool:list(pool.map(fetch,keys))
