'use strict';
// Each instance belongs to one fee, universe, entry and exit specification.
function adaptiveHistory(trades){
 const expanding=signalLedger(trades),sorted=trades.slice().sort((a,b)=>a.exit.localeCompare(b.exit));
 let left=0,right=0,previous=null,lookup;
 return date=>{
  if(date===previous)return lookup;
  const full=expanding(date),i=days.indexOf(date),start=days[Math.max(0,i-251)];
  while(right<sorted.length&&sorted[right].exit<=date)right++;
  while(left<right&&sorted[left].exit<start)left++;
  const recent=signalLedger(sorted.slice(left,right))(date);
  previous=date;
  lookup=k=>{
   const a=full(k),b=recent(k),use=b.ready;
   const mu=use?(a.mean+b.mean)/2:a.mean;
   // Second central moment of the 50:50 mixture includes disagreement in means.
   const sigma=use?Math.sqrt((a.sigma**2+b.sigma**2)/2+(a.mean-b.mean)**2/4):a.sigma;
   return {...a,mean:mu,sigma,expandingMean:a.mean,recentMean:b.mean,recentN:b.closed,recentDays:b.exitDays,blended:use}
  };
  return lookup
 }
}
function adaptiveBrake(asset,i){
 const volatility=n=>{
  const series=Array.from({length:n},(_,t)=>asset.at(i-t).ret);
  if(!series.every(Number.isFinite))throw Error('Incomplete volatility history');
  const m=mean(series);
  return Math.sqrt(sum(series.map(x=>(x-m)**2))/(n-1))
 };
 if(i-asset.start<252)return 0;
 const fast=volatility(63);
 return fast?Math.min(1,volatility(252)/fast):1
}
const adaptiveChoices={adaptive25:.25,adaptive50:.5,adaptive100:1};
function walkMoments(r){
 const avg=mean(r),sd=Math.sqrt(sum(r.map(x=>(x-avg)**2))/(r.length-1));
 return {vol:sd*Math.sqrt(252),sharpe:sd?avg/sd*Math.sqrt(252):null}
}
// Each row is a net daily return from a continuous shadow portfolio within its window.
function chooseWalk(year,streams,limit){
 const sample=k=>streams[k].filter(x=>x.date>=String(year-3)+'-01-01'&&x.date<String(year)+'-01-01');
 const eq=sample('equal'),equal=walkMoments(eq.map(x=>x.r));
 if(!eq.length||eq[0].date.slice(0,7)!==(year-3)+'-01'||eq.at(-1).date.slice(0,7)!==(year-1)+'-12')throw Error('Three full calendar years are required for walk-forward selection.');
 let selected=null,best=-Infinity,vol=0;
 const scores={};
 for(const [k,f] of Object.entries(adaptiveChoices)){
  const rows=sample(k);
  if(rows.length!==eq.length||rows.some((x,i)=>x.date!==eq[i].date))throw Error('Unaligned optimization histories');
  const m=walkMoments(rows.map(x=>x.r));scores[k]=m.sharpe;
  if(m.sharpe!==null&&m.sharpe>best){best=m.sharpe;selected=f;vol=m.vol}
 }
 // With no variable candidate returns the next year's new capital stays in cash.
 const multiplier=equal.vol?Math.min(limit,vol/equal.vol):0;
 return {year,first:eq[0].date,last:eq.at(-1).date,sessions:eq.length,...scores,fraction:selected||0,vol,equalVol:equal.vol,multiplier}
}
// Descriptive only. Compare arithmetic return rates at the lower observed volatility.
function sameRisk(a,b){
 const x=walkMoments(a),y=walkMoments(b),target=Math.min(x.vol,y.vol);
 const scale=(r,m)=>target>0?mean(r)*252*target/m.vol:null;
 return {target,kellyAnnual:scale(a,x),equalAnnual:scale(b,y)}
}
