import csv,json
from pathlib import Path
def read(s):return list(csv.DictReader(open(s+'.csv',encoding='utf8')))
data=read('results');old=read('../Investing/results')
key=lambda r:(r['window'],r['slip'],r['rule'],r['sizing'])
old={key(r):float(r['net'])for r in old}
core={key(r)[:2]:float(r['net'])for r in data if r['rule']=='Core'}
for x in data:
 x['monthly']=core[key(x)[:2]];x['original30']=old[key(x)]
 for k in ['monthly','tri50','tri200']:
  x['gap_'+k+'_pp']=100*(float(x['net'])-float(x[k]))
 x['beatAll']=all(float(x['net'])>float(x[k])for k in ('monthly','tri50','tri200'))
 if x['rule'] in ['Factors','70+Factors','Blend','70+Blend'] and x['sizing']=='Kelly':print(*key(x),round(float(x['net'])*100,3),x['beatAll'])
with open('comparison.csv','w',newline='')as h:
 w=csv.DictWriter(h,fieldnames=list(data[0]));w.writeheader();w.writerows(data)
audit=Path('checks.txt').read_text()+' '+Path('price-check.txt').read_text()
css=Path('../WalkForward/template.html').read_text(encoding='utf8').split('<style>')[1].split('</style>')[0]
page=Path('template.html').read_text(encoding='utf8').replace('__STYLE__',css).replace('__AUDIT__',audit).replace('__ROWS__',json.dumps(data))
Path('Comparison.html').write_text(page,encoding='utf8')
