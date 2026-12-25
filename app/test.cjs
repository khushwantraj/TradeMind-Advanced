const fs=require('fs'),assert=require('assert/strict');
const {days,prices,refs}=require('./Portfolio/market.json'),{actions}=require('./data/actions.json');
const {backtest,prepare,simulate,project}=new Function('days','prices','actions',fs.readFileSync('indicators.js','utf8')+'\n'+fs.readFileSync('engine.js','utf8')+'\n'+fs.readFileSync('signal-kelly.js','utf8')+';return {backtest,prepare,simulate,project}')(days,prices,actions);
let c={stocks:['TCS','INFY'],start:'2020-01-01',end:'2024-12-31',capital:1e6,limit:5,hold:10,cap:100,fee:0,slip:0,stop:0,target:0,uncertainty:50,join:'all',policy:'half',rules:[{t:'rsi',op:'lt',n:14,v:30}],exit:[]};
for(let x of [c,{...c,start:'2013-01-01',end:days.at(-1)},{...c,stocks:['HDFCBANK','TCS','SBIN'],start:'2018-01-01',end:days.at(-1),fee:5,slip:3,stop:2,target:3,limit:2}]){
let t=backtest(x);console.log(x.start,Object.values(t.results).map(r=>[r.policy,r.count,r.final.toFixed(2),r.draw.toFixed(3)]));
for(const r of Object.values(t.results)){
 assert(r.curve.every(row=>row.cash>=-1e-6&&row.dd<=0));
 assert(Math.abs(r.final-x.capital-r.trades.reduce((s,t)=>s+t.pnl,0))<1e-5);
 if(r.policy==='hold')continue;
 assert(r.trades.every(t=>t.sessions>0&&t.sessions<=x.hold&&days.indexOf(t.entry)-days.indexOf(t.signal)===1));
 for(const t of r.trades)for(const key of ['entry','exit'])assert.equal(t[key+'Close'],+prices[t.symbol].find(v=>days[v[0]]===t[key])[1]);
}}
assert.throws(()=>backtest({...c,stocks:['RELIANCE']}),/Rights/);
let a=backtest(c),b=backtest({...c,end:'2023-12-31'});
for(let k of ['equal','quarter','half','full','hold'])assert.deepEqual(a.results[k].curve.slice(0,b.results[k].curve.length-2),b.results[k].curve.slice(0,-2));
console.log('PASS')
