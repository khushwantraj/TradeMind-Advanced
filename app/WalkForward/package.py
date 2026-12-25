from pathlib import Path
import csv,hashlib,json,zipfile,sys
p=Path('Results')
data=json.loads((p/'report.json').read_bytes())
data['pairs']=list(csv.DictReader((p/'paired.csv').open()))
data['checks']=[(p/f).read_text() for f in ['verification.txt','accounts.txt','price-check.txt','prefix-check.txt']]
html=Path('template.html').read_text(encoding='utf8').replace('__DATA__',json.dumps(data,separators=(',',':'),allow_nan=False).replace('<',r'\u003c'))
(p/'TradeMind walk-forward.html').write_text(html,encoding='utf8')
if '--html' in sys.argv:sys.exit()
files=[q for q in p.iterdir() if q.is_file() and q.name!='SHA256.txt']
files.extend(Path(s) for s in 'input.cjs study.cjs run.cjs prior.csv protocol.json check_prices.py check_study.py verify.py package.py template.html README.md'.split())
entries={f:'WalkForward/'+f.as_posix() for f in files}
for s in 'engine.js indicators.js signal-kelly.js adaptive.js records/market.json data/actions.json'.split():entries[Path('..')/s]=s
(p/'SHA256.txt').write_text('\n'.join(hashlib.sha256(f.read_bytes()).hexdigest()+'  '+name for f,name in entries.items()))
with zipfile.ZipFile('TradeMind walk-forward.zip','w',zipfile.ZIP_DEFLATED,compresslevel=3) as z:
 for f,name in entries.items():z.write(f,name)
 z.write(p/'SHA256.txt','WalkForward/Results/SHA256.txt')
with zipfile.ZipFile('TradeMind walk-forward.zip') as z:
 assert z.testzip() is None
 for f,name in entries.items():assert z.read(name)==f.read_bytes()
 print('Verified',len(z.namelist()),'files')
