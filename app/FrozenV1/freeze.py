from pathlib import Path
import json,hashlib,datetime
root=Path(__file__).resolve().parent
dest=root/'snapshot'
manifest=root/'manifest.json'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
if not manifest.exists():
 dest.mkdir()
 files=['models.js','investing.js','Dynamic/ranking.py','Selector/protocol.md','Selector/run.cjs','Selector/results.csv','Selector/signals.csv','Selector/verify.py','Dynamic/freeze.json','Portfolio/context.json','records/constituents.csv','Portfolio/benchmarks.csv','FrozenV1/forward.md']
 for f in files:
  p=dest/f;p.parent.mkdir(parents=True,exist_ok=True)
  with p.open('xb') as h:h.write((root.parent/f).read_bytes())
 with manifest.open('x') as h:json.dump(dict(utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),files={f:sha(dest/f) for f in files}),h,indent=2)
for f,v in json.loads(manifest.read_text())['files'].items():
 if sha(dest/f)!=v:raise ValueError(f)
print('Snapshot verified',sha(manifest))
