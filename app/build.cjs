const fs=require('fs'),crypto=require('crypto'),read=p=>fs.readFileSync(p,'utf8');
const tape=read('Portfolio/market.json');
if(crypto.createHash('sha256').update(tape).digest('hex')!=='de72dcf2d04d8c89c6b7a1429b0868b2f1f740369ccc82843b45513e2ce5da8f')throw Error('Revalidate the NSE archive before changing its digest');
const src=['indicators','engine','signal-kelly','adaptive','walk','ui','benchmarks','investing','models','runs','language','conditions','coach','complex','strategy-draft','chat'].map(n=>read(n+'.js')).join('\n');
new Function(src);
const [fields,...samples]=read('FrozenV1/results.csv').trim().split(/\r?\n/);
const frozen=samples.map(row=>Object.fromEntries(fields.split(',').map((k,i)=>[k,row.split(',')[i]])));
const page=read('lab.html').replace('__FROZEN__',()=>JSON.stringify(frozen)).replace('__CSS__',()=>read('lab.css')).replace('__CODE__',()=>src).replace('__ACTIONS__',()=>read('data/actions.json')).replace('__MONTHLY__',()=>read('Investing/monthly.json')).replace('__WIDE__',()=>read('Broader/monthly.json')).replace('__EXITDATA__',()=>read('Dynamic/exit-basket.json')).replace('__MARKET__',()=>tape).replace('__CONTEXT__',()=>read('Portfolio/context.json'));
fs.writeFileSync('TradeMind.html',page);


