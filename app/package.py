"""Portable browser edition. Do not bundle the model or redistribution-restricted runtime."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
out=Path('TradeMind Portable.zip')
files=['TradeMind.html','Broader/Comparison.html','Portfolio/Results/TradeMind-portfolio.html','README.md','data/actions.csv','records/TradeMind.html','records/reports.csv','records/constituents.csv','records/Nifty200-files.csv','records/Nifty200-notices.csv','records/Nifty200-checks.csv','records/Nifty200-symbols.csv','records/Nifty200-guide.md']
page=Path(files[0]).read_bytes()
assert Path('Portfolio/market.json').read_bytes() in page
assert Path('Investing/monthly.json').read_bytes() in page
assert Path('data/actions.json').read_bytes() in page
for tag in [b'__MARKET__',b'__CODE__',b'__ACTIONS__',b'__CSS__',b'Math.random(']:
 assert tag not in page
with ZipFile(out,'w',compression=ZIP_DEFLATED,compresslevel=4) as z:
 for path in files:z.write(path,path)
with ZipFile(out) as z:
 assert z.testzip() is None
 for path in files:assert z.read(path)==Path(path).read_bytes()
print('Portable files verified',len(files),out.stat().st_size)
