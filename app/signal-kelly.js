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

