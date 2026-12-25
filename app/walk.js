'use strict';
function walkReview(config){
 const c={...config,estimator:'signal'},p=prepare(c);
 const firstYear=i=>Number(days[i].slice(0,4));
 const start=Math.max(days.findIndex(d=>d>='2013-01-01'),...Object.values(p.assets).map(a=>a.start));
 const firstFull=firstYear(start)+(days[start-1]?.slice(0,4)===days[start].slice(0,4)?1:0);
 const lo=Math.max(p.lo,days.findIndex(d=>d>=String(firstFull+3)+'-01-01'));
 demand(firstYear(p.hi)>=firstFull+3&&p.hi-lo>=2,'This basket needs three full prior years. Choose an end date in '+(firstFull+3)+' or later with enough trading sessions.');
 const streams={},folds={},samples=[],variants={adaptive25:'quarter',adaptive50:'half',adaptive100:'full'};
 function windowRun(a,b,test){
  const prep={...p,lo:a,hi:b},equal=simulate(c,prep,'equal'),schedule=new Map();
  for(const x of equal.trades){
   if(!schedule.has(x.signal))schedule.set(x.signal,new Set());
   schedule.get(x.signal).add(x.symbol);
   if(x.reason!=='End of test')samples.push({...x,netReturn:x.pnl/x.paid})
  }
  const results={equal};
  for(const [k,policy] of Object.entries(variants))results[k]=simulate(c,prep,policy,{adaptive:true,samples,schedule});
  for(const [k,r] of Object.entries(results))(streams[k]??=[]).push(...r.curve.map(x=>({date:x.date,r:x.r})));
  if(!test)return;
  const base=Math.min(c.cap/100,1/Math.min(c.limit,c.stocks.length));
  for(let y=firstYear(a);y<=firstYear(b);y++)folds[y]=chooseWalk(y,streams,c.cap/100/base);
  results.walk=simulate(c,prep,'half',{adaptive:true,samples,schedule,folds});
  results.matched=simulate(c,prep,'equal',{schedule,folds});
  for(const x of Object.values(results))x.vol=walkMoments(x.curve.map(t=>t.r)).vol;
  return {results,folds:Object.values(folds),start:days[a],end:days[b],diag:sameRisk(results.walk.curve.map(x=>x.r),equal.curve.map(x=>x.r))}
 }
 windowRun(start,lo-1,false);
 return windowRun(lo,p.hi,true)
}
function showWalk(){
 if(!current||dirty)throw Error('Run the strategy in the builder first so the dates and rules are confirmed.');
 const {results:r,folds,start,end,diag}=current.review??=walkReview(current.c);
 const labels={equal:'Equal weight',adaptive25:'Adaptive quarter',adaptive50:'Adaptive half',adaptive100:'Adaptive full',walk:'Walk-forward Kelly',matched:'Risk-targeted equal'};
 const rows=Object.keys(labels).map(k=>[labels[k],pct(r[k].ret),money(r[k].final),pct(r[k].draw),pct(r[k].vol),fmt(r[k].sharpe),r[k].count]);
 const info=start+' to '+end+' · '+current.c.stocks.join(', ')+' · '+(current.c.fee+current.c.slip)+' bps per side';
 $('walkResult').innerHTML='<h3>Walk-forward results</h3><p>'+esc(info)+'</p><p>Only years with three complete prior calendar years are scored. The equal-weight book sets common opportunities. Recent trades influence estimates and higher volatility reduces new positions. Each January the highest prior net Sharpe sets the Kelly fraction. Risk-targeted equal sizes all signals using the prior volatility ratio. Actual volatility can differ.</p>'+tbl(['Method','Return','Final equity','Drawdown','Annual volatility','Sharpe','Trades'],rows)+
 '<h3>Annual decisions</h3>'+tbl(['Year','Training dates','Quarter Sharpe','Half','Full','Kelly fraction','Equal multiplier'],folds.map(x=>[x.year,x.first+' – '+x.last,fmt(x.adaptive25),fmt(x.adaptive50),fmt(x.adaptive100),pct(x.fraction),fmt(x.multiplier,3)+'×']))+
 '<p>'+(diag.target?'At '+pct(diag.target)+' realized volatility, the annual arithmetic rates were '+pct(diag.kellyAnnual)+' for walk-forward Kelly and '+pct(diag.equalAnnual)+' for equal weight. This is a retrospective comparison only.':'Insufficient variation for a same-risk comparison.')+'</p><button class="outline" id="walkExport">Export yearly choices</button> <button class="outline" id="walkTrades">Export validation trades</button>';
 $('walkExport').onclick=()=>csv('annual-choices',folds);
 $('walkTrades').onclick=()=>csv('validation-trades',Object.keys(labels).flatMap(k=>r[k].trades.map(t=>({method:labels[k],...t}))));
 return info+'\n'+rows.map(row=>row[0]+' · '+row[1]+' return · '+row[2]+' ending equity · '+row[3]+' drawdown · '+row[4]+' volatility').join('\n')+'\nEach year uses three prior calendar years. See Compare for the chosen fractions and the realized risk comparison.'
}
