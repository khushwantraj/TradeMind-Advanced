import csv,json
from pathlib import Path
m=json.loads(Path('../Portfolio/market.json').read_bytes());D=m['days'];start=D.index('2018-01-01') if '2018-01-01' in D else next(i for i,d in enumerate(D) if d>='2018')
acts=json.loads(Path('../data/actions.json').read_bytes())['actions']
def reason(k):
 prev=None
 data=[x for x in m['prices'].get(k,[])if x[0]>=start]
 if len(data)!=len(D)-start:return 'incomplete history'
 for i,p,v,isin in data:
  a=acts.get(k,{}).get(D[i],[1])[0]
  if not a or a%1:return 'unresolved or fractional action'
  if prev and (abs(float(p)*a/prev-1)>.25 or (isin and old and old!=isin and a==1)):return 'price or ISIN break'
  prev=float(p);old=isin
 return 'added'
with open('screen.csv','w',newline='')as h:
 w=csv.writer(h);w.writerow(['symbol','decision'])
 for x in csv.DictReader(open('../Portfolio/Results/universe.csv',encoding='utf-8-sig')):
  k=x['symbol'];w.writerow([k,'original' if x['selected']=='true' else reason(k) if x['rank'] else 'failed original training screen'])
