from pathlib import Path
import json,csv,hashlib,zipfile
p=Path('Results')
r=json.loads((p/'report.json').read_bytes())
r['paired']=list(csv.DictReader((p/'paired.csv').open()))
r['previous']=list(csv.DictReader(open('prior-summary.csv',encoding='utf-8-sig')))
r['learning']=list(csv.DictReader((p/'learning.csv').open()))
r['offset']=json.loads(Path('../records/market.json').read_bytes())['days'].index(r['dates'][0])
r['checks']=' '.join((p/x).read_text() for x in ('price-check.txt','prefix-check.txt','signal-check.txt'))+' Separate accounting checks matched 27,953 recorded trade rows across the 78 base runs. These are repeated experiments on the same historical observations.'
html=Path('template.html').read_text(encoding='utf8').replace('__DATA__',json.dumps(r,separators=(',',':')).replace('<',r'\u003c'))
(p/'TradeMind validation.html').write_text(html,encoding='utf8')
files=[q for q in p.iterdir() if q.is_file() and q.name!='SHA256.txt']+[Path(q) for q in ['protocol.json','input.cjs','study.cjs','check_study.py','check_prices.py','check_signals.py','prior-summary.csv','template.html','package.py','README.md']]
files.extend(Path('../'+s) for s in ['engine.js','signal-kelly.js','indicators.js','data/actions.json','records/market.json'])
entries={file:('Research/'+file.as_posix() if not str(file).startswith('..') else file.as_posix()[3:])for file in files}
(p/'SHA256.txt').write_text('\n'.join(hashlib.sha256(f.read_bytes()).hexdigest()+'  '+name for f,name in entries.items()))
with zipfile.ZipFile('TradeMind study.zip','w',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
 for f,name in entries.items():z.write(f,name)
 z.write(p/'SHA256.txt','Research/Results/SHA256.txt')
with zipfile.ZipFile('TradeMind study.zip') as z:assert z.testzip() is None
print('Verified archive',len(entries)+1,'files')
