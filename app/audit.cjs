// Data-integrity and accounting tests using only archived exchange observations.
const fs=require('fs'),assert=require('node:assert/strict');
const {days,prices,refs}=require('./Portfolio/market.json'),{actions,meta}=require('./data/actions.json');
const {backtest,prepare,simulate,parseEdit}=new Function('days','prices','actions',['indicators','engine','signal-kelly','language'].map(k=>fs.readFileSync(k+'.js','utf8')).join('\n')+';return {backtest,prepare,simulate,parseEdit}')(days,prices,actions);
const c={stocks:['INFY','TCS'],start:'2013-01-01',end:'2026-12-17',capital:1e6,limit:2,hold:10,cap:45,fee:5,slip:3,stop:0,target:0,uncertainty:50,join:'all',policy:'half',rules:[{t:'rsi',op:'lt',n:14,v:30}],exit:[]};
for(const [y,[url,hash]] of Object.entries(meta))assert.equal(require('crypto').createHash('sha256').update(fs.readFileSync('data/act'+y)).digest('hex'),hash);
assert.equal(days.length,refs.length);assert.equal(new Set(days).size,days.length);
for(const a of Object.values(prices))for(let i=0;i<a.length;i++)assert(a[i][1]>0&&a[i][2]>0&&(!i||a[i][0]>a[i-1][0]));
const {results}=backtest(c);
for(const [key,r] of Object.entries(results)){
 const cost=(c.fee+c.slip)/1e4;
 for(const tr of r.trades){
  const row=(d)=>prices[tr.symbol].find(x=>days[x[0]]===d);
  const entry=+row(tr.entry)[1],exit=+row(tr.exit)[1];
  const multiple=Object.entries(actions[tr.symbol]||{}).filter(([d])=>d>tr.entry&&d<=tr.exit).reduce((p,[d,[x]])=>p*x,1);
  assert(Math.abs(tr.pnl-tr.shares*(exit*multiple*(1-cost)-entry*(1+cost)))<.00001);
  if(key!=='hold')assert.equal(tr.sessions,Math.min(c.hold,days.length-1-days.indexOf(tr.entry)));
 }
 if(key==='hold'){
  assert.equal(r.trades.find(x=>x.symbol==='INFY').exitShares/r.trades.find(x=>x.symbol==='INFY').shares,8);
  assert.equal(r.trades.find(x=>x.symbol==='TCS').exitShares/r.trades.find(x=>x.symbol==='TCS').shares,2)
 }
 const pct={quarter:.25,half:.5,full:1}[key];
 for(const d of r.decisions){
  assert.equal(days.indexOf(d.date)-days.indexOf(d.from),252);assert(d.full>=0&&d.full<=c.cap/100+1e-8);
  assert.equal(d.target,pct*d.full)
 }
 assert(Math.abs(Object.values(r.monthly).reduce((p,v)=>p*(1+v),1)-1-r.ret)<1e-7);
}
for(const bad of [{start:'2011-01-01'},{end:'2026-12-18'},{stocks:['RELIANCE']},{stocks:['INVALID']},{stocks:['ITC']},{stocks:[]},{limit:0},{hold:0},{cap:110},{stocks:['TCS','TCS']},{rules:[]}])assert.throws(()=>prepare({...c,...bad}));
let e=parseEdit('Backtest TCS and INFY from 2017 to 2024. Enter if RSI(14) falls below 35 and price is above 200 day SMA, hold for 20 days with 10 bps fees, 3% stop loss and half Kelly',c).c;
assert.deepEqual([e.start,e.end,e.hold,e.fee,e.stop,e.policy,e.rules.length,e.rules[0].v,e.rules[1].n],['2017-01-01','2024-12-31',20,10,3,'half',2,35,200]);
console.log('PASS · observations, action files, trade P&L, split ratios, sizing, calendar, monthly compounding, rejected requests, Inder edits')
