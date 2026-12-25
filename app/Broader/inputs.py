from fetch import *
from datetime import datetime
from collections import defaultdict
import re,math
def save(name,a):
 with open(name+'.csv','w',newline='',encoding='utf8')as h:
  w=csv.DictWriter(h,fieldnames=list(a[0]));w.writeheader();w.writerows(a)
def date(x):return datetime.strptime(x[:11],'%d-%b-%Y').date().isoformat()
def prepare():
 facts=[];missing=[];div=[]
 for k in keys:
  for recent in [False,True]:
   f=folder/(k+('-new' if recent else '')+'.json')
   items=json.loads(f.read_bytes())
   for x in (items['data'] if recent else items):
    if x['symbol']!=k or x['consolidated']!='Consolidated' or x['audited']!='Audited':continue
    end=date(x['qe_Date' if recent else 'toDate'])
    if end<'2019' or end[5:]!='03-31':continue
    seq=x['seq_Id' if recent else 'seqNumber']
    file=folder/(k+('-new-' if recent else '-')+str(seq)+'.xml')
    try:
     root=ET.parse(file).getroot()
     a={r.tag.split('}')[-1]:r.text for r in root if r.get('contextRef')=='FourD'}
     period=[a.get('DateOfStartOfReportingPeriod'),a.get('DateOfEndOfReportingPeriod')]
     if not any(period):
      ctx=next(r for r in root if r.get('id')=='FourD')
      period=[c.text for c in ctx.iter() if c.tag.endswith('Date')]
     assert period==[str(int(end[:4])-1)+'-04-01',end],period
     eps=float(a.get('BasicEarningsLossPerShareFromContinuingAndDiscontinuedOperations') or a.get('BasicEarningsPerShareAfterExtraordinaryItems'))
     paid=float(a['PaidUpValueOfEquityShareCapital']);face=float(a['FaceValueOfEquityShareCapital']);res=float(a['ReserveExcludingRevaluationReserves'])
     assert paid>0 and face>0 and res>0,'No positive reserves or capital'
     bv=(paid+res)*face/paid
     published=max(date(x[t]) for t in (['broadcast_Date','creation_Date','revised_Date']if recent else ['exchdisstime','broadCastDate']) if x.get(t) and x[t]!='-')
     assert published>end
     facts.append(dict(symbol=k,end=end,published=published,eps=eps,book=bv,quality=eps/bv,source=x['xbrl'],file=file.name,sha256=hashlib.sha256(file.read_bytes()).hexdigest()))
    except Exception as e:missing.append(dict(symbol=k,end=end,reason=str(e) or type(e).__name__,source=x['xbrl']))
 for year in range(2020,2027):
  f=Path('../data/act'+str(year));raw=f.read_bytes();url,h=json.loads(Path('../data/actions.json').read_bytes())['meta'][str(year)]
  assert hashlib.sha256(raw).hexdigest()==h
  for r in json.loads(raw):
   k=r['symbol'];s=r['subject']
   if r['series']!='EQ' or k not in keys or 'dividend' not in s.lower():continue
   amounts=re.findall(r'\bR[se]\.?\s*-?\s*([\d.]+)',s,re.I)
   assert len(amounts)==s.lower().count('dividend'),s
   div.append(dict(symbol=k,ex=date(r['exDate']),amount=sum(map(float,amounts)),subject=s,source=url))
 save('fundamentals',facts);save('dividends',div)
 if missing:save('excluded',missing)
 print(len(facts),'statements',len(missing),'excluded',len(div),'dividends')
 print('largest absolute ratios',[(r['symbol'],r['end'],round(r['quality'],3))for r in sorted(facts,key=lambda r:-abs(r['quality']))[:7]])
 return facts,div
if __name__=='__main__':prepare()
