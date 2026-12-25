'use strict';
// Prices used for orders are raw closes. The cumulative units factor keeps split-adjusted
// returns causal. Neither future action ratios nor prices enter a sizing decision.
const policies={equal:'Equal weight',quarter:'Quarter Kelly',half:'Half Kelly',full:'Full Kelly',hold:'Buy & hold'};
const fractions={quarter:.25,half:.5,full:1};
const sum=a=>a.reduce((x,y)=>x+y,0);
const modes=['equal','quarter','half','full','hold'];
function demand(valid,msg){if(!valid)throw Error(msg)}
function rangeCheck(c){
 const {start,end,stocks}=c;
 demand(Number.isFinite(c.trailing??0)&&(c.trailing??0)>=0&&(c.trailing??0)<=100,'Trailing stop must be between 0 and 100%.');
 demand(stocks.length&&stocks.length<=40&&new Set(stocks).size===stocks.length,'Choose 1 to 40 different stocks for a custom basket.');
 demand(stocks.every(k=>Object.hasOwn(prices,k)),'Choose only exchange tickers in the stock picker.');
 demand([start,end].every(x=>/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x),'Enter two valid dates.');
 demand(start>='2013-01-01'&&start<end&&end<=days.at(-1),'Use dates between 2013-01-01 and '+days.at(-1)+', with the start before the end.');
 for(const [key,min,max,label] of [['capital',1,1e11,'Capital'],['limit',1,40,'Positions'],['hold',1,750,'Holding period'],['fee',0,500,'Costs'],['slip',0,500,'Slippage'],['cap',1,100,'Stock cap'],['stop',0,100,'Stop'],['target',0,10000,'Target'],['uncertainty',0,100,'Mean shrinkage']]){
  demand(Number.isFinite(c[key])&&c[key]>=min&&c[key]<=max,label+' must be between '+min+' and '+max+'.')
 }
 demand([c.limit,c.hold].every(Number.isInteger),'Sessions and positions must be whole numbers.');
 demand(c.rules.length>=1&&c.rules.length<=8&&c.exit.length<=6,'Use 1–8 entry rules and up to 6 exit rules.');
 demand(['any','all'].includes(c.join)&&modes.slice(0,4).includes(c.policy),'Check rule logic and sizing.');
 const lo=days.findIndex(d=>d>=start),hi=days.findLastIndex(d=>d<=end);
 demand(hi-lo>=2,'The range must contain at least three recorded NSE sessions.');
 return {lo,hi}
}
function asset(k,c,lo,hi){
 const a=prices[k],events=actions[k]||{};
 let data=[],u=1,prior=null,uses=[],start=0;
 for(const [i,p,v,isin] of a){
  if(i>hi)break;
  const event=events[days[i]],factor=event?.[0]||1;
  let problem='';
  if(prior&&i!==prior.i+1)problem='missing EQ session after '+days[prior.i];
  else if(event&&!event[0])problem=event[1];
  else if(prior&&isin&&prior.isin&&isin!==prior.isin&&factor===1&&prior.factor===1)problem='unresolved ISIN change';
  else if(prior&&Math.abs(+p*factor/prior.p-1)>.25)problem='price change over 25% after documented adjustments';
  if(problem){
   demand(i<=lo,k+' on '+days[i]+' · '+problem+'. Choose a range on one side of this boundary or remove the symbol.');
   data=[];u=1;uses=[]
  }
  if(!data.length)start=i;
  u*=factor;
  if(event&&factor!==1)uses.push({k,date:days[i],factor,description:event[1]});
  data.push([i,+p*u,v/u,+p,u]);
  prior={i,p:+p,isin,factor};
 }
 demand(data.length&&start<=lo&&prior.i===hi,k+' has no continuous EQ history for this range. Available observations span '+days[a[0][0]]+' to '+days[a.at(-1)[0]]+'.');
 for(const [d,[f,reason]] of Object.entries(events))if(d>days[lo]&&d<=days[hi]&&!days.includes(d))throw Error(k+' · missing ex-date '+d+' for '+reason+'.');
 const entry=c.rules.map(r=>evaluate(data,r)),exit=c.exit.map(r=>evaluate(data,r));
 const valid=(o,i)=>o.first>=0&&i>=o.first&&Number.isFinite(o.a[i])&&Number.isFinite(o.b[i]);
 const x=data.map(([j,adj,v,p,m],i)=>({
   p,m,adj,ret:i?adj/data[i-1][1]-1:null,
   ready:entry.every(o=>valid(o,i))&&exit.every(o=>valid(o,i)),
   buy:c.join==='all'?entry.every(o=>o.flag[i]):entry.some(o=>o.flag[i]),
   sell:exit.some(o=>o.flag[i])
 }));
 return {k,start,at:j=>x[j-start],uses}
}
// Long-only projection onto the intersection of a box and a cash budget.
function project(a,cap,budget){
 const clip=(x,t)=>Math.min(cap,Math.max(0,x-t));
 if(sum(a.map(x=>clip(x,0)))<=budget)return a.map(x=>clip(x,0));
 let lo=0,hi=Math.max(...a);
 for(let i=0;i<35;i++){let t=(lo+hi)/2;if(sum(a.map(x=>clip(x,t)))>budget)lo=t;else hi=t}
 return a.map(x=>clip(x,hi))
}
// Conditional on today's eligible names. Optimize the empirical mean log-growth
// objective on synchronized, trailing 252-session stock returns, holding open weights fixed.
function kelly(assets,names,j,held,c,budget){
 const fixed=Object.keys(held),all=names.concat(fixed),n=names.length;
 if(all.some(k=>j-assets[k].start<252))return null;
 const ret=all.map(k=>Array.from({length:252},(_,i)=>assets[k].at(j-251+i).ret));
 const means=ret.map(mean),pen=means.map(v=>v*c.uncertainty/100);
 const series=ret.map((a,h)=>a.map(x=>x-pen[h]));
 // Positive denominators are required by log utility.
 const base=ret[0].map((_,i)=>1+sum(fixed.map((k,r)=>held[k]*series[n+r][i])));
 const cap=c.cap/100;
 let w=Array(n).fill(0),diag=sum(series.slice(0,n).map(a=>mean(a.map(x=>x*x))));
 function score(w,derive){
  let s=0,g=Array(n).fill(0);
  for(let t=0;t<252;t++){
   let z=base[t];for(let a=0;a<n;a++)z+=w[a]*series[a][t];
   if(z<=0)return {s:-Infinity};
   s+=Math.log(z);
   if(derive)for(let a=0;a<n;a++)g[a]+=series[a][t]/z
  }
  return {s:s/252,g:g.map(x=>x/252)}
 }
 let step=1/Math.max(diag,1e-9);
 for(let iter=0;iter<120;iter++){
  const {s,g}=score(w,true);if(!g)return null;
  let next=project(w.map((v,i)=>v+step*g[i]),cap,budget);
  if(score(next,false).s<s-1e-13){step/=2;continue}
  let delta=Math.max(...next.map((x,i)=>Math.abs(x-w[i])));w=next;
  if(delta<1e-7)break;
  step*=1.2
 }
 return {w,means:means.slice(0,n)}
}
function learningTrades(c,p){
 // Reference trades use this exact definition, irrespective of Kelly's actual fills.
 const start=Math.max(days.findIndex(d=>d>='2013-01-01'),...Object.values(p.assets).map(x=>x.start));
 const prior=start<p.lo-2?simulate(c,{...p,lo:start,hi:p.lo-1},'equal').trades:[];
 const live=simulate(c,p,'equal').trades;
 return prior.concat(live).filter(x=>x.reason!=='End of test').map(x=>({...x,netReturn:x.pnl/x.paid}))
}
function simulate(c,prepared,policy,review=null){
 const {lo,hi,assets}=prepared,keys=c.stocks.slice().sort(),long=policy==='hold',slots=Math.min(c.limit,keys.length);
 let cash=c.capital,peak=cash,maxOpen=0,skips=0,signals=0,insufficient=0,zero=0,costs=0;
 const history=review?.adaptive?adaptiveHistory(review.samples):fractions[policy]&&c.estimator!=='legacy'?signalLedger(learningTrades(c,prepared)):null;
 const positions=new Map(),trades=[],decisions=[],curve=[],monthly={},byName={};
 let orders=[],sales=new Map(),peakDate=days[lo],trough=null,draw=0;
 const charge=(c.fee+c.slip)/10000;
 const mark=(k,j)=>assets[k].at(j);
 const value=(x,j)=>x.qty*mark(x.k,j).m/x.units*mark(x.k,j).p;
 const equity=j=>cash+sum([...positions.values()].map(x=>value(x,j)));
 function close(x,j,why){
  const gross=value(x,j),net=gross*(1-charge),pnl=net-x.paid;
  costs+=gross*charge;cash+=net;
  trades.push({symbol:x.k,signal:x.signal,entry:days[x.j],exit:days[j],sessions:j-x.j,shares:x.qty,exitShares:x.qty*mark(x.k,j).m/x.units,entryClose:mark(x.k,x.j).p,exitClose:mark(x.k,j).p,paid:x.paid,net,pnl,returnPct:100*pnl/x.paid,reason:why});
  positions.delete(x.k);byName[x.k]=(byName[x.k]||0)+pnl
 }
 if(long)orders=keys.map(k=>({k,budget:c.capital/keys.length,signal:'Initial allocation'}));
 for(let j=lo;j<=hi;j++){
  for(const [k,why] of sales)if(positions.has(k))close(positions.get(k),j,why);
  sales.clear();
  for(const {k,budget,signal} of orders){
   const {p,m}=mark(k,j),unit=p*(1+charge),qty=Math.floor(Math.min(budget,cash)/unit);
   if(qty<=0){skips++;continue}
   let paid=qty*unit;cash-=paid;costs+=qty*p*charge;
   positions.set(k,{k,j,units:m,qty,paid,signal})
  }
  orders=[];maxOpen=Math.max(positions.size,maxOpen);
  if(j===hi)for(const x of [...positions.values()])close(x,j,'End of test');
  const e=equity(j),prev=curve.at(-1)?.e??c.capital;
  if(e>peak){peak=e;peakDate=days[j]}
  const dd=e/peak-1;
  if(dd<draw){draw=dd;trough={peak:peakDate,low:days[j]}}
  curve.push({date:days[j],e,dd,r:e/prev-1,cash});
  const month=days[j].slice(0,7);monthly[month]=(1+(monthly[month]||0))*e/prev-1;
  if(long||j===hi)continue;
  for(const x of positions.values()){
   const r=value(x,j)/(x.qty*mark(x.k,x.j).p)-1;
   x.best=Math.max(x.best??1,1+r);
   const why=c.stop&&r<=-c.stop/100?'Stop signal':c.trailing&&1+r<=x.best*(1-c.trailing/100)?'Trailing stop':c.target&&r>=c.target/100?'Target signal':mark(x.k,j).sell?'Exit rule':j+1-x.j>=c.hold?'Time limit':'';
   if(why)sales.set(x.k,why);
  }
  if(j+1===hi)continue;
  const names=[];
  for(const k of keys){
   if(positions.has(k))continue;
   const a=mark(k,j);if(!a.ready){insufficient++;continue}
   if(a.buy&&(!review||review.schedule.get(days[j])?.has(k))){names.push(k);signals++}
  }
  if(!names.length)continue;
  const room=slots-positions.size;
  if(!room){skips+=names.length;continue}
  const held=Object.fromEntries([...positions.values()].map(x=>[x.k,value(x,j)/e]));
  const budget=cash/e;
  const fit=ks=>history?signalKelly(assets,ks,j,held,c,budget,history):kelly(assets,ks,j,held,c,budget);
  let result=policy==='equal'?null:fit(names);
  if(policy!=='equal'&&!result){insufficient+=names.length;continue}
  // Limit the number of new positions, then refit using only selected names.
  const rank=names.map((k,i)=>({k,w:result?result.w[i]:1})).sort((a,b)=>b.w-a.w||a.k.localeCompare(b.k));
  const chosen=rank.slice(0,room).map(x=>x.k);
  skips+=names.length-chosen.length;
  if(result&&(room<names.length||chosen.some((k,i)=>names[i]!==k)))result=fit(chosen);
  for(let i=0;i<chosen.length;i++){
   const k=chosen[i],fold=review?.folds?.[days[j].slice(0,4)];
   const factor=review?.adaptive?(fold?.fraction??fractions[policy])*adaptiveBrake(assets[k],j):fractions[policy];
   const w=result?result.w[i]*factor:Math.min(Math.min(1/slots,c.cap/100)*(fold?.multiplier??1),c.cap/100,budget/chosen.length);
   if(result)decisions.push({date:days[j],symbol:k,from:days[j-252],...(history?{...result.info[i],edge:result.means[i]}:{meanDaily:result.means[i]}),full:result.w[i],target:w});
   if(w<=1e-9){zero++;continue}
   orders.push({k,budget:e*w,signal:days[j]})
  }
 }
 const ret=cash/c.capital-1,years=(Date.parse(days[hi])-Date.parse(days[lo]))/31557600000;
 const daily=curve.map(x=>x.r),mu=mean(daily),sd=Math.sqrt(sum(daily.map(r=>(r-mu)**2))/(daily.length-1)),down=Math.sqrt(mean(daily.map(r=>Math.min(r,0)**2)));
 const wins=trades.filter(t=>t.pnl>0),losses=trades.filter(t=>t.pnl<0);
 const total=ts=>sum(ts.map(t=>t.pnl)),count=trades.length;
 demand(Math.abs(cash-c.capital-total(trades))<1e-6*c.capital,'Cash reconciliation failed.');
 return {policy,curve,trades,monthly,decisions,byName,ret,final:cash,draw,trough,peak,costs,signals,insufficient,skips,zero,maxOpen,count,
  cagr:years>=1?(1+ret)**(1/years)-1:null,sharpe:sd?mu/sd*Math.sqrt(252):null,sortino:down?mu/down*Math.sqrt(252):null,
  win:count?wins.length/count:null,factor:losses.length?total(wins)/-total(losses):null,expectancy:count?total(trades)/count:null,
  best:count?Math.max(...trades.map(t=>t.pnl)):null,worst:count?Math.min(...trades.map(t=>t.pnl)):null,avgHold:count?mean(trades.map(t=>t.sessions)):null}
}
function prepare(c){
 const {lo,hi}=rangeCheck(c),assets=Object.fromEntries(c.stocks.map(k=>[k,asset(k,c,lo,hi)]));
 return {lo,hi,assets,uses:Object.values(assets).flatMap(a=>a.uses)}
}
function backtest(c){
 const p=prepare(c);
 return {c:structuredClone(c),uses:p.uses,results:Object.fromEntries(modes.map(policy=>[policy,simulate(c,p,policy)]))}
}

