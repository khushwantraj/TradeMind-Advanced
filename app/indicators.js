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
