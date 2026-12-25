'use strict'
const {plan,lib,days,keys,strategies,policies,assets,asset,csv,lo,first,last,events,simulate,schedule,stats,ledger,list,pool,refs}=require('./study.cjs')
const fs=require('fs'), assert=require('node:assert/strict')
const choices=Object.keys(lib.adaptiveChoices),totals=[],logs=[],curves=[],weights=[],yearly=[],training=[],comparisons=[],references=[],streamRows=[]
const windows=['train','test','recent'],money=plan.capital
function run(id,slip,cutoff=null){
 const strategy=strategies[id]||'Buy and hold',streams={},prefix=!!cutoff
 const A=prefix?Object.fromEntries(keys.map(k=>[k,asset(k,last(cutoff))])):assets
 for(const window of windows){
  if(window==='recent'&&slip!==5)break
  const [from,to]=plan[window],start=first(from),end=last(prefix&&cutoff<to?cutoff:to)
  if(start>=end)break
  const sched=schedule(id,start,end,keys,A),runs={},folds={}
  const variants=id<0?['passive']:[...(prefix?['equal']:policies),...choices]
  if(id>=0&&window!=='train')variants.push('walk','matched')
  for(const policy of variants){
   const tag={window,strategy,policy,slip}
   if(policy==='walk'){
    for(let year=+from.slice(0,4);year<=+days[end].slice(0,4);year++){
     folds[year]=lib.chooseWalk(year,streams,plan.cap/plan.size.equal)
     if(!prefix)training.push({...tag,...folds[year]})
    }
   }
   const r=simulate(id,policy,slip,start,end,sched,A,folds)
   let prev=money
   const daily=r.curve.map(x=>{const row={date:x.date,r:x.equity/prev-1};prev=x.equity;return row})
   runs[policy]={...r.summary,daily}
   if(policy==='equal'||choices.includes(policy)){
    (streams[policy]??=[]).push(...daily)
    if(!prefix)for(const x of daily)streamRows.push({...tag,...x})
   }
   if(prefix)continue
   totals.push({...tag,...r.summary})
   if(policy==='equal'&&id>=0)for(const x of ledger(id,slip,start,end,sched,A))if(x.exit>=from)references.push({...tag,...x})
   if(['walk','matched','half','adaptive50'].includes(policy))for(const x of r.targets)weights.push({...tag,...x})
   if(slip!==5){for(const x of r.curve)curves.push({...tag,...x});continue}
   for(const x of r.trades)logs.push({...tag,...x})
   let y=from.slice(0,4),year=[],opening=money
   const flush=()=>{yearly.push({...tag,year:y,opening,...stats(year,opening)});opening=year.at(-1).equity;year=[]}
   for(const x of r.curve){
    if(y!==x.date.slice(0,4)){flush();y=x.date.slice(0,4)}
    year.push(x);curves.push({...tag,...x})
   }
   flush()
  }
  if(runs.walk){
   if(prefix)return runs
   const {walk,matched,equal,half,adaptive50}=runs
   const diag=lib.sameRisk(walk.daily.map(x=>x.r),equal.daily.map(x=>x.r))
   comparisons.push({window,strategy,slip,equal:equal.return,half:half.return,adaptive50:adaptive50.return,walk:walk.return,matched:matched.return,walkFinal:walk.final,matchedFinal:matched.final,equalFinal:equal.final,walkDraw:walk.drawdown,equalDraw:equal.drawdown,matchedDraw:matched.drawdown,walkVol:walk.vol,equalVol:equal.vol,matchedVol:matched.vol,walkSharpe:walk.sharpe,equalSharpe:equal.sharpe,matchedSharpe:matched.sharpe,...diag})
  }
 }
}
if(process.argv.includes('--prefix')){
 const orig=JSON.parse(fs.readFileSync('Results/report.json')).daily
 let n=0
 for(const date of ['2021-07-01','2024-11-01'])for(let id=0;id<5;id++){
  const partial=run(id,5,date)
  for(const k of ['walk','matched','adaptive50']){
   let prev=money
   const baseline=orig[strategies[id]][k].test
   for(const [i,x] of partial[k].daily.slice(0,-1).entries()){
    assert.equal(x.r,baseline[i]/prev-1);prev=baseline[i];n++
   }
  }
 }
 const msg=n.toLocaleString('en-US')+' daily returns unchanged in shortened replays at two cutoffs across five rules and three methods.'
 fs.writeFileSync('Results/prefix-check.txt',msg);console.log(msg);process.exit()
}
for(let id=-1;id<5;id++)for(const slip of plan.slippageBps){run(id,slip);console.log('Completed',strategies[id]||'Passive',slip)}
assert.equal(totals.length,327)
csv('reference',references);csv('summary',totals);csv('trades',logs);csv('equity',curves);csv('yearly',yearly);csv('weights',weights)
csv('comparison',comparisons);csv('folds',training);csv('streams',streamRows)
csv('universe',list.map(x=>({symbol:x.k,liquidity:x.liq,training:x.train,rank:pool.indexOf(x)>=0?pool.indexOf(x)+1:null,selected:keys.includes(x.k)})))
csv('notices',events.map(x=>({symbol:x.k,public:x.notice,order:days[x.alert],close:x.exit,event:x.ex,eligible:days[x.resume]||'outside study',type:x.type,source:x.url})))
csv('prices',days.slice(lo).map((date,i)=>({date,url:refs[lo+i][0],sha256:refs[lo+i][1]})))
const daily={},dates={}
for(const {strategy,policy,window,date,equity,slip} of curves){
 if(slip!==5)continue
 if(strategy===strategies[0]&&policy==='equal')(dates[window]??=[]).push(date)
 ;(((daily[strategy]??={})[policy]??={})[window]??=[]).push(equity)
}
const report={keys,totals,yearly,events,protocol:plan,dates,daily,comparisons,training}
fs.writeFileSync('Results/report.json',JSON.stringify(report))
console.table(comparisons.filter(x=>x.slip===5).map(x=>[x.window,x.strategy,...['equal','half','adaptive50','walk','matched','walkVol','matchedVol','kellyAnnual','equalAnnual'].map(k=>x[k]==null?null:(100*x[k]).toFixed(2))]))
