"use strict";
const types={
 recentRsi:['Prior minimum RSI(14)',20,'Lowest Wilder RSI(14) over the prior N sessions, excluding today.',30],
 distance:['Distance below prior high (%)',20,'Percent below the prior N-session closing high. Excludes closes above that high.',2],

 sma:['Price vs SMA',20,'Simple moving average of the last N closes.'],
 ema:['Price vs EMA',20,'An average that gives more weight to recent prices.'],
 emaPair:['Two EMAs',12,'Compare a fast and a slow EMA.',26],
 pair:['Two SMAs',20,'Compare a fast simple average with a slower one.',50],
 rsi:['RSI',14,'Wilder’s momentum scale from 0 to 100. Compare with your threshold.',30],
 macd:['MACD vs signal',0,'12-session EMA minus 26-session EMA, compared with its 9-session EMA.'],
 upper:['Upper Bollinger',20,'Mean close plus two population standard deviations.'],
 lower:['Lower Bollinger',20,'Mean close minus two population standard deviations.'],
 roc:['Rate of change',10,'Percentage change over N sessions, compared with your threshold.',0],
 vol:['Relative volume',20,'Today’s volume divided by the prior N-session average.',1.5],
 high:['Prior high',20,'Highest closing price in the previous N sessions, excluding today.'],
 low:['Prior low',20,'Lowest closing price in the previous N sessions, excluding today.']
};
const relation={gt:'above',lt:'below',up:'crosses up',down:'crosses down'};
const formatRule=r=>r.t==='expression'?conditionText(parseCondition(r.source,r.suggestions)):types[r.t][0]+(r.n?' ('+r.n+(['pair','emaPair'].includes(r.t)?' / '+r.v:'')+')':'')+' '+relation[r.op]+(scalar(r.t)?' '+r.v+(r.t==='roc'?'%':r.t==='vol'?'×':''):'');
const scalar=t=>['rsi','roc','vol','recentRsi','distance'].includes(t);
function mean(x){return x.reduce((a,b)=>a+b,0)/x.length}
function sma(a,n){return a.map((_,i)=>i<n-1?NaN:mean(a.slice(i-n+1,i+1)))}
function ema(a,n){
 let f=a.findIndex(Number.isFinite),v=NaN;
 return a.map((x,i)=>i<f+n-1?NaN:(v=i===f+n-1?mean(a.slice(f,i+1)):v+2/(n+1)*(x-v)))
}
function rsi(a,n){
 let g=0,l=0;
 return a.map((x,i)=>{
 if(!i)return NaN;
 let d=x-a[i-1],up=Math.max(0,d),dn=Math.max(0,-d);
 g=i<=n?g+up/n:(g*(n-1)+up)/n;l=i<=n?l+dn/n:(l*(n-1)+dn)/n;
 return i<n?NaN:g+l===0?NaN:100*g/(g+l)
 })
}
function evaluate(data,r){
 if(r.t==='expression')return evaluateExpression(data,r);
 const {t,n,v,op}=r;
 if(!types[t]||!relation[op]||!Number.isInteger(n)||n<0||n>500||(t!=='macd'&&n<2))throw Error('Set periods between 2 and 500 sessions.');
 if(['pair','emaPair'].includes(t)&&(!Number.isInteger(v)||v<=n||v>500))throw Error('The slow average must exceed the fast SMA and be at most 500.');
 if(scalar(t)&&(!Number.isFinite(v)||(t==='rsi'&&(v<0||v>100))||(t==='vol'&&v<0)))throw Error('Check your indicator threshold.');
 let c=data.map(x=>x[1]),a=c,b=c.map(()=>v);
 if(t==='recentRsi'){
  if(v<0||v>100)throw Error('RSI thresholds must be between 0 and 100.');
  const values=rsi(c,14);
  a=c.map((_,i)=>i<14+n?NaN:Math.min(...values.slice(i-n,i)))
 }
 if(t==='distance'){
  if(v<0||v>100)throw Error('Resistance distance must be between 0 and 100%.');
  a=c.map((x,i)=>i<n?NaN:100*(1-x/Math.max(...c.slice(i-n,i))));
  a=a.map(x=>x>=0?x:NaN)
 }
 if(t==='sma')b=sma(c,n);
 if(t==='ema')b=ema(c,n);
 if(t==='emaPair'){a=ema(c,n);b=ema(c,v)}
 if(t==='pair'){a=sma(c,n);b=sma(c,v)}
 if(t==='rsi')a=rsi(c,n);
 if(t==='macd'){let slow=ema(c,26);a=ema(c,12).map((x,i)=>x-slow[i]);b=ema(a,9)}
 if(t==='roc')a=c.map((x,i)=>(x/c[i-n]-1)*100);
 if(t==='vol'){let z=data.map(x=>x[2]),avg=sma(z,n);a=z.map((x,i)=>avg[i-1]>0?x/avg[i-1]:NaN)}
 if(t==='upper'||t==='lower')b=sma(c,n).map((m,i)=>m+(t==='upper'?2:-2)*Math.sqrt(mean(c.slice(i-n+1,i+1).map(y=>(y-m)**2))));
 if(t==='high'||t==='low')b=c.map((_,i)=>i<n?NaN:(t==='high'?Math.max:Math.min)(...c.slice(i-n,i)));
 let flag=a.map((x,i)=>op==='gt'?x>b[i]:op==='lt'?x<b[i]:op==='up'?x>b[i]&&a[i-1]<=b[i-1]:x<b[i]&&a[i-1]>=b[i-1]);
 return {r,a,b,flag,first:a.findIndex((x,i)=>Number.isFinite(x)&&Number.isFinite(b[i])&&(!['up','down'].includes(op)||Number.isFinite(a[i-1]-b[i-1])))}
}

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


'use strict';
// Independent equal-position reference ledger for exactly one strategy/basket/cost setting.
// Entries from the current close cannot have matured yet. Settlement includes today's close.
function signalLedger(trades){
 const sorted=trades.slice().sort((a,b)=>a.exit.localeCompare(b.exit));
 const groups=new Map(),pool={n:0,total:0,square:0,wins:0},dates=new Set();
 let ptr=0,last='',asof='';
 function update(v,r){v.n++;v.total+=r;v.square+=r*r;v.wins+=Number(r>0)}
 return function at(date){
  if(date<asof)throw Error('Signal ledger must advance chronologically.');
  asof=date;
  while(ptr<sorted.length&&sorted[ptr].exit<=date){
   const {symbol,exit,entry,netReturn:r}=sorted[ptr++];
   if(!(entry<exit&&Number.isFinite(r)))throw Error('Bad closed reference trade.');
   let g=groups.get(symbol);
   if(!g){g={n:0,total:0,square:0,wins:0};groups.set(symbol,g)}
   update(pool,r);update(g,r);last=exit;dates.add(exit)
  }
  return k=>{
   const own=groups.get(k),n=own?.n||0,other=pool.n-n;
   // Mix two observed distributions, without generating returns or fictitious trades.
   const w=other?n/(n+20):1;
   const moment=f=>w*(n?own[f]/n:0)+(1-w)*(other?(pool[f]-(own?.[f]||0))/other:0);
   const mu=moment('total'),variance=Math.max(0,moment('square')-mu*mu);
   return {closed:pool.n,stockClosed:n,exitDays:dates.size,lastExit:last,stockShare:n?w:0,
    stockMean:n?own.total/n:null,poolMean:pool.n?pool.total/pool.n:null,
    mean:pool.n?mu:null,win:pool.n?moment('wins'):null,sigma:pool.n?Math.sqrt(variance):null,
    ready:pool.n>=20&&dates.size>=5}
  }
 }
}
// Second-order expected-log objective. Estimate the marginal moments from net trades.
// Daily price returns are used only for contemporaneous correlations, not expected edge.
function signalKelly(assets,names,j,held,c,budget,history){
 const fixed=Object.keys(held),all=names.concat(fixed),n=names.length;
 const info=all.map(history(days[j]));
 const r=info.map(x=>x.mean==null?null:(1-c.uncertainty/100)*x.mean);
 const result=w=>({w,means:r.slice(0,n),info:info.slice(0,n)});
 let w=Array(n).fill(0);
 if(!info[0]?.ready||!r.slice(0,n).some(x=>x>0))return result(w);
 if(all.some(k=>j-assets[k].start<252))return null;
 const normalized=all.map(k=>{
  const a=Array.from({length:252},(_,t)=>assets[k].at(j-251+t).ret);
  if(!a.every(Number.isFinite))throw Error('Missing correlation input for '+k);
  const m=mean(a),v=a.map(x=>x-m),s=Math.sqrt(sum(v.map(x=>x*x)));
  return v.map(x=>s?x/s:0)
 });
 const H=names.map((_,i)=>all.map((_,l)=>{
  let rho=i===l?1:0;
  if(i!==l)for(let t=0;t<252;t++)rho+=normalized[i][t]*normalized[l][t];
  return info[i].sigma*info[l].sigma*rho+r[i]*r[l]
 }));
 const b=names.map((_,i)=>r[i]-sum(fixed.map((k,l)=>held[k]*H[i][n+l])));
 const scale=Math.max(1e-12,...H.map(row=>sum(row.slice(0,n).map(Math.abs))));
 const cap=c.cap/100;
 for(let it=0;it<300;it++){
  const z=w.map((v,i)=>r[i]>0?v+(b[i]-sum(w.map((x,l)=>x*H[i][l])))/scale:0);
  const next=project(z,cap,budget);
  const error=Math.max(...w.map((v,i)=>Math.abs(v-next[i])));
  w=next;if(error<1e-9)break
 }
 return result(w)
}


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

const $=id=>document.getElementById(id),{days,prices,refs}=JSON.parse($('market').textContent),{actions,meta}=JSON.parse($('ca').textContent);
const symbols=Object.keys(prices).sort(),esc=s=>String(s).replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[x]));
const fmt=(n,d=2)=>n==null||!Number.isFinite(n)?'—':n.toLocaleString('en-IN',{maximumFractionDigits:d,minimumFractionDigits:d}),money=n=>n==null?'—':'₹'+fmt(n),pct=n=>n==null?'—':fmt(100*n)+'%',tone=n=>n<0?'negative':n>0?'positive':'',signed=(n,f=pct)=>'<span class="'+tone(n)+'">'+f(n)+'</span>';
const paths={spark:'M12 1Q13 11 23 12Q13 13 12 23Q11 13 1 12Q11 11 12 1Z',play:'M5 3L21 12L5 21Z',send:'M3 3L22 12L3 21L6 12ZM6 12H21',sliders:'M1 5H7M11 5H23M1 12H15M19 12H23M1 19H5M9 19H23M7 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M15 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0M5 19a2 2 0 1 0 4 0a2 2 0 1 0-4 0',plus:'M12 4V20M4 12H20',trash:'M5 6L6 21H18L19 6M3 6H21M9 6V3H15V6M10 10V17M14 10V17'};
const icon=(name,w=20)=>'<svg viewBox="0 0 24 24" width="'+w+'" height="'+w+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i,el.closest('h2')?25:20));
let stocks=symbols.slice(0,40),current=null,tab='Overview',active='half',runs=[],chart=null,dirty=false;
const labels={emaPair:'Two EMAs',recentRsi:'Prior min RSI(14)',distance:'Below high (%)',sma:'Price vs SMA',ema:'Price vs EMA',rsi:'RSI',pair:'Two SMAs',high:'Prior high',low:'Prior low',vol:'Rel. volume',roc:'ROC %',macd:'MACD',upper:'Upper band',lower:'Lower band'};
const opts=(obj,v)=>Object.entries(obj).map(([k,s])=>'<option value="'+k+'" '+(k===v?'selected':'')+'>'+s+'</option>').join('');
const presets={custom:[[rule()],[]],dip:[[rule(),rule('sma','gt',200)],[]],cross:[[rule('pair','up')],[rule('pair','down')]],break:[[rule('high','gt')],[rule('low','lt',10)]],bands:[[rule('lower','lt')],[rule('sma','gt')]],momentum:[[rule('macd','up')],[rule('macd','down')]]};
function addRule(id,r){
 const parent=$(id),box=document.createElement('div');box.className='rule';parent.append(box);
 function paint(x){
 if(x.t==='expression'){
  box.innerHTML='<div class="split"><span>Grouped rule <em></em></span><button title="Remove condition" aria-label="Remove condition">'+icon('trash',16)+'</button></div><textarea aria-label="Grouped rule" rows="5" style="width:100%;font:inherit;resize:vertical"></textarea>';
  const input=box.querySelector('textarea');input.value=x.source;
  box.read=()=>({t:'expression',source:input.value,suggestions:x.suggestions||{}});
  box.querySelector('button').onclick=()=>{box.remove();renumber();changed(true)};
  return
 }
 const {t,op,n,v}=x,threshold=scalar(t)||['pair','emaPair'].includes(t);
 box.innerHTML='<div class="split"><span>'+(id==='rules'?'Condition':'Exit')+' <em></em></span>'+(threshold?'<small>· '+(['pair','emaPair'].includes(t)?'fast':'period')+'</small><input type="number" aria-label="Indicator period" class="period" value="'+n+'">':'')+'<button title="Remove condition" aria-label="Remove condition">'+icon('trash',16)+'</button></div><div class="ruleline"><select aria-label="Indicator" title="'+esc(types[t][2])+'">'+opts(labels,t)+'</select><select aria-label="Comparison">'+opts(relation,op)+'</select>'+(t==='macd'?'<small>Signal</small>':'<input type="number" aria-label="'+(threshold?'Threshold or slow period':'Period')+'" value="'+(threshold?v:n)+'">')+'</div>';
 const [type,rel]=box.querySelectorAll('select'),val=box.querySelector('.ruleline input'),per=box.querySelector('.period');
 box.read=()=>rule(t,rel.value,t==='macd'?0:(per||val).valueAsNumber,threshold?val.valueAsNumber:0);
 type.onchange=()=>{paint(rule(type.value,rel.value));renumber()};
 box.querySelector('button').onclick=()=>{box.remove();renumber();changed(true)}
 }
 paint(r);renumber()
}
function renumber(){for(const id of ['rules','exit'])Array.from($(id).children).forEach((el,i)=>el.querySelector('em').textContent=i+1);$('logic').hidden=$('rules').children.length<2}
function setRules(r,e){for(let [id,list] of [['rules',r],['exit',e]]){$(id).replaceChildren();list.forEach(x=>addRule(id,x))}renumber()}
function chips(){
 $('stocks').replaceChildren();for(let k of stocks){let b=document.createElement('button');b.textContent=k+'  ×';b.onclick=()=>{stocks=stocks.filter(s=>s!==k);chips();changed()};$('stocks').append(b)}
 let b=document.createElement('button');b.innerHTML=icon('plus');b.className='pick';b.title='Select stocks';b.setAttribute('aria-label','Select stocks');b.onclick=picker;$('stocks').append(b)
}
function modal(title,html){$('heading').textContent=title;$('content').innerHTML=html;if(!$('modal').open)$('modal').showModal()}
$('close').onclick=()=>$('modal').close();
function picker(){
 modal('Choose NSE symbols','<input id="search" type="search" placeholder="Search tickers" aria-label="Search tickers"><div class="split"><small id="chosen"></small><button id="done" class="outline">Done</button></div><div class="results" id="picklist"></div><p>Custom basket only. Available dates can include gaps. Daily Nifty 200 membership is incomplete.</p>');
 function draw(){const q=$('search').value.trim().toUpperCase();$('picklist').replaceChildren();$('chosen').textContent=stocks.length+' selected · 40 maximum';
 for(const k of symbols.filter(k=>k.includes(q))){let b=document.createElement('button'),a=prices[k];b.innerHTML='<b>'+esc(k)+'</b><small>'+days[a[0][0]]+' – '+days[a.at(-1)[0]]+'</small>'+(stocks.includes(k)?'✓':'＋');b.onclick=()=>{if(stocks.includes(k))stocks=stocks.filter(v=>v!==k);else if(stocks.length<40)stocks.push(k);chips();draw();changed()};$('picklist').append(b)}
 if(!$('picklist').children.length)$('picklist').textContent='No matching symbol.'}
 $('done').onclick=()=>$('modal').close();$('search').oninput=draw;draw();$('search').focus()
}
const nums=['capital','limit','hold','fee','slip','stop','target','trailing','cap','uncertainty'],strs=['start','end','join','policy','estimator'];
function settings(){
 let c={stocks:[...stocks]};
 for(let k of nums)c[k]=k==='capital'?(/^[\d,]+(\.\d+)?$/.test($(k).value.trim())?Number($(k).value.replaceAll(',','')):NaN):$(k).valueAsNumber;
 for(let k of strs)c[k]=$(k).value;
 for(let k of ['rules','exit'])c[k]=Array.from($(k).children,x=>x.read());
 return c
}
function setConfig(c){
 c={trailing:0,estimator:'legacy',...c};
 stocks=c.stocks.slice();chips();for(let k of [...nums,...strs])$(k).value=c[k];
 $('capital').value=c.capital.toLocaleString('en-IN',{maximumFractionDigits:2});
 $('preset').value='custom';setRules(c.rules,c.exit);$('risk').open=!!(c.exit.length||c.trailing||c.stop||c.target||c.fee||c.slip||c.cap!==100||c.uncertainty!==50);
 changed()
}
const description=c=>c.stocks.join(', ')+' · '+c.start+' to '+c.end+' · '+c.rules.map(formatRule).join(c.join==='all'?' AND ':' OR ')+' · '+c.hold+' sessions · '+policies[c.policy];
function changed(custom=false){if(custom)$('preset').value='custom';dirty=true;$('stale').hidden=!current;$('warn').hidden=true}
$('preset').onchange=()=>{setRules(...presets[$('preset').value]);$('join').value='all';$('risk').open=!!$('exit').children.length;changed()};
$('more').onclick=()=>{addRule('rules',rule('sma','gt',200));changed(true)};
$('exitMore').onclick=()=>{addRule('exit',rule('rsi','gt',70));changed(true)};
document.querySelector('.settings').addEventListener('input',e=>changed(!!e.target.closest('.rule')));
for(let id of ['start','end'])$(id).max=days.at(-1);
function csv(name,rows){
 if(!rows.length)return;
 const q=x=>'"'+String(x??'').replaceAll('"','""')+'"',keys=Object.keys(rows[0]);
 const a=document.createElement('a');a.download='TradeMind-'+name+'.csv';a.href=URL.createObjectURL(new Blob(['\uFEFF'+[keys,...rows.map(r=>keys.map(k=>r[k]))].map(row=>row.map(q).join(',')).join('\r\n')],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500)
}
function tbl(head,rows){return '<div class="scroll"><table><thead><tr>'+head.map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+rows.map(a=>'<tr>'+a.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}
const stat=rows=>'<div class="stats">'+rows.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>';
const tabs=['Overview','Trades','Kelly','Monthly','Compare'];
const empty='<div class="plot empty"><div><svg viewBox="0 0 96 62" width="90"><path fill="#c6c3ff" d="M3 59V44L29 30V59Z"/><path fill="#a49bff" d="M34 59V29L60 15V59Z"/><path fill="#7e70ff" d="M65 59V15L92 1V45Z"/></svg>Run a backtest to see results</div></div>';
const colors=['#4025ee','#089e96','#96a5bb'];
function drawChart(canvas,series){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 const dpr=devicePixelRatio||1;canvas.width=w*dpr;canvas.height=h*dpr;const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
 const values=series.flatMap(x=>x.curve.map(v=>v.e)),a=Math.min(...values),b=Math.max(...values),pad=(b-a)*.08||a*.02||1;
 const l=w<460?63:83,T=14,B=h-29,W=w-l-14,N=series[0].curve.length;
 const X=i=>l+W*i/(N-1),Y=v=>T+(B-T)*(b+pad-v)/(b-a+pad*2);
 ctx.font='12px Segoe UI, Arial';ctx.textAlign='right';ctx.fillStyle='#5d6b84';
 for(let j=0;j<=5;j++){let y=T+(B-T)*j/5;ctx.strokeStyle='#e0e6f1';ctx.beginPath();ctx.moveTo(l,y);ctx.lineTo(w-8,y);ctx.stroke();let val=b+pad-j*(b-a+2*pad)/5;ctx.fillText('₹'+(val>=1e7?fmt(val/1e7,2)+'Cr':val>=1e5?fmt(val/1e5,2)+'L':fmt(val,0)),l-8,y+4)}
 const ticks=Math.min(N-1,w<460?2:5);
 for(let i=0;i<=ticks;i++){let j=Math.round(i*(N-1)/ticks);ctx.textAlign=i===0?'left':i===ticks?'right':'center';ctx.fillText(series[0].curve[j].date.slice(0,N>130?7:10),X(j),h-5)}
 series.slice().reverse().forEach((s,i)=>{ctx.strokeStyle=colors[series.length-i-1];ctx.lineWidth=i===series.length-1?2.3:1.55;ctx.beginPath();s.curve.forEach((v,j)=>j?ctx.lineTo(X(j),Y(v.e)):ctx.moveTo(X(j),Y(v.e)));ctx.stroke()});
 const tip=$('tip');
 canvas.onpointermove=e=>{const i=Math.min(N-1,Math.max(0,Math.round((e.offsetX-l)/W*(N-1))));tip.textContent=series[0].curve[i].date+'\n'+series.map(s=>policies[s.policy]+'   '+money(s.curve[i].e)).join('\n');tip.hidden=false;tip.style.left=Math.max(0,Math.min(X(i)+8,w-tip.offsetWidth-3))+'px';tip.style.top='0'};
 canvas.onpointerleave=()=>tip.hidden=true
}
function compareTable(rs){
 return tbl(['Sizing','Return','Final equity','CAGR','Drawdown','Sharpe','Trades','Win rate'],rs.map(r=>[policies[r.policy],signed(r.ret),money(r.final),pct(r.cagr),signed(r.draw),fmt(r.sharpe),r.count,pct(r.win)]))
}
function render(){
 document.body.classList.toggle('modelMode',tab==='Models');
 chart?.disconnect();$('tabs').replaceChildren();
 for(const t of tabs){const b=document.createElement('button');b.textContent=t;b.className=tab===t?'active':'';b.onclick=()=>{tab=t;render()};$('tabs').append(b)}
 const c=current?.c,r=current?.results[active],out=$('result'),rs=current?.results;
 const series=[r,rs?.[active==='equal'?'half':'equal'],rs?.hold];
 $('further').replaceChildren();out.innerHTML='';
 if(tab==='Models')return modelPanel();
 if(tab==='Investing')return investmentPanel();
 if(!current&&tab!=='Overview'){out.innerHTML='<div class="pad"><h2>'+tab+'</h2>'+empty+'</div>';return}
 if(tab==='Market'){marketReview();return}
 if(tab==='Overview'){
 const rows=[['Return',r?signed(r.ret):'—','Net change vs starting capital'],['Final equity',r?'₹'+fmt(r.final,0):'—','After liquidation and configured costs'],['Drawdown',r?signed(r.draw):'—','Worst fall from a running peak'],['Trades',r?r.count:'—','Closed positions']];
 out.innerHTML='<div class="metrics">'+rows.map(([t,v,h])=>'<div>'+t+'<span class="hint" title="'+h+'">ⓘ</span><b>'+v+'</b></div>').join('')+'</div><div class="pad"><div class="split charthead"><h2>Portfolio value</h2><div class="legend">'+(r?series.map(s=>policies[s.policy]):['Half Kelly','Equal weight','Buy & hold']).map((n,i)=>'<span><b style="background:'+colors[i]+'"></b>'+n+'</span>').join('')+'</div></div>'+(r?'<div class="plot"><canvas id="plot" aria-label="Equity in rupees over the selected period"></canvas><div id="tip" class="tip" hidden></div></div><p>'+policies[active]+' · '+r.curve[0].date+' to '+r.curve.at(-1).date+' · Historical backtest · '+(c.fee+c.slip)+' bps per side · Dividends excluded</p>':empty)+'</div>';
 if(r){chart=new ResizeObserver(()=>drawChart($('plot'),series));chart.observe($('plot'))}
 }else{
 out.innerHTML='<div class="pad"><div class="split"><h2>'+tab+'</h2><select id="view" aria-label="View sizing">'+opts(Object.fromEntries(modes.slice(0,4).map(k=>[k,policies[k]])),active)+'</select></div><div id="body"></div></div>';
 $('view').onchange=()=>{active=$('view').value;render()};
 const body=$('body');
 if(tab==='Trades'){
 body.innerHTML='<p>Long positions · execution closes from the imported history.</p>'+(!r.count?'<p>No completed trades.</p>':tbl(['Stock','Signal','Entry','Exit','Days','Shares','Entry ₹','Exit ₹','Net P&L','Return','Exit reason'],r.trades.map(t=>[esc(t.symbol),t.signal,...[t.entry,t.exit].map(d=>d),t.sessions,t.shares,t.entryClose,t.exitClose,signed(t.pnl,money),pct(t.returnPct/100),t.reason]))+'<button class="outline" id="log">Export trades</button>');
 if($('log'))$('log').onclick=()=>csv(active+'-trades',r.trades)
 }else if(tab==='Kelly'){
 const x=active==='equal'?rs.half:r;
 const conditional=c.estimator!=='legacy',label=conditional?'Signal Kelly uses net results from the same rules on this basket. The equal-weight reference includes eligible signals Kelly skipped. At least 20 completed reference trades on five exit dates are required. Each stock borrows evidence from other stocks following the same rules. The latest 252 daily returns supply only correlations.':'Original model uses 252 daily stock returns through the signal close.';
 body.innerHTML='<p>'+label+' '+c.uncertainty+'% mean shrinkage · '+c.cap+'% cap per new holding · no leverage.</p>'+compareTable(modes.slice(0,4).map(k=>rs[k]))+'<h3>'+policies[x.policy]+' sizing decisions</h3><p>Targets are fractions of equity at the signal. Orders use whole shares at the next close. Zero means stay in cash for that signal.</p>'+(!x.decisions.length?'<p>No eligible sizing decisions in this window.</p>':conditional?tbl(['Signal','Stock','Closed','Same stock','Last exit','Net mean','Shrunk edge','Full target','Sized target'],x.decisions.map(d=>[d.date,esc(d.symbol),d.closed,d.stockClosed,d.lastExit||'—',pct(d.mean),d.ready?pct(d.edge):'Waiting',pct(d.full),pct(d.target)])):tbl(['Signal','Stock','Base date','Mean / day','Full target','Sized target'],x.decisions.map(d=>[d.date,esc(d.symbol),d.from,pct(d.meanDaily),pct(d.full),pct(d.target)]))+'<button class="outline" id="weights">Export weights</button>');
 if(conditional&&x.decisions.length)body.insertAdjacentHTML('beforeend','<button class="outline" id="signalCsv">Export signal weights</button>');
 if($('signalCsv'))$('signalCsv').onclick=()=>csv(x.policy+'-signal-targets',x.decisions);
 if($('weights'))$('weights').onclick=()=>csv(x.policy+'-targets',x.decisions)
 }else if(tab==='Monthly'){
 const years=[...new Set(Object.keys(r.monthly).map(k=>k.slice(0,4)))];
 body.innerHTML='<p>Compounded monthly change in equity. First and last months can be partial.</p>'+tbl(['Year',...'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')],years.map(y=>[y,...Array.from({length:12},(_,i)=>{const v=r.monthly[y+'-'+String(i+1).padStart(2,'0')];return v==null?'—':'<span style="display:block;padding:6px;border-radius:4px;background:'+(v>0?'#daf6ee':v<0?'#ffe2e3':'#f2f5fb')+'">'+signed(v)+'</span>'})]))
 }else{
 body.innerHTML='<p>Same inputs and dates across sizing methods. Buy &amp; hold uses all selected names at equal initial weights.</p>'+compareTable(Object.values(rs))+'<h3>Holding period analysis</h3><p>Only the maximum duration changes. Exit signals can shorten a trade.</p><button class="outline" id="duration">Compare 5, 10, 20 and 60 sessions</button><div id="periods"></div><h3>Recent strategies</h3>'+historyTable();
 $('duration').onclick=durationTable;
 body.insertAdjacentHTML('afterbegin','<h3>Adaptive Kelly</h3><p>Use three prior years to select the Kelly fraction each January. Compare it with equal weighting at a similar risk target.</p><button id="walkTest" class="outline">Run walk-forward comparison</button><div id="walkResult" aria-live="polite"></div>');
 $('walkTest').onclick=()=>{try{showWalk()}catch(e){$('walkResult').textContent=e.message}};
 if(current.review&&!dirty)showWalk()
 }
 }
 if(!r)return;
 $('further').innerHTML='<section class="panel pad"><div class="split"><h2>Performance details</h2><button id="curve" class="outline">Export equity</button></div><p>'+esc(description({...c,policy:active}))+'</p>'+(!r.count?'<div class="note">No trades executed. Signal Kelly waits for 20 closed reference trades over five exit dates. Check the entry conditions, available history, whole-share budget and Kelly weights.</div>':'')+stat([['Net change',signed(r.final-c.capital,money)],['CAGR',pct(r.cagr)],['Sharpe',fmt(r.sharpe)],['Sortino',fmt(r.sortino)],['Win rate',pct(r.win)],['Profit factor',fmt(r.factor)],['Mean P&L / trade',money(r.expectancy)],['Best trade',money(r.best)],['Worst trade',money(r.worst)],['Avg. sessions',fmt(r.avgHold,1)],['Peak open positions',r.maxOpen],['Costs',money(r.costs)]])+'<p>'+(r.trough?'Deepest decline from '+r.trough.peak+' to '+r.trough.low+'. ':'')+r.signals+' entry signals · '+r.skips+' capacity or budget skips · '+r.zero+' zero targets · '+r.insufficient+' stock sessions lacking history.</p><details><summary>Data checks and adjustments</summary><p>Price returns only. '+(current.uses.length?'NSE adjustments in the input history are shown below.':'No split or bonus factors applied.')+'</p>'+tbl(['Stock','Ex-date','Factor','NSE notice'],current.uses.map(a=>[esc(a.k),a.date,a.factor,'<a target="_blank" rel="noopener" href="'+meta[a.date.slice(0,4)][0]+'">'+esc(a.description)+' ↗</a>']))+'</details></section>';
 $('curve').onclick=()=>csv(active+'-equity',r.curve)
}


const cacheKey='trademind-csv-v1';
let saved=[];
try{saved=JSON.parse(sessionStorage.getItem(cacheKey)||'[]').slice(0,15)}catch{}
function keep(c){
 saved=[c,...saved.filter(x=>JSON.stringify(c)!==JSON.stringify(x))].slice(0,15);
 try{sessionStorage.setItem(cacheKey,JSON.stringify(saved))}catch{}
}
function historyTable(){
 return runs.length?tbl(['Run','Dates','Sizing','Hold','Return','Drawdown','Trades'],runs.slice(0,8).map(({c,results},i)=>{
 const r=results[c.policy];return [esc(c.stocks.join(', ')),c.start+' – '+c.end,policies[c.policy],c.hold,signed(r.ret),signed(r.draw),r.count]})):'<p>No tests in this session.</p>'
}
function showHistory(){
 modal('Run history',historyTable()+'<h3>Saved settings</h3><p>Only inputs are saved in this browser. Load a strategy and run it to recalculate.</p>'+saved.map((c,i)=>'<div class="item"><div class="split"><b>'+esc(c.stocks.join(', '))+'</b><button data-load="'+i+'" class="outline">Load settings</button></div><p>'+esc(description(c))+' · ₹'+fmt(c.capital,0)+' · '+(c.fee+c.slip)+' bps per side</p></div>').join(''));
 document.querySelectorAll('[data-load]').forEach(b=>b.onclick=()=>{setConfig(saved[b.dataset.load]);$('modal').close();window.scrollTo(0,0)})
}
function durationTable(){
 const c=current.c,p=prepare(c),rows=[...new Set([5,10,20,60,c.hold])].sort((x,y)=>x-y).map(hold=>{
 const r=simulate({...c,hold},p,active);return [hold,r.count,pct(r.ret),money(r.final),pct(r.draw),fmt(r.avgHold,1)]});
 $('periods').innerHTML=tbl(['Sessions','Trades','Return','Final equity','Drawdown','Avg. hold'],rows);return rows
}
function fail(e){$('warn').textContent=e.message;$('warn').hidden=false}
function run(){
 let c=settings();return commitRun(backtest(c),c)
}
function commitRun(res,c){
 current=res;active=c.policy;tab='Overview';dirty=false;$('stale').hidden=true;$('warn').hidden=true;
 runs.unshift(res);runs=runs.slice(0,8);keep(c);render();return res.results[active]
}
$('run').onclick=async()=>{
 if(pendingSetup){showChat();bubble('assistant','Finish or cancel the draft first.\n'+draftSummary(pendingSetup));return}
 if(tab==='Models'){render();return}
 if(tab==='Investing'){$('investRun').click();return}
 $('run').disabled=true;await new Promise(r=>setTimeout(r,25));
 try{run();if(innerWidth<=880)$('result').scrollIntoView({block:'start'})}catch(e){fail(e);$('warn').scrollIntoView({block:'center'})}finally{$('run').disabled=false}
};
$('saved').onclick=showHistory;
$('lab').onclick=()=>{tab='Overview';render();window.scrollTo(0,0)};

$('methods').onclick=()=>modal('How this test works','<p>Daily closes generate signals for the next close. Trades use whole shares and estimated per-side costs. Choose a maximum hold and optional stops. Trailing stops track the highest close since entry. Equal sizing splits positions across slots. Strategy Kelly learns from completed reference trades and can stay in cash. Check the Kelly tab for weights. Uploaded prices come from you. No broker orders are placed.</p>');
setRules(...presets.custom);chips();render();

// Only explicit and supported changes reach the calculator. Model output never supplies prices.
function rule(t='rsi',op='lt',n=types[t][1],v=types[t][3]??0){return {t,op,n,v}}
const aliases={'infosys':'INFY','tata consultancy services':'TCS','hdfc bank':'HDFCBANK','state bank of india':'SBIN','icici bank':'ICICIBANK','reliance industries':'RELIANCE','bharti airtel':'BHARTIARTL','tata steel':'TATASTEEL','axis bank':'AXISBANK','hindustan unilever':'HINDUNILVR','bajaj finance':'BAJFINANCE'};
function symbolsIn(text){
 let s=' '+text+' ';
 for(const [a,b] of Object.entries(aliases))s=s.replace(new RegExp('\\b'+a+'\\b','ig'),b);
 return [...new Set(s.split(/[^a-z0-9&-]+/i).filter(x=>x&&Object.hasOwn(prices,x.toUpperCase())&&(!/^(it|idea|today|policy|power|time|target|sun|page|max|lt|of|all|bank|only|for|and|can|at|cash|stock|first|last|end|is|on|high|low|go|close|rate|five|one|best|stop|hold|next|open|new|long|position|risk|india|more|set|value|market|chart|cost|limit|profit|return|use|above|below|sell|buy|test|yes|no|data|trade|daily|net|money|how|month|year|start|any|each|cap|change|zero|after|before|just|day|price|take|shares|same|add|over|under|now|run|top|future|name|instead|previous|rule|vol|indian|average|red|green|total|gold)$/i.test(x)||x===x.toUpperCase())).map(x=>x.toUpperCase()))]
}
function normalize(text){
 return text.toLowerCase().replace(/[–—]/g,'-').replace(/(\d),(?=\d)/g,'$1').replace(/(\d)\s*[- ](?:trading )?days?\b/g,'$1 days').replace(/\brelative strength index\b/g,'rsi').replace(/\bexponential moving average\b/g,'ema').replace(/\b(?:simple )?moving average\b/g,'sma').replace(/\b(?:is |goes |dips |falls |drops |slips |moves |breaks |stays |rises |gets |closes )+(?=above|below|under|over)/g,'').replace(/less than|lower than|beneath|under|below|<(?!=)/g,'below').replace(/greater than|higher than|above|over\b|>(?!=)/g,'above').replace(/\b(?:its |the |a )+(?=\d|rsi|ema|sma|macd)/g,'').replace(/cross(?:es|ing|ed)?\s*(?:up through|up|above)/g,'crosses above').replace(/cross(?:es|ing|ed)?\s*(?:down through|down|below)/g,'crosses below').replace(/(\d+) days (sma|ema)/g,'$1 $2').replace(/\b(rsi|roc)\s*\((\d+)\)/g,'$1 $2').replace(/\s+/g,' ').trim()
}
function parseSignals(s){
 const out=[],op=d=>d.includes('cross')?(d.includes('below')?'down':'up'):d.includes('below')?'lt':'gt';
 let m=s.match(/(?:sma\s*)?(\d+)\s*(?:sma\s*)?(crosses above|crosses below|above|below)\s*(?:sma\s*)?(\d+)\s*(?:sma)?\b/);
 if(m&&m[0].includes('sma')&&s.includes('sma')&&!/ema/.test(m[0])&&(/sma\s*\d+\s*(?:crosses )?(?:above|below)|\d+\s*sma\s*(?:crosses )?(?:above|below)/.test(m[0]))){out.push(rule('pair',op(m[2]),+m[1],+m[3]));s=s.replace(m[0],' ')}
 for(let a of s.matchAll(/\b(rsi|roc|relative volume|volume)\s*(\d+)?\s*(?:is |goes |falls |drops |hits |of )?((?:crosses )?(?:above|below))\s*(-?\d+(?:\.\d+)?)/g)){
 let t=a[1].includes('volume')?'vol':a[1];out.push(rule(t,op(a[3]),+(a[2]||types[t][1]),+a[4]))}
 for(let a of s.matchAll(/((?:crosses )?(?:above|below))\s*(?:(\d+)\s*(sma|ema)|(sma|ema)\s*\(?(\d+))/g))out.push(rule(a[3]||a[4],op(a[1]),+(a[2]||a[5])));
 for(let a of s.matchAll(/\bmacd\s*(?:line )?((?:crosses )?(?:above|below))/g))out.push(rule('macd',op(a[1])));
 for(let a of s.matchAll(/((?:crosses )?(?:above|below))\s*(?:the )?(lower|upper)\s*(?:bollinger|band)/g))out.push(rule(a[2],op(a[1]),+(s.match(/(\d+) days bollinger/)?.[1]||20)));
 for(let a of s.matchAll(/(\d+) days (?:closing )?(breakout|high|low)/g))out.push(rule(a[2]==='low'?'low':'high',a[2]==='low'?'lt':'gt',+a[1]));
 if(!out.length&&/golden cross|death cross/.test(s))out.push(rule('pair',s.includes('death')?'down':'up',50,200));
 return out
}
const namePolicy=q=>/quarter[- ]?kelly|one fourth kelly/.test(q)?'quarter':/half[- ]?kelly|50% kelly/.test(q)?'half':/full[- ]?kelly/.test(q)?'full':/equal[- ]?(?:weight|allocation)/.test(q)?'equal':null;
function parseEdit(text,base,lastField){
 let q=normalize(text).replaceAll('crossabove','crossover'),c=structuredClone(base),fields=[],missing=[];
 function put(key,v){c[key]=v;fields.push(key)}
 let names=symbolsIn(text);
 if(names.length)put('stocks',/\b(remove|exclude|drop)\b/.test(q)?c.stocks.filter(s=>!names.includes(s)):/\b(add|include|also test)\b/.test(q)?[...new Set([...c.stocks,...names])]:names);
 if(/\b(?:short sell|shorting|go short|sell short|options?|futures?|intraday|trailing stop|vwap|supertrend|atr|stochastic|adx|weekly|minute|leverage|penny stocks|crypto|bitcoin|p\/e|fibonacci|short strategy)\b|[<>]=/.test(q))missing.push('That instruction includes an unsupported instrument, indicator or order type. I can use daily EQ closes, long positions and the rules in Strategy settings.');
 let parts=q.split(/\b(?:exit|sell|close (?:it|the trade|position))\s*(?:when|once|if|at|on)?\s*/);
 let entries=parseSignals(parts[0]),exits=parseSignals(parts.slice(1).join(' '));
 if(entries.length){
  let plus=/\b(?:add|also require|and require|keep .+ and)\b/.test(parts[0]);
  if(plus)entries=[...c.rules,...entries];
  else if(entries.length===1&&/change|instead|replace|make (?:it|rsi)|adjust/.test(q)&&c.rules.some(r=>r.t===entries[0].t))entries=c.rules.map(r=>r.t===entries[0].t?entries[0]:r);
  put('rules',entries);if(!plus||/\bor\b/.test(parts[0]))c.join=/\bor\b/.test(parts[0])?'any':'all'
 }
 if(exits.length)put('exit',exits);
 if(/remove (?:the )?exit|clear exits/.test(q))put('exit',[]);
 if(/remove (?:the )?(?:rsi|sma|ema|macd)/.test(q))put('rules',c.rules.filter(r=>!q.includes(r.t)));
 if(!entries.length&&!exits.length){
  let preset=/mean reversion|bollinger bounce/.test(q)?'bands':/moving average crossover|sma crossover|sma crossabove/.test(q)?'cross':/rsi pullback/.test(q)?'dip':/macd momentum/.test(q)?'momentum':/breakout/.test(q)?'break':null;
  if(preset){let [a,b]=structuredClone(presets[preset]);put('rules',a);put('exit',b)}
  else if(/(?:change|set|make|use|adjust|increase|lower|raise|reduce) (?:the )?rsi(?: threshold)? (?:to )?\d/.test(q)&&c.rules.some(r=>r.t==='rsi')){
   const v=+q.match(/rsi(?: threshold)? (?:to )?(\d+(?:\.\d+)?)/)[1];put('rules',c.rules.map(r=>r.t==='rsi'?{...r,v}:r))
  }else if(/\b(?:ema|sma|rsi|macd|bollinger|roc)\b/.test(q)&&!/^remove/.test(q))missing.push('Specify the indicator direction and level, for example “RSI below 30” or “price above 200 day SMA”.')
 }
 if(parts.length>1&&!exits.length&&/\b(?:rsi|sma|macd|ema|bollinger|roc)\b/.test(parts[1]))missing.push('Please clarify the exit signal.');
 const years=q.match(/\b(?:last|past|previous)\s+(\d+|ten|five|three|two|one)\s+years?/);
 const dates=[...q.matchAll(/\b(20\d\d)(?:-(\d\d)-(\d\d))?\b/g)].map(m=>m[0]);
 if(years){
  let n=+years[1]||({ten:10,five:5,three:3,two:2,one:1})[years[1]];put('end',days.at(-1));put('start',String(+c.end.slice(0,4)-n)+c.end.slice(4))
 }else if(dates.length){
  const start=d=>d.length===4?d+'-01-01':d,end=d=>d.length===4?(d===days.at(-1).slice(0,4)?days.at(-1):d+'-12-31'):d;
  if(dates.length>1){put('start',start(dates[0]));put('end',end(dates[1]))}
  else if(/(?:until|through|till|end(?:ing)?(?: on)?) 20/.test(q))put('end',end(dates[0]));
  else {put('start',start(dates[0]));put('end',/since|from|onwards|today|present/.test(q)?days.at(-1):end(dates[0]))}
 }
 const amt=q.match(/(?:₹|rs\.?|inr|capital(?: of| to| is)?)\s*(\d+(?:\.\d+)?)\s*(lakh[s]?|lac[s]?|crore[s]?|million|k\b)?/)||q.match(/(\d+(?:\.\d+)?)\s*(lakh[s]?|lac[s]?|crore[s]?|million)\b/);
 if(amt)put('capital',+amt[1]*(amt[2]?.startsWith('l')?1e5:amt[2]?.startsWith('c')?1e7:amt[2]==='million'?1e6:amt[2]==='k'?1000:1));
 for(const [k,pat] of Object.entries({stop:'stop[ -]?loss|stop|sl',target:'profit target|target|take profit',limit:'max(?:imum)? (?:open )?positions|position limit',cap:'stock cap|weight cap',fee:'fee[s]?|cost[s]?|brokerage',slip:'slippage',uncertainty:'shrinkage|mean shrink'})){
  let x=q.match(new RegExp('\\b(?:'+pat+')\\s*(?:of|to|at|is|=|:)?\\s*(\\d+(?:\\.\\d+)?)\\s*(%|bps)?'))||q.match(new RegExp('(\\d+(?:\\.\\d+)?)\\s*(%|bps)?\\s*(?:'+pat+')\\b'));
  if(x)put(k,+x[1]*(x[2]==='%'&&['fee','slip'].includes(k)?100:1));
  if(new RegExp('(?:remove|disable|no) (?:the )?(?:'+pat+')\\b').test(q)&&['fee','slip','stop','target'].includes(k))put(k,0)
 }
 const policy=namePolicy(q);if(policy)put('policy',policy);
 if(/\b(?:original|legacy|old) (?:half |full |quarter )?kelly\b/.test(q))put('estimator','legacy');
 if(/\b(?:signal(?:[- ]based)?|strategy[- ]specific) (?:half |full |quarter )?kelly\b/.test(q))put('estimator','signal');
 if(/\bnew strategy\b/.test(q)&&!entries.length)missing.push('Tell me the new entry rule or ask me to design one.');
 if(/\b(?:rsi|ema|sma|macd|roc)\b/.test(parts[0])&&entries.length){
  for(const t of new Set(parts[0].match(/\b(?:rsi|ema|sma|macd|roc)\b/g)))if(!entries.some(r=>r.t===t||t==='sma'&&r.t==='pair'))missing.push('I need the full '+t.toUpperCase()+' rule.');
 }
 const h=q.match(/\b(?:hold(?:ing)?(?: (?:it|them|period|the trade|positions?))?|exit after|sell after|holding period|duration)\s*(?:for|to|of|is|=|:)?\s*(\d+)/)||q.match(/\b(\d+) (?:trading )?(?:days|sessions)\b(?!\s*(?:sma|ema|breakout|high|low|bollinger|rsi))/);
 if(h)put('hold',+h[1]);
 const num=q.match(/^(?:(?:change|make|set|try|use|switch)(?: it| that)?(?: to)?\s+)?(\d+)(?: instead)?[?.!]*$/);
 if(num&&['hold','fee','slip','limit','stop','target','cap','capital','uncertainty'].includes(lastField))put(lastField,+num[1]);
 if(/(?:use|switch to|join with) or\b/.test(q))put('join','any');
 if(/(?:use|switch to|join with) and\b/.test(q))put('join','all');
 return {c,fields,missing}
}


// A closed rule language. User text is never run as JavaScript.
function parseCondition(raw,suggestions={}){
 if(typeof raw!=='string'||raw.length>1400)throw Error('Shorten this condition to 1,400 characters.');
 let nodes=0;
 const source=normalize(raw.replace(/\bbreaks? (above|below)/ig,'crosses $1').replace(/\b(?:picks up|recovers|bounces|climbs|moves) (?:back )?above/ig,'crosses above').replace(/\b(?:falls|drops) back below/ig,'crosses below').replace(/\b(?:and )?(?:within|over) the next (\d+) (days?|sessions?),? /ig,'within $1 $2 ').replace(/\b(sma|ema|rsi|roc)\s*\((\d+)\)/gi,'$1 $2').replace(/(\d)\s*[x×]\s*/gi,'$1 times '))
  .replace(/\s*(?:,\s*)?(?:and then|followed by|then)\s+/g,' then ')
  .replace(/\b(?:within|in) (?:the )?next (\d+) (?:sessions?|days)\b/g,'within $1 days')
  .replace(/,\s*(?:and |plus )?/g,' and ').replace(/\b(?:plus|along with|as well as)\b/g,'and')
  .replace(/\b(?:either|both|also|the|its|their)\b/g,' ').replace(/\s+/g,' ').trim();
 function parse(s,depth=0){
  if(++nodes>48||depth>14)throw Error('Split the strategy into smaller groups.');
  s=s.trim().replace(/^(?:when|if|once|require|buy when|enter when)\s+/,'').trim();
  let level=0,outer=true;
  const splits=[];
  for(let i=0;i<s.length;i++){
   if(s[i]==='(')level++;
   if(s[i]===')'&&--level<0)throw Error('Check the parentheses.');
   if(level===0&&i<s.length-1)outer=false;
   if(level===0&&s[i]===' '){
    const op=s.slice(i).match(/^ (then|and|or) /);
    if(op)splits.push([i,op[1]])
   }
  }
  if(level)throw Error('Check the parentheses.');
  const child=x=>parse(x,depth+1);
  if(outer&&s.startsWith('('))return child(s.slice(1,-1));
  const then=splits.filter(x=>x[1]==='then').at(-1);
  if(then){
   const rest=s.slice(then[0]+6).trim();
   const m=rest.match(/^within (\d+) (?:days|sessions?)\s+(.+)$/)||rest.match(/^(.+?)\s+within (\d+) (?:days|sessions?)$/);
   if(!m)throw Error('How soon must the next condition occur? For example, say “within 10 sessions”.');
   const first=/^\d+$/.test(m[1]);
   return {op:'then',n:span(+(first?m[1]:m[2])),left:child(s.slice(0,then[0])),right:child(first?m[2]:m[1])}
  }
  for(const op of ['or','and']){
   const hit=splits.find(x=>x[1]===op);
   if(hit)return {op,left:child(s.slice(0,hit[0])),right:child(s.slice(hit[0]+op.length+2))}
  }
  const period=s.match(/^(.+?) for (\d+) (?:consecutive )?(?:days|sessions?)$/);
  if(period)return {op:'streak',n:span(+period[2]),left:child(period[1])};
  if(s.startsWith('not '))return {op:'not',left:child(s.slice(4))};
  return {op:'test',r:atom(s)}
 }
 function span(n){if(!Number.isInteger(n)||n<1||n>500)throw Error('Use 1 to 500 sessions for a time window.');return n}
 function atom(s){
  let v=s.replace(/\b(?:stock price|closing price|close price|stock|close)\b/g,'price')
   .replace(/\b(?:is|was|has|stays|remains|moves|goes|gets|turns|falls|rises|drops|closes|trades|go|rise|fall|back)\b/g,' ')
   .replace(/\b(?:very )?oversold\b/g,'below 30').replace(/\boverbought\b/g,'above 70')
   .replace(/\b(?:breaks? out above|breaks? above)\b/,'crosses above')
   .replace(/\b(?:a|an)\b/g,' ').replace(/\s+/g,' ').trim();
  const presets={'uptrend':'price above 200 sma','bullish trend':'price above 200 sma','downtrend':'price below 200 sma','bearish trend':'price below 200 sma','golden cross':'50 sma crosses above 200 sma','death cross':'50 sma crosses below 200 sma','high volume':'volume above 1.5 times 20 days average','bullish macd crossover':'macd crosses above signal','bearish macd crossover':'macd crosses below signal','buy dips':'rsi below 30'};
  if(Object.hasOwn(presets,v))v=presets[v];
  v=v.replace(/\b(sma|ema) ?(\d+)\b/g,'$2 $1').replace(/\b(\d+) days (sma|ema)\b/g,'$1 $2');
  const op=x=>({'above':'gt','below':'lt','crosses above':'up','crosses below':'down'})[x];
  let m;
  if(m=v.match(/^nifty (50|200) tri (above|below) (\d+) sma$/))return {t:'indexTrend',op:op(m[2]),n:span(+m[3]),v:+m[1]};
  if(m=v.match(/^(rsi|roc)\s*(\d+)? (crosses above|crosses below|above|below) (-?\d+(?:\.\d+)?)%?$/))return rule(m[1],op(m[3]),+(m[2]||types[m[1]][1]),+m[4]);
  if(m=v.match(/^(?:price )?(crosses above|crosses below|above|below) (\d+) (sma|ema)$/))return rule(m[3],op(m[1]),+m[2]);
  if(m=v.match(/^(\d+) (sma|ema) (crosses above|crosses below|above|below) (\d+) \2$/))return rule(m[2]==='ema'?'emaPair':'pair',op(m[3]),+m[1],+m[4]);
  if(m=v.match(/^macd(?: line)? (crosses above|crosses below|above|below)(?: (?:signal|signal line))?$/))return rule('macd',op(m[1]));
  if(m=v.match(/^(?:relative )?volume (above|below) (\d+(?:\.\d+)?)(?: times)?(?: (?:prior )?(?:(\d+) days )?(?:average|avg|normal)(?: volume)?)?$/))return rule('vol',op(m[1]),+(m[3]||20),+m[2]);
  if(m=v.match(/^(?:price )?(crosses above|crosses below|above|below) (?:prior |previous )?(\d+) days (?:closing )?(high|low)$/))return rule(m[3],op(m[1]),+m[2]);
  if(m=v.match(/^(?:price )?(\d+) days (breakout|breakdown)$/))return rule(m[2]==='breakout'?'high':'low',m[2]==='breakout'?'gt':'lt',+m[1]);
  if(m=v.match(/^(?:price )?(crosses above|crosses below|above|below) (upper|lower) (?:bollinger ?(?:band)?|band)$/))return rule(m[2],op(m[1]));
  if(m=v.match(/^(?:price )?(?:near|within) (\d+(?:\.\d+)?)% (?:of |below )?(?:prior )?(\d+) days (?:resistance|high)$/))return rule('distance','lt',+m[2],+m[1]);
  if(Object.hasOwn(suggestions,s))return suggestions[s];
  const err=Error('I could not translate “'+s+'”. Give an indicator, direction and threshold or period.');
  err.phrase=s;throw err
 }
 return parse(source)
}
function conditionText(node){
 const {op,left,right,n,r}=node;
 if(op==='test'){
  const cmp={gt:'above',lt:'below',up:'crosses above',down:'crosses below'}[r.op];
  if(r.t==='indexTrend')return 'Nifty '+r.v+' TRI '+cmp+' '+r.n+' SMA';
  if(['pair','emaPair'].includes(r.t)){const ma=r.t==='pair'?'SMA':'EMA';return r.n+' '+ma+' '+cmp+' '+r.v+' '+ma}
  if(r.t==='vol')return 'volume '+cmp+' '+r.v+'× prior '+r.n+'-session average';
  if(r.t==='high'||r.t==='low')return 'price '+cmp+' prior '+r.n+'-session closing '+r.t;
  if(['sma','ema'].includes(r.t))return 'price '+cmp+' '+r.n+' '+r.t.toUpperCase();
  if(r.t==='distance')return 'less than '+r.v+'% below or at the prior '+r.n+'-session high';
  return formatRule(r)
 }
 const a=conditionText(left);
 if(op==='streak')return '('+a+') for '+n+' consecutive sessions';
 if(op==='not')return 'NOT ('+a+')';
 return '('+a+(op==='then'?' THEN within '+n+' sessions ':' '+op.toUpperCase()+' ')+conditionText(right)+')'
}
function expressionRule(source,suggestions={}){
 const tree=parseCondition(source,suggestions);
 return {t:'expression',source,suggestions,display:conditionText(tree)}

}
// Null means insufficient history. A prior event must strictly precede this session.
function evaluateExpression(data,r){
 const indexed=fn=>data.map((_,i)=>fn(i));
 function series(node){
  const {op,n}=node;
  if(op==='test'){
   if(node.r.t==='indexTrend'){
    const {v,n,op}=node.r;
    throw Error('Index data is unavailable in CSV mode.');const levels=days.map(d=>studyContext.levels[d]?.[v===50?0:1]);
    const trend=sma(levels,n);
    return data.map(([j])=>{
     if(j<n-1)return null;
     if(!Number.isFinite(trend[j]))throw Error('Missing TRI history at '+days[j]);
     return op==='gt'?levels[j]>trend[j]:levels[j]<trend[j]
    })
   }
   const x=evaluate(data,node.r);
   return indexed(i=>x.first>=0&&i>=x.first&&Number.isFinite(x.a[i]-x.b[i])?x.flag[i]:null)
  }
  const a=series(node.left);
  if(op==='not')return a.map(x=>x===null?null:!x);
  if(op==='streak'){
   let count=0,ready=0;
   return a.map(x=>{count=x?count+1:0;ready=x===null?0:ready+1;return ready<n?null:count>=n})
  }
  const b=series(node.right);
  if(op==='then'){
   let last=-Infinity,ready=0;
   return indexed(i=>{
    const result=ready<n||b[i]===null?null:b[i]&&i-last<=n;
    if(a[i])last=i;
    ready=a[i]===null?0:ready+1;
    return result
   })
  }
  return indexed(i=>op==='and'?(a[i]===false||b[i]===false?false:a[i]===null||b[i]===null?null:true):(a[i]||b[i]?true:a[i]===null||b[i]===null?null:false))
 }
 const flags=series(parseCondition(r.source,r.suggestions));
 return {r,flag:flags.map(Boolean),a:flags.map(x=>x===null?NaN:+x),b:flags.map(()=>0),first:flags.findIndex(x=>x!==null)}
}

const menu={
 rsiBelow30:rule(),rsiAbove70:rule('rsi','gt',14,70),aboveSMA200:rule('sma','gt',200),belowSMA200:rule('sma','lt',200),
 aboveSMA20:rule('sma','gt'),belowSMA20:rule('sma','lt'),aboveEMA20:rule('ema','gt'),belowEMA20:rule('ema','lt'),
 abovePriorHigh20:rule('high','gt'),belowPriorLow10:rule('low','lt',10),fastCrossUp:rule('pair','up'),fastCrossDown:rule('pair','down'),
 belowLowerBand:rule('lower','lt'),aboveUpperBand:rule('upper','gt'),macdCrossUp:rule('macd','up'),macdCrossDown:rule('macd','down'),
 highVolume:rule('vol','gt'),positiveMomentum:rule('roc','gt')
};
async function design(next){
 if(!connected)return 'This website supports rule-based drafts. You can also specify exact rules here.';
 const res=await fetch('/chat',{method:'POST',headers:{'Content-Type':'application/json','X-Session':'__SESSION__'},body:JSON.stringify({draft:true,choices:Object.keys(menu),history:historyLog.slice(-5)})});
 const {text}=await res.json();if(!res.ok||!Array.isArray(text))throw Error('I could not build that draft. Please give me an entry rule.');
 let [entry,filter,exit]=text;
 if(!Object.hasOwn(menu,entry)||!(filter==='none'||Object.hasOwn(menu,filter))||!(exit==='time'||Object.hasOwn(menu,exit)))throw Error('Unsupported draft.');
 const q=historyLog.at(-1).content.toLowerCase();
 // A named setup must include every promised condition, even if the model omitted one.
 if(/\b(?:dips?|pullbacks?|oversold|buy weakness)\b/.test(q)){
  entry='rsiBelow30';filter=/uptrend|rising trend|trend is up|bullish trend/.test(q)?'aboveSMA200':'none';
  exit=/rebound|recover|mean reversion/.test(q)?'aboveSMA20':'time'
 }
 let rules=[menu[entry]];if(filter!=='none'&&entry!==filter&&menu[filter].t!==menu[entry].t)rules.push(menu[filter]);
 next.rules=rules;next.join='all';next.exit=exit!=='time'&&exit!==entry&&exit!==filter?[menu[exit]]:[];
 rangeCheck(next);pendingSetup={c:next,dates:true,duration:true};blocked=true;lastField=null;
 return 'Proposed strategy · review before running\n'+strategy(next)+'\n\n'+rules.map(x=>types[x.t][2]).join(' ')+' These are proposed rules from the supported menu. Other controls retain the displayed settings. Say “run it” to calculate or describe an edit.'
}
let topic='';
function coaching(q,r){
 const simple=/simpler|beginner|plain (?:english|words)|rephrase|more simply|easy words|like i.m|say that again/.test(q);
 const question=/why|explain|meaning|help me understand|how (?:does|do|can|could)|what (?:is|does|are)|tell me|does .*kelly|could i lose|can i lose/.test(q);
 let key=simple&&topic?topic:question?(/(?:cash|uninvested|idle)/.test(q)?'cash':/kelly|limit.*loss|lose half|maximum loss|loss cap/.test(q)?'kelly':/drawdown/.test(q)?'drawdown':/no trades|zero trades|no positions/.test(q)?'zero':''):'';
 topic=key;
 if(!key)return null;
 let facts=r?' In the last '+policies[r.policy]+' test, '+r.count+' positions closed and '+r.zero+' sizing targets were zero.':'';
 if(key==='cash')return (simple?'Keeping cash means you put less money into stocks. You miss some gains if they rise and take less of the fall if they drop. Cash does not guarantee a loss limit.':'The strategy keeps cash between signals. Kelly can also assign a zero weight when the historical returns do not justify adding exposure. Fractional sizing, position caps and whole shares leave additional cash. None of these sets a guaranteed loss limit.')+facts;
 if(key==='kelly')return (simple?'Kelly estimates how much to put into each trade. Half Kelly takes half the suggested new position. It does not cap how much you could lose.':'Signal Kelly learns from closed trades under the same rules, after costs. It waits for 20 completed trades across five exit dates and uses 252 daily returns to measure how stocks move together. The original model uses daily stock returns for its estimates. Half and quarter Kelly scale new target weights, not maximum losses. No allocation guarantees a return or a loss limit.')+facts;
 if(key==='zero')return r?'There were '+r.signals+' entry signals, '+r.zero+' zero targets, '+r.skips+' capacity or whole-share skips and '+r.insufficient+' stock sessions without enough history. Check the Kelly tab for the actual weights.':'Run the strategy first so I can check the signal counts.';
 return 'Drawdown measures how far the portfolio fell from its previous highest value.'+(r?.trough?' The largest decline was '+pct(r.draw)+' from '+r.trough.peak+' to '+r.trough.low+'.':'')
}

// Translate the conditions separately from dates, costs, tickers and position limits.
const complexExample='Test '+stocks.join(' and ')+' from '+$('start').value+' to '+$('end').value+'. Buy when RSI falls below 35 then within 10 sessions RSI crosses above 40 and (price is above the 200-day SMA or volume is above 1.5 times its 20-day average). Exit when RSI is above 70 or price crosses below the 20-day EMA. Hold up to 15 sessions, 5% trailing stop, 11 bps fees and 5 bps slippage. Compare with and without Kelly.';
function comparisonAnswer(res){
 const xs=res.results,plain=xs.equal;
 return ['Historical backtest on imported closes',strategy(res.c),'Same rules and dates for all sizing methods.',
  'Without Kelly · '+summary(plain),...[xs.quarter,xs.half,xs.full].map(r=>'With Kelly · '+summary(r)+' · '+money(r.final-plain.final)+' vs equal'),
  !plain.count?'No equal-weight trades filled. Check dates, indicators and available history.':!xs.full.count?'Kelly stayed in cash. A zero return here means no trades.':'',
  'Dividends excluded. Fees and slippage apply on each side.'].filter(Boolean).join('\n')
}
const conceptMenu={...menu,recover:rule('rsi','up',14,30),fade:rule('rsi','down',14,70),marketUp:{t:'indexTrend',v:200,n:200,op:'gt'},marketDown:{t:'indexTrend',v:200,n:200,op:'lt'}};
async function conversationalPlan(text,q,base){
 const suggestions={};
 for(let attempt=0;attempt<=4;attempt++){
  const result=complexRequest(text,q,base,suggestions);
  if(!result?.phrase)return result;
  const {phrase,message}=result;
  if(!connected||attempt===4||phrase.length>200||/\d|\b(?:hour|minutes?|weekly|quarterly|monthly|short|opening|open|fundamentals|dividends|earnings|futures|options|sentiment|news|profit|loss)\b/.test(phrase))return message;
  const choices=Object.fromEntries(Object.entries(conceptMenu).map(([k,r])=>[k,conditionText({op:'test',r})]));
  try{
   const resp=await fetch('/chat',{method:'POST',headers:{'Content-Type':'application/json','X-Session':'__SESSION__'},body:JSON.stringify({translate:true,phrase,choices})});
   const k=(await resp.json()).text;
   if(!resp.ok||!Object.hasOwn(conceptMenu,k))return message;
   suggestions[phrase]=conceptMenu[k]
  }catch{return message}
 }
}
function complexRequest(text,q,base,suggestions={}){
 const prior=pendingSetup;
 const advanced=/\b(?:then|followed by|consecutive|trailing stop|trailing loss|times|relative volume|breakdown)\b|\d\s*[×x]|\bema\b.*\bema\b|\b(?:and|or)\s*\(|\band\b.*\bor\b|\bor\b.*\band\b|\bwith and without kelly\b|\b(?:nifty 50|nifty 200) tri (?:above|below)/.test(q);
 const intent=/\b(?:when|if|buy|enter|entry|sell|exit|build|create|test|backtest|draft|strategy|run|trade|require)\b/.test(q);
 const signal=/\b(?:rsi|sma|ema|macd|volume|roc|oversold|overbought|breakout|breakdown|price|bollinger|golden cross|death cross|uptrend|downtrend)\b/.test(q);
 if(!prior?.advanced){
  if(prior?.sequence||/resistance/.test(q)&&/oversold|rsi/.test(q)&&!/within \d+ (?:days|sessions) (?:price|rsi)/.test(q))return null;
  if(!((advanced&&(signal||prior||/trailing stop|buy when|enter when|buy if/.test(q))&&(/trailing stop/.test(q)||intent||prior))||/^(?:complex strategy|advanced strategy)/.test(q)))return null;
  if(!signal&&prior&&!/\d+\s*%.*trailing stop|trailing stop.*\d+/.test(q))return null;
  if(!prior&&/^(?:what|how|explain|why)\b/.test(q))return null
 }
 if(prior?.unfinished&&/^(?:yes|ok|run|confirm|edit in builder)/.test(q))return 'Specify the sequence window first.';
 if(/^(?:yes|ok|okay|confirm|go ahead|run(?: it| draft| the draft)?|test it|backtest it|edit in builder|cancel|no|discard|never mind|show draft|review draft|repeat draft)[.!]?$/.test(q))return null;

 if(prior?.advanced&&/^(?:explain|why|how does|what is)\b/.test(q))return null;
 const d=prior?structuredClone(prior):{c:{...structuredClone(base),stocks:[],rules:[],exit:[],stop:0,target:0,trailing:0,join:'all'},dates:false,duration:false};
 d.advanced=true;
 const c=d.c;
 let s=text.trim().replace(/’/g,"'").replace(/(\d),(?=\d)/g,'$1').replace(/([a-z])\s*,?\s+and then\b/ig,'$1 then').replace(/\s+/g,' ');
 const correction=s.match(/^(?:please )?(?:change|replace|switch|update|make) (?:the )?(?:(entry|exit) )?(?:rsi |threshold |window |period )?(?:from )?(\d+(?:\.\d+)?) (?:to|with) (\d+(?:\.\d+)?)[.!]?$/i);
 if(prior?.advanced&&correction){
  const [,which,from,to]=correction;
  const group=which?.toLowerCase()==='entry'?c.rules:which?c.exit:[...c.rules,...c.exit];
  const matches=group.filter(x=>x.t==='expression').flatMap(x=>[...x.source.matchAll(/\d+(?:\.\d+)?/g)].filter(m=>m[0]===from).map(m=>[x,m.index]));
  if(matches.length!==1)return 'That value needs a unique match. Specify entry or exit, or restate the full condition. The draft is unchanged.';
  const [x,i]=matches[0];
  Object.assign(x,expressionRule(x.source.slice(0,i)+to+x.source.slice(i+from.length),x.suggestions));
  pendingSetup=d;return draftSummary(d)
 }
 if(d.unfinished&&/^within \d+ (?:trading )?(?:sessions?|days?)[.!]?$/i.test(s)){
  s=d.unfinished.replace(/\bthen\b/i,'then '+s.replace(/[.!]$/,''));
 }
 delete d.unfinished;
 function refuse(message){
  blocked=true;
  return message+' No test ran.'+(prior?' Review the existing draft or replace the condition.':'')
 }
 if(/\b(?:short|shorting|options?|futures?|intraday|weekly|hourly|minute|leverage|vwap|atr|adx|supertrend|stochastic|candlestick|open price|next open|fundamental|p\/e|market cap|sensex|all stocks|limit order|market order|pyramiding|partial exit|dividend yield)\b|[<>]=/i.test(s))return refuse('I support long-only daily close signals and next-close trades. This request includes unavailable data or order types.');
 if(/\bnifty\b/i.test(s.replace(/nifty (50|200) tri\s+(?:is\s+)?(?:above|below)/ig,'')))return refuse('I cannot substitute a current index list for historical membership. Specify individual NSE tickers.');
 if(/(?:without|skip|disable|no) (?:a )?(?:stop loss|target|trailing stop)/i.test(s))s=s.replace(/without /ig,'no ');
 const unknown=(s.match(/\b[A-Z][A-Z0-9&-]+\b/g)||[]).filter(k=>!Object.hasOwn(prices,k)&&!('RSI SMA EMA MACD ROC AND OR NOT NSE INR ON BUY SELL TEST BACKTEST HOLD USE BPS SL FROM TO WITH FOR DAYS HDFC BANK ICICI TATA INDIA INFOSYS IF EXIT WHEN ABOVE BELOW THEN TRI NIFTY'.split(' ').includes(k)));
 if(unknown.length)return refuse('Please check '+unknown.join(', ')+'.');
 const names=symbolsIn(s);
 if(names.length)c.stocks=names;
 if(/use selected stocks/i.test(s))c.stocks=base.stocks.slice();
 if(/use builder dates/i.test(s))d.dates=true;
 const meta=parseEdit(s,c,null);
 for(const k of ['capital','policy','estimator','limit','cap','uncertainty'])if(meta.fields.includes(k))c[k]=meta.c[k];
 if(meta.fields.includes('start')&&meta.fields.includes('end')){c.start=meta.c.start;c.end=meta.c.end;d.dates=true}
 let touched=names.length>0||/use (?:selected stocks|builder dates)/i.test(s)||meta.fields.some(k=>['capital','start','end','policy','estimator','limit','cap','uncertainty'].includes(k));
 if(/^\d+(?: (?:sessions?|days?))?$/i.test(s)&&draftQuestions(d)[0]?.[0]==='hold')s='hold '+s;
 const clean=x=>x.trim().replace(/^[.,;:\s]+|[.,;:\s]+$/g,'').replace(/(?:^|\s)(and|or|with|use|for|using|set|add|a|an|at|compare|plus|to)(?=[.,;:\s]*$)/i,'').replace(/[.,;:\s]+$/g,'');
 const strip=(re,fn)=>{s=s.replace(re,(...m)=>{fn(...m);touched=true;return ' '})};
 strip(/\b(?:hold(?:ing)?(?: period)?|exit after|sell after|maximum hold|duration)\s*(?:up to|for|of|to|=|:)?\s*(\d+)\s*(?:trading )?(?:days?|sessions?)?\b/ig,(_,n)=>{c.hold=+n;d.duration=true});
 for(const [k,pat] of [['trailing','trailing (?:stop(?: loss)?|loss)'],['stop','stop[ -]?loss|stop|sl'],['target','profit target|take profit|target'],['fee','fees?|costs?'],['slip','slippage']]){
  const rx=new RegExp('\\b(?:remove|disable|no) (?:the )?(?:'+pat+')\\b|(?:\\b(?:'+pat+')\\s*(?:of|to|at|is|=|:)?\\s*(\\d+(?:\\.\\d+)?)\\s*(%|bps)?|\\b(\\d+(?:\\.\\d+)?)\\s*(%|bps)\\s*(?:'+pat+')\\b)','ig');
  strip(rx,(_,a,b,f,g)=>{c[k]=+(a||f||0)*((b||g)==='%'&&['fee','slip'].includes(k)?100:1)})
 }
 if(/\btrailing\b/i.test(s))return refuse('Specify the trailing stop as a percentage of the highest closing price since entry.');
 s=s.replace(/(?:compare\s+)?(?:with and without|without and with|with|use|using)?\s*(?:full |half |quarter )?kelly\b/ig,' ')
  .replace(/\b(?:from |since |between |in )?20\d\d(?:-\d\d-\d\d)?(?:\s*(?:to|through|until|and|-)\s*20\d\d(?:-\d\d-\d\d)?)?\b/ig,' ')
  .replace(/\b(?:for )?(?:the )?(?:past|last|previous)\s+(?:\d+|ten|five|three|two|one)\s+years?\b/ig,' ')
  .replace(/(?:₹|rs\.?|inr|capital(?: of| to| is)?)\s*\d+(?:\.\d+)?\s*(?:lakhs?|lacs?|crores?|million|k\b)?/ig,' ')
  .replace(/\b(?:and|or|with|use|using|a|an|set|add|the|for|compare|plus)\b(?=[ ,.;]*$)/ig,' ');
 // Remove connectors left after stripping sizing and cost clauses.
 s=s.replace(/(?:\b(?:and|or|with|use|using|a|an|set|add|the|for|compare|plus)\b|[ ,.;])+$/i,'').trim();
 const parts=s.split(/\b(?:sell|exit)(?:\s+(?:when|if|once|on))?\s+/i);
 if(parts.length>2)return refuse('Combine exit conditions using AND or OR after one “exit when”.');
 const entryMark=/\b(?:buy|enter|entry|go long|open a trade|purchase|invest)\s*(?:when|if|once|on|:|only when)?\s+/i;
 const prefix=parts[0].match(entryMark);
 let entry=clean(prefix?parts[0].slice(prefix.index+prefix[0].length):parts[0]);
 let exit=clean(parts[1]||'');
 const append=/^(?:also require|add|and|or|also|plus)\b/i.test(entry);
 const start=entry.search(/\b(?:price|close|stock price|rsi|sma|ema|macd|volume|relative volume|roc|golden cross|death cross|bullish|bearish|uptrend|downtrend|high volume|\d+[ -]day|nifty (?:50|200) tri)\b/i);
 if(!prefix&&start>0&&!/^[ (]*$/.test(entry.slice(0,start))&&!/^(?:not |\d+ (?:sma|ema)|either |both )/i.test(entry)){
  if(/^(?:and|or|add|also|require|change|replace|test|backtest|run|draft|create|build|i want|try|when|if|use|strategy|on|for)\b/i.test(entry))entry=entry.slice(start)
 }
 if(!prefix&&!signal&&start===-1){
  if(!touched&&entry)return refuse('What condition should I use?');
  entry=''
 }

 if(prefix&&/\b(?:rsi|sma|ema|macd|above|below|volume|after|then|before)\b/i.test(parts[0].slice(0,prefix.index)))return refuse('Please put all entry conditions after “buy when”, including earlier events.');
 if(prefix&&!entry||parts.length===2&&!exit)return refuse('Please finish the buy or exit condition.');
 if(!entry&&!exit&&!touched)return refuse('Which rule should I change? Say “buy when …”, “exit when …” or give a holding period.');
 try{
  if(entry){
   if(append&&c.rules.length){
    const prev=c.rules.map(x=>x.t==='expression'?x.source:formatRule(x)).join(c.join==='all'?' and ':' or ');
    entry='('+prev+') '+(/^or\b/i.test(parts[0])?'or':'and')+' ('+entry+')'
   }
   c.rules=[expressionRule(entry,{...(append?c.rules[0]?.suggestions:{}),...suggestions})];c.join='all'
  }
  if(exit)c.exit=[expressionRule(exit,suggestions)]
 }catch(e){
  if(/How soon/.test(e.message)){pendingSetup={...d,unfinished:text};blocked=true;return e.message}
  if(e.phrase)return {phrase:e.phrase,message:refuse(e.message)};
  return refuse(e.message)
 }
 pendingSetup=d;blocked=true;
 return draftSummary(d)
}

// Keep proposed inputs separate from the active account until the user accepts them.
let pendingSetup=null;
function draftQuestions(d){
 const a=[];
 if(d.unfinished)return [['window','How many sessions can pass between steps?',['Within 5 sessions','Within 10 sessions','Within 20 sessions']]];
 if(!d.c.stocks.length)a.push(['stocks','Which NSE symbols should I use?',['Use selected stocks']]);
 if(!d.c.rules.length)a.push(['rules','What should trigger a buy?',['RSI below 30','20 day breakout','Golden cross']]);
 if(!d.dates)a.push(['dates','What dates should I test?',['Past 5 years','Past 12 years','Use builder dates']]);
 if(!d.duration)a.push(['hold','How many sessions should I hold at most?',['Hold 5 sessions','Hold 10 sessions','Hold 20 sessions']]);
 return a
}
function draftEntry(d){
 if(!d.sequence)return d.c.rules.map(formatRule).join(d.c.join==='all'?' AND ':' OR ');
 const {look,limit,windowN,trend,direction,breakout,gap}=d.sequence;
 const high='the prior '+windowN+'-session closing high';
 return 'RSI(14) was below '+limit+' at least once in the previous '+look+' sessions. On the signal day, price must close '+(direction==='gt'?'above':'below')+' its '+trend+'-session SMA and '+(breakout?'cross above '+high:'finish at '+high+' or less than '+gap+'% below it')+'.'
}
function draftSummary(d){
 const c=d.c,question=draftQuestions(d)[0];
 const assumptions=Object.entries(Object.assign({},...c.rules.concat(c.exit).map(x=>x.suggestions||{}))).map(([term,r])=>'Proposed interpretation of “'+term+'” → '+conditionText({op:'test',r}));
 return [...assumptions,'Proposed long trade on '+(c.stocks.join(', ')||'stocks to choose')+' · '+(d.dates?c.start+' to '+c.end:'dates to choose'),
 d.sequence?draftEntry(d)+' Buy at the next close.':'Buy at the next close after '+(c.rules.length?draftEntry(d):'an entry rule you choose')+'.',
 'Exit on '+[...c.exit.map(formatRule),c.stop?c.stop+'% stop':'',c.trailing?c.trailing+'% trailing stop':'',c.target?c.target+'% target':'',d.duration?c.hold+' sessions':'a holding limit to choose','test end'].filter(Boolean).join(' or ')+'.',
 money(c.capital)+' · '+policies[c.policy]+' · '+c.fee+' bps fees and '+c.slip+' bps slippage per side.',
 question?question[1]:'Review the draft, describe a change or say “run it”.'+(d.sequence?' “Run near” uses a gap under '+d.sequence.gap+'%. “Run breakout” requires a cross above resistance.':'')].filter(Boolean).join('\n')
}
function draftControls(){
 const el=$('draftActions'),d=pendingSetup;
 el.replaceChildren();el.hidden=!d;
 $('ideas').hidden=!!d;
 if(!d)return;
 const question=draftQuestions(d)[0];
 const choices=question?question[2]:[...(d.sequence?['Run near','Run breakout']:['Run draft']),'Edit in builder'];
 for(const label of [...choices,'Cancel']){
  const b=document.createElement('button');b.type='button';b.className=label.startsWith('Run')?'primary':'outline';b.textContent=label;
  b.onclick=()=>{if(!busy){$('prompt').value=label;$('chat').requestSubmit()}};
  el.append(b)
 }
}
function sequenceRules(d,q){
 const old=d.sequence||{};
 const read=(re,base)=>+(q.match(re)?.[1]??base);
 const look=read(/(?:within|prior|last|previous|past|lookback(?: to| of)?) (?:the )?(\d+) (?:sessions|days)(?! (?:closing )?(?:high|resistance))/,old.look??20);
 const limit=read(/(?:rsi(?: 14)? (?:below|lt|to)|oversold (?:below|at)) (\d+(?:\.\d+)?)/,old.limit??30);
 const windowN=read(/(\d+) (?:days|sessions?) (?:closing )?(?:high|resistance)/,old.windowN??20);
 const trend=read(/(\d+) sma/,read(/sma (\d+)/,old.trend??200));
 const gap=read(/(?:within|near|distance|gap) (?:to )?(\d+(?:\.\d+)?)\s*%/,old.gap??2);
 const breakout=/wait for|confirmed breakout|breaks? above|only (?:on|after)|^breakout|^run breakout/.test(q)?true:/near|within .*%/.test(q)?false:old.breakout??/breakout/.test(q);
 const direction=/bullish|uptrend|above (?:\d+ sma|sma)/.test(q)?'gt':/bearish|downtrend|below (?:\d+ sma|sma)/.test(q)?'lt':old.direction??'lt';
 d.sequence={look,limit,trend,gap,breakout,windowN,direction};
 d.c.rules=[rule('sma',direction,trend),rule('recentRsi','lt',look,limit),breakout?rule('high','up',windowN):rule('distance','lt',windowN,gap)];
 d.c.join='all'
}
function draftRequest(text,q,base){
 const sequence=/resistance/.test(q)&&/oversold|rsi/.test(q);
 const idea=/\b(?:build|draft|create|design|make|plan|develop|help me (?:test|build)|guide me|i want to (?:test|backtest|try))\b/.test(q);
 const custom=/\b(?:rsi|oversold|overbought|sma|ema|macd|breakout|bollinger|golden cross|death cross|dip|dips|pullback|buy when|strategy)\b/.test(q);
 const launch=/\b(?:backtest|test|simulate|run)\b/.test(q);
 const direct=launch&&custom&&(!symbolsIn(text).length||!/\b(?:20\d\d|years?)\b/.test(q)||!/\b(?:hold|holding|exit|sell|duration)\b/.test(q));
 if(!pendingSetup&&!sequence){
  if(/nifty|regime|breadth|factor|strategy.specific|portfolio|walk.forward|selector|compare|ranking|investing|confidence|sizing methods|^(run|test|backtest) (the |my |this )?strategy[.!?]*$/.test(q))return null;
  if(/design.*(?:dips?|pullbacks?)/.test(q)&&connected&&!/rsi|sma|ema|macd|exit|buy when/.test(q))return null;
  if(!(idea&&custom||direct||/^build a strategy/.test(q)))return null
 }
 if(/^(cancel|no|discard|never mind)[.!]?$/.test(q)){pendingSetup=null;blocked=false;return 'Draft discarded. The builder is unchanged.'}
 const fresh=!pendingSetup||/^new strategy\b|^start over\b/.test(q);
 const d=fresh?{c:{...structuredClone(base),stocks:[],rules:[],exit:[],join:'all',stop:0,trailing:0,target:0},dates:false,duration:false}:structuredClone(pendingSetup);
 const c=d.c;
 const reject=message=>{blocked=true;return message+' No test ran.'+(pendingSetup?' Your previous draft is unchanged.':'')};
 if(/nifty|sensex|all stocks/.test(q))return reject('Index membership is incomplete. Choose individual NSE symbols.');
 if(/\bshort(?:ing)?\b|intraday|weekly|options?|futures?|trailing|vwap|supertrend|stochastic|leverage|\batr\b|\badx\b|[<>]=/.test(q))return reject('This draft supports long positions on daily EQ closes. Please remove the unsupported instruction.');
 if(!fresh&&draftQuestions(d)[0]?.[0]==='hold'&&/^\d+(?: (?:days|sessions))?$/.test(q)){
  text='Hold '+parseInt(q,10)+' sessions';q=normalize(text)
 }
 if(!fresh&&/^(?:show|review|repeat)(?: my| the)? (?:draft|rules|strategy)[?.!]*$/.test(q))return draftSummary(d);
 if(!fresh&&/^(?:why|what is|explain|how does)\b/.test(q)){
  const t=Object.keys(types).find(k=>q.includes(k.toLowerCase()));
  return (t?types[t][2]:'Entry rules use closing prices. Orders execute at the next close.')+'\n'+draftSummary(d)
 }
 const confirm=!fresh&&/^(?:yes|ok|okay|confirm|go ahead|run(?: it| near| breakout| draft| the draft)?|test it|backtest it|edit in builder)[.!]?$/.test(q);
 if(confirm){
  if(draftQuestions(d).length)return draftSummary(d);
  if(!d.sequence&&/^run (?:near|breakout)/.test(q))return reject('This draft has no resistance rule. Please review its entry before running.');
  if(d.sequence)sequenceRules(d,q);
  rangeCheck(c);
  if(q==='edit in builder'){
   pendingSetup=null;blocked=false;setConfig(c);tab='Overview';render();document.querySelector('.settings').scrollIntoView({block:'start'});
   return 'Draft loaded in Strategy settings. Edit the inputs there and click Run backtest.\n'+strategy(c)
  }
  // Preserve the previous account and the draft if the history check fails.
  const res=backtest(c);
  pendingSetup=null;blocked=false;setConfig(c);commitRun(res,c);
  return comparisonAnswer(res)
 }
 const unknown=(text.match(/\b[A-Z][A-Z0-9&-]+\b/g)||[]).filter(k=>!Object.hasOwn(prices,k)&&!['RSI','SMA','EMA','MACD','ROC','AND','OR','NSE','INR','ON','BUY','SELL','TEST','BACKTEST','HOLD','USE','BPS','SL','FROM','TO','WITH','FOR','DAYS','HDFC','BANK','ICICI','TATA','INDIA','INFOSYS'].includes(k));
 if(unknown.length)return reject('Check the ticker or instruction “'+unknown.join(', ')+'”.');
 const part=q.split(/\b(?:exit|sell)\b/)[0];
 const seq=sequence||!!d.sequence||(/resistance/.test(q)&&c.rules.some(r=>r.t==='rsi'&&r.op==='lt'));
 if(seq&&!d.sequence){
  const earlier=c.rules.find(r=>r.t==='rsi'),trend=c.rules.find(r=>r.t==='sma');
  if(c.rules.some(r=>!['sma','rsi'].includes(r.t))||earlier&&(earlier.n!==14||earlier.op!=='lt'))return reject('Start a new RSI resistance draft to avoid losing the other filters.');
  d.sequence={limit:earlier?.v,trend:trend?.n,direction:trend?.op}
 }
 if(seq&&(/\brsi (?!14\b)\d+/.test(part)||/same day|simultaneous|macd|ema|volume|bollinger|rsi(?: 14)? above/.test(part)))return reject('This sequence requires a prior RSI(14) low, an SMA trend filter and a later resistance signal.');
 let phrase=text.replace(/\b(?:RSI\s+(?:is\s+)?)?oversold\b/ig,'RSI below 30').replace(/\b(?:RSI\s+(?:is\s+)?)?overbought\b/ig,'RSI above 70');
 if(!seq){
  phrase=phrase.replace(/\b(?:buying |buy )?(?:dips?|pullbacks?)\b/ig,'RSI below 30').replace(/\b(?:an? )?(?:uptrend|bullish trend)\b/ig,'price above 200 day SMA').replace(/\b(?:a )?(?:downtrend|bearish trend)\b/ig,'price below 200 day SMA');
  if(/then|followed by|after .*rsi|resistance|support level/.test(part))return reject('Please specify simultaneous entry conditions or use the RSI then resistance setup.');
 }
 if(!fresh&&!seq&&/^(?:and|also|plus) (?:price|rsi|sma|ema|macd|volume|roc|above|below)\b/.test(q))phrase='Also require '+phrase;
 const e=parseEdit(phrase,c,null);
 if(e.missing.length&&(!seq||e.missing.some(m=>!/^Specify the indicator|^I need the full/.test(m))))return reject(e.missing.join(' '));
 if(!fresh&&!e.fields.length&&!/resistance|use (?:builder dates|selected stocks)|near|breakout|within|lookback|gap |use defaults/.test(q))return reject('Please specify a ticker, date range, buy condition, exit or holding period.');
 if(e.fields.includes('stocks'))c.stocks=e.c.stocks;
 if(e.fields.includes('join'))c.join=e.c.join;
 if(/use selected stocks/.test(q))c.stocks=base.stocks.slice();
 if(/use builder dates/.test(q)){c.start=base.start;c.end=base.end;d.dates=true}
 for(const k of ['start','end','capital','fee','slip','policy','estimator','stop','target','limit','cap','uncertainty','exit'])if(e.fields.includes(k))c[k]=e.c[k];
 if(e.fields.includes('start')&&e.fields.includes('end'))d.dates=true;
 if(e.fields.includes('hold')&&(/hold|exit after|sell after|duration/.test(q)||/^\d+ (days|sessions)\b/.test(q))){c.hold=e.c.hold;d.duration=true}
 if(seq){
  sequenceRules(d,part);
  if(fresh){if(!c.stocks.length)c.stocks=base.stocks.slice();d.duration=true}
 }else if(e.fields.includes('rules')){
  c.rules=e.c.rules.filter((r,i,a)=>i===a.findIndex(t=>JSON.stringify(t)===JSON.stringify(r)));c.join=e.c.join
 }
 if(/use defaults/.test(q)){if(!c.stocks.length)c.stocks=base.stocks.slice();d.duration=true;d.dates=true}
 pendingSetup=d;blocked=true;return draftSummary(d)
}

let historyLog=[],lastField=null,connected=false,busy=false,blocked=false;
const botStatus=()=>{$('status').textContent='Inder · Browser strategy commands · CSV data'};
function showChat(){
 $('chatbody').hidden=false;
 $('assistant').scrollIntoView({block:'nearest'});$('messages').scrollTop=$('messages').scrollHeight
}
function bubble(role,content){
 let el=document.createElement('div');el.className='bubble '+role;el.textContent=content;$('messages').append(el);historyLog.push({role,content});showChat()
}
function summary(r){
 return policies[r.policy]+' · '+r.count+' trades · '+money(r.final)+' ending equity · '+pct(r.ret)+' return · '+pct(r.draw)+' worst drawdown'
}
function strategy(c){
 return description(c)+'\nKelly inputs · '+(c.estimator==='legacy'?'original stock returns':'completed strategy trades')+'\n'+money(c.capital)+' capital · up to '+c.limit+' positions · '+c.cap+'% cap · '+c.uncertainty+'% mean shrinkage · '+c.fee+' bps fees and '+c.slip+' bps slippage per side.\nExit on '+[...c.exit.map(formatRule),c.stop?c.stop+'% stop':'',c.trailing?c.trailing+'% trailing stop':'',c.target?c.target+'% target':'',c.hold+' sessions or test end'].filter(Boolean).join(' or ')+'.'
}
function facts(){
 let s='Builder inputs (not results)\n'+strategy(settings());
 if(current){
  const r=current.results[active];
  s+='\nLast completed test '+(dirty?'(settings changed since)':'')+'\n'+strategy(current.c)+'\n'+Object.values(current.results).map(summary).join('\n')+'\nSelected '+policies[active]+' · Sharpe '+fmt(r.sharpe)+' · win rate '+pct(r.win)+' · costs '+money(r.costs)+' · zero weights '+r.zero;
  if(r.trough)s+='\nPeak '+r.trough.peak+' trough '+r.trough.low;
  if(runs[1])s+='\nPrevious test '+summary(runs[1].results[runs[1].c.policy])
 }else s+='\nNo completed test.';
 return s
}
async function tutor(){
 if(!connected)return 'I can build and run a test from these controls. Use the example prompts below for browser strategy commands. Try “Backtest TCS and INFY since 2020, RSI below 30, hold 10 days with half Kelly”.';
 const res=await fetch('/chat',{method:'POST',headers:{'Content-Type':'application/json','X-Session':'__SESSION__'},body:JSON.stringify({lab:true,history:historyLog.slice(-10),context:facts()})});
 const x=await res.json();if(!res.ok)throw Error(x.error||'Local AI did not respond.');
 return x.text
}
function runAnswer(){
 if(blocked)return 'Your last request needs clarification. Please name the stocks and supported rules to test, or review the builder and click Run backtest.';
 return historicalAnswer(run())
}
function historicalAnswer(r){
 if(current.c.rules.some(x=>x.t==='expression')||current.c.exit.some(x=>x.t==='expression'))return comparisonAnswer(current);
 return 'Historical backtest on imported closes\n'+strategy(current.c)+'\n\n'+summary(r)+'. '+(r.count?'Average hold '+fmt(r.avgHold,1)+' sessions. Win rate '+pct(r.win)+'.':'No positions were filled. Signal Kelly needs 20 closed reference trades across five exit dates and positive estimated edge. Check the Kelly tab.')+'\nThese are modelled trades. Dividends are excluded.'
}
async function answer(text){
 const q=normalize(text),c=settings(),r=current?.results[active],names=symbolsIn(text);
 if(/frozen selector|selector validation|historical membership test/.test(q)){
  const a=JSON.parse($('frozenStudy').textContent);
  const report=['equal','kelly','monthly','tri50','tri200'].map((key,i)=>['Without Kelly','With Kelly','Monthly equal weight','Nifty 50 TRI','Nifty 200 TRI'][i]+' '+pct(sum(a.map(x=>+x[key]))/a.length));
  return 'Frozen selector v1 · '+a.length+' independent months from January 2020 through April 2022. Arithmetic mean after estimated stock costs. Ten months omitted. Historical only, no forward results yet.\n'+report.join('\n')
 }
 const multi=await conversationalPlan(text,q,c);if(multi)return multi;
 const setup=draftRequest(text,q,c);if(setup)return setup;
 if(/market regime|market condition|nifty|benchmark|selector|confidence|four.factor|breadth|portfolio allocation|multi.factor|\btri\b|dynamic allocation/.test(q))return 'Index series are unavailable in CSV mode. Open Research for saved model comparisons.';

 const execute=/\b(?:backtest|back test|test|run|rerun|retest|test it|simulate|go ahead|yes please|do it|test this)\b/.test(q)||/^(yes|ok|okay|test)[.!]?$/.test(q);
 const question=/^(?:please )?(?:why|what is|what are|what does|how does|how do|explain|tell me about|what's|can you explain|help me understand|describe|teach|define|how would|what did|what was|why did|is it)\b/.test(q);
 if(/(?:five|5)[- ]strateg|strategy[- ]level kelly|regime[- ](?:aware )?kelly portfolio/.test(q)&&!/buy |sell |since |from |hold |backtest.*nifty/.test(q))return 'Open Research for portfolio comparisons.';
 if(/market regime|market condition/.test(q)&&!execute&&!/compar/.test(q)){
  const requested=q.match(/\d{4}-\d\d-\d\d/)?.[0];
  if(!requested&&/20\d\d|yesterday|today/.test(q))return 'Please give a recorded date as YYYY-MM-DD.';
  const date=requested||days.at(-1),data=null;
  return data?date+' · '+data[2]+' · Nifty 200 TRI '+fmt(data[1])+'. Regimes use the 200-session trend and 21 versus 252-session volatility.':'No verified benchmark observation on that date.'
 }
 if(/benchmark|\btri\b|compar.*nifty\s*(?:50|200)/.test(q)&&!/buy |sell |since |from |hold |backtest|test on|all stocks|constituents|\d{4}/.test(q)){
  if(!current||dirty||blocked)return 'Run the strategy in the builder first, then ask me to compare it with the TRI benchmarks.';
  return 'Open Research for historical index comparisons. CSV tests only have your stock data.'
 }
 if(/nifty\s*[- ]?\d+|sensex|whole (?:market|index)|all (?:the )?(?:stocks|shares)/.test(q)){
  blocked=true;return 'I cannot run an index-wide test. Daily Nifty 200 membership is incomplete, and I won’t substitute a current list. You can inspect dated lists in Data & verification. Which individual NSE symbols should I use instead?'
 }
 if(/(?:guarantee|predict|tomorrow|will i earn|buy now|place (?:an? )?order)/.test(q))return 'I can evaluate past rules on recorded closes. I cannot predict future prices, recommend purchases or send orders.';
 if(/(?:close|price|volume|quote)\b/.test(q)&&names.length===1&&!execute&&!/above|below|buy|sell|rule|exit|why/.test(q)){
  let d=q.match(/\b20\d\d-\d\d-\d\d\b/)?.[0],a=prices[names[0]];
  if(!d&&/\d{4}|yesterday|today/.test(q))return 'Please use the precise date in YYYY-MM-DD format.';
  let row=d?a.find(x=>days[x[0]]===d):a.at(-1);
  return row?names[0]+' · '+days[row[0]]+' · imported close ₹'+row[1]+' · '+fmt(row[2],0)+' shares traded. Source is your CSV.':'No EQ close for that symbol on that exact date.'
 }
 if(/what (?:are|is) (?:the |my )?(?:settings|strategy|rules)|show (?:the |my )?(?:settings|rules|strategy)/.test(q))return strategy(c);
 const review=/walk[- ]?forward|adaptive kelly|risk[- ]?(matched|targeted)/.test(q);
 if(review&&!question&&!/\d|buy |sell |since |from |hold |\brsi\b|\bsma\b|\bmacd\b|breakout|bollinger/.test(q)&&!names.length){
  if(blocked)return 'Please confirm your strategy in the builder and run it first.';
  if(!current||dirty)run();
  tab='Compare';render();return showWalk()
 }
 if(review&&question&&!execute)return 'Adaptive Kelly blends recent and long-run net trade results and reduces size in volatile periods. Each January, walk-forward testing picks the fraction with the highest net Sharpe over three prior years. The risk-targeted comparison gives each entry an equal budget adjusted using past volatility. Ask me to run walk-forward validation.';
 const compare=/compar|versus|\bvs\b|difference between/.test(q);
 if(compare&&/previous|last run|earlier|prior (?:one|run)/.test(q)){
  if(!runs[1])return 'Run two strategies in this session to compare them.';
  tab='Compare';render();return runs.slice(0,2).map((x,i)=>(i?'Previous':'Latest')+' · '+description(x.c)+'\n'+summary(x.results[x.c.policy])).join('\n\n')
 }
 if(r&&!execute&&!/change|instead|use |switch|make it|what if|add /.test(q)){
  if(compare&&/holding|duration|periods/.test(q)){
   tab='Compare';render();return 'Holding limit · trades · return · ending equity · drawdown · average hold\n'+durationTable().map(x=>x.join(' · ')).join('\n')
  }
  if(compare&&!/from |since |buy |hold \d|below |above /.test(q)&&!question){
   tab='Compare';render();return 'Same signals and dates for each sizing method. Buy & hold is the passive benchmark.\n'+Object.values(current.results).map(summary).join('\n')
  }
  if(/(?:best|worst|largest|biggest) (?:trade|winner|loss|loser|gain|profit)/.test(q)){
   const high=!/worst|loss|loser/.test(q),x=r.trades.slice().sort((a,b)=>high?b.pnl-a.pnl:a.pnl-b.pnl)[0];
   return x?x.symbol+' · '+x.entry+' to '+x.exit+' · '+money(x.pnl)+' net P&L · '+fmt(x.returnPct)+'% · '+x.reason+'.':'No trades were filled.'
  }
  if(/(?:show|open|list).*(?:trades|positions|trade log|monthly|heatmap|weights|allocation)/.test(q)){
   tab=/monthly|heatmap/.test(q)?'Monthly':/allocation|weights/.test(q)?'Kelly':'Trades';render();return 'I opened '+tab+' for the last completed run.\n'+summary(r)
  }
  if(/(?:when|date|how (?:large|big|deep)|what was).*drawdown|^drawdown/.test(q))return r.trough?'Peak on '+r.trough.peak+' to trough on '+r.trough.low+' · '+pct(r.draw)+' based on daily closing equity.':'No decline from a running peak in this test.';
  if(/summar|how (?:much|many|did)|show results|what (?:was|is) (?:my |the )?(?:return|performance|profit|win rate|sharpe)/.test(q)&&!/\b20\d\d\b|hold|if|why|effect/.test(q))return 'Last completed run · '+summary(r)+'\nNet change '+money(r.final-current.c.capital)+' · Sharpe '+fmt(r.sharpe)+' · win rate '+pct(r.win)+'.'
 }
 const guidance=coaching(q,r);if(guidance)return guidance;
 if(question&&!/change|instead|rerun|switch/.test(q))return tutor();
 const edit=parseEdit(text,c,lastField),next=edit.c;
 const unknown=text.match(/\b[A-Z][A-Z0-9&-]{1,}\b/g)?.filter(x=>!Object.hasOwn(prices,x)&&!['INR','NSE','SMA','RSI','EMA','MACD','ROC','SL','AND','OR','EQ','BPS','MY','AI','USD','ON','OF','THE','FOR','TO','WITH','IT','RUN','BACKTEST','SELL','BUY','FROM','HOLD','DAYS','WHEN','IF','USE','ABOVE','BELOW','INDIA','BANK','HDFC','ICICI','INFOSYS','TATA'].includes(x))||[];
 const symbolPhrase=q.match(/\b(?:backtest|trade|test|buy|switch to|instead use)\s+(?:on |for )?([a-z][a-z0-9&-]*)\b/);
 if(symbolPhrase&&!names.length&&!/^(it|this|that|my|the|a|an|when|if|from|for|since|now|again|using|with|on|and|below|above|our|at|half|quarter|full|equal|rsi|ema|sma|macd|golden|death|price|breakout|momentum|bollinger|mean|dips?|in|during|past|last|strategy|stocks|only|each|all|both)$/.test(symbolPhrase[1]))unknown.push(symbolPhrase[1]);
 const specified=/\b(?:backtest|test|run it|switch|try|use|trade)\s+(?:on |for |with )?[a-z]{2}/.test(q);
 const suspicious=!names.length&&specified&&!/backtest (?:it|this|my|the|a |using|when|from|since|for |with |again)|test (?:it|this|my|the|a |using|when|from|since|for |with |again)|run it|use (?:half|full|quarter|equal)|switch to (?:half|full|quarter|equal)|rsi|ema|sma|macd/.test(q);
 if(unknown.length&& (execute||edit.fields.length)||suspicious&&execute){
  blocked=true;return 'I couldn’t match '+(unknown.length?unknown.join(', '):'the requested symbol')+' to a supported ticker. Use the exact spelling from your file. I left the settings unchanged.'
 }
 if(edit.missing.length){blocked=true;return edit.missing.join(' ')+' I left the settings unchanged.'}
 if(!edit.fields.includes('rules')&&/\b(?:draft|suggest|design|propose|build|create|invent|devise|develop|come up with|make me|dip[s]?|trend following|trend-following|buy weakness)\b/.test(q)){
  blocked=true;return design(next)
 }
 if(edit.fields.length){
  rangeCheck(next);if(blocked&&!names.length&&!edit.fields.includes('rules'))return 'Please restate the stock symbols or entry rules before continuing.';
  blocked=false;lastField=edit.fields.at(-1);setConfig(next);
  if(execute||((/what if|instead|rerun|try |how about|what happens if/.test(q))&&current)){
   const out=runAnswer();
   if(review){tab='Compare';render();return strategy(current.c)+'\n'+showWalk()}
   return out+(compare?'\n\n'+Object.values(current.results).filter(x=>x.policy!==active).map(summary).join('\n'):'')
  }
  return 'I updated the builder. Review these settings, including any unchanged values.\n'+strategy(next)+'\nSay “run it” or tell me what to change.'
 }
 if(execute&&/^(?:please |can you )?(?:(?:run|test|backtest|retest|rerun|simulate)(?: (?:it|now|again|this|that|the strategy|my strategy|the backtest|a backtest|this strategy|the test))*|yes|yes please|ok|okay|go ahead|do it)[?.!]*$/.test(q))return runAnswer();
 if(execute){blocked=true;return 'I couldn’t translate the whole request into supported rules. Which stock, entry condition and holding period should I use?'}
 return tutor()
}
$('ask').onclick=()=>{showChat();$('prompt').focus()};
$('prompt').onfocus=showChat;
$('clear').onclick=()=>{if(!busy){pendingSetup=null;draftControls();historyLog=[];lastField=null;topic='';blocked=false;$('messages').replaceChildren();$('prompt').focus()}};
for(const suggestion of ['Build a strategy',complexExample,'Bearish trend with RSI oversold then near resistance for the past 12 years','Backtest TCS and INFY from 2020 to 2024 with RSI below 30, hold 10 days and use half Kelly','Compare sizing methods','Explain Kelly in simple words']){
 let b=document.createElement('button');b.textContent=suggestion===complexExample?'Try a multi-step strategy':suggestion.startsWith('Bearish')?'RSI near resistance':suggestion.startsWith('Backtest')?'Test an RSI strategy':suggestion;b.onclick=()=>{$('prompt').value=suggestion.replace('TCS and INFY from 2020 to 2024',stocks.join(' and ')+' from '+$('start').value+' to '+$('end').value);if(suggestion==='Build a strategy')$('chat').requestSubmit();else $('prompt').focus()};$('ideas').append(b)
}
$('chat').onsubmit=async e=>{
 e.preventDefault();const q=$('prompt').value.trim();if(!q||busy)return;
 busy=true;$('send').disabled=true;$('prompt').value='';bubble('user',q);
 const waiting=document.createElement('div');waiting.className='bubble';waiting.textContent='Inder is working…';$('messages').append(waiting);showChat();
 try{const reply=await answer(q);bubble('assistant',reply)}catch(e){blocked=true;bubble('assistant','I stopped here. '+e.message)}finally{waiting.remove();draftControls();busy=false;$('send').disabled=false;if(normalize(q)==='edit in builder'&&!pendingSetup)document.querySelector('.settings').scrollIntoView({block:'start'});else showChat()}
};
botStatus()
if(location.hash==='#inder'){showChat();$('prompt').focus()}

