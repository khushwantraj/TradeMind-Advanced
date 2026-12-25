'use strict'
const fs=require('fs'),assert=require('assert/strict'),hash=require('crypto')
process.chdir(__dirname)
const inputs=['protocol.md','run.cjs','ranking.py','../Broader/monthly.json','../Investing/monthly.json','exit-basket.json','../Portfolio/market.json','../data/actions.json','../Portfolio/benchmarks.csv']
const digest=Object.fromEntries(inputs.map(k=>[k,hash.createHash('sha256').update(fs.readFileSync(k)).digest('hex')]))
if(!fs.existsSync('freeze.json'))fs.writeFileSync('freeze.json',JSON.stringify({utc:new Date().toISOString(),digest},null,2))
assert.deepEqual(JSON.parse(fs.readFileSync('freeze.json')).digest,digest)
const read=f=>JSON.parse(fs.readFileSync(f)),{days,prices}=read('../Portfolio/market.json'),{actions}=read('../data/actions.json')
const ix=Object.fromEntries(days.map((d,i)=>[d,i])),bench=read('../Portfolio/context.json').levels
const results=[],orders=[],curves=[],mix=[],regress=[],budgets=[]
function save(name,data){
 let names=Object.keys(data[0])
 fs.writeFileSync(name+'.csv',[names,...data.map(row=>names.map(k=>row[k]))].map(row=>row.join(',')).join('\n'))
}
const initial=1e6,first=ix['2020-01-01'],stop=ix['2025-12-31'],last=ix['2026-12-17']
for(const [basket,file] of [[76,'../Broader/monthly.json'],[30,'../Investing/monthly.json'],[80,'exit-basket.json']]){
 const {keys,targets,exits,dividends}=read(file)
 assert.equal(keys.length,basket)
 const panel=keys.map(k=>{let p=[];for(const [i,v]of prices[k])p[i]=+v;return p})
 const scheduled=Object.fromEntries(Object.entries(targets).map(([d,x])=>[ix[d]+1,x]))
 const events=days.map(d=>keys.map(k=>[actions[k]?.[d]?.[0]??1,dividends[d+'|'+k]||0,[exits[d]].flat().includes(k)]))
 for(const slip of [5,0,10]){
 const fee=.001+(.0000307+.000001+.000000001)*1.18+slip/10000
 const fractions={}
 function simulate(lo,hi,method,sizing,record=true){
  const period=lo===first?'test':'recent',tag={basket,slip,period,method,sizing}
  const q=keys.map(()=>0),path=[],trace=record&&slip===5
  let cash=initial,div=0,peak=initial,draw=0,costs=0,count=0,exposure=0
  for(let i=lo;i<=hi;i++){
   const date=days[i],e=events[i],p=j=>{let v=panel[j][i];assert(v>0,keys[j]+date);return v}
   const liquidate=record&&i===hi,s=scheduled[i]
   let base=cash
   for(let j=0;j<keys.length;j++)if(q[j]){
    if(s)base+=q[j]*panel[j][i-1]
    div+=q[j]*e[j][1];q[j]*=e[j][0];assert(e[j][0]>0&&Number.isInteger(q[j]))
   }
   if(s||liquidate||exits[date]){
    const m=method==='Dynamic'?fractions[i]:method==='Fixed'?.5:null
    const trades=[]
    function fill(j,n){
     if(!n)return
     let gross=n*p(j),charge=Math.abs(gross)*(fee+(n>0?.00015:0))+(n<0?15.34:0)
     q[j]+=n;cash-=gross+charge;costs+=charge;count++
     assert(cash>=-.00001&&q[j]>=0)
     if(trace)orders.push({...tag,signal:days[i-1],date,symbol:keys[j],qty:n,price:p(j),cost:charge})
    }
    let needed=0,weight=0
    for(let j=0;j<keys.length;j++){
     const k=keys[j];let target=q[j]
     if(liquidate||e[j][2])target=0
     else if(s){
      const w=m===null?(s[method+sizing][k]||0):m*(s['Blend'+sizing][k]||0)+(1-m)*(s['Factors'+sizing][k]||0)
      assert(w>=0);weight+=w
      target=w?Math.floor(base*w*e[j][0]/panel[j][i-1]):0
      if(trace&&w>0&&method==='Dynamic')budgets.push({...tag,date,symbol:k,weight:w})
     }
     const n=target-q[j]
     if(n<0)fill(j,n)
     if(n>0){needed+=n*p(j)*(1+fee+.00015);trades.push([j,n])}
    }
    assert(weight<=1.0000001)
    const scale=needed?Math.min(1,cash/needed):0
    for(const [j,n]of trades)fill(j,Math.floor(n*scale))
   }
   let invested=0;for(let j=0;j<q.length;j++)if(q[j])invested+=q[j]*p(j)
   const value=cash+invested+div
   exposure+=invested/value;peak=Math.max(peak,value);draw=Math.min(draw,value/peak-1)
   path[i]=value
   if(trace)curves.push({...tag,date,equity:value,cash,dividends:div})
  }
  if(!record)return path
  assert(!q.some(Boolean))
  const net=path[hi]/initial-1,tri=n=>bench[days[hi]][n]/bench[days[lo]][n]-1
  return {...tag,first:days[lo],last:days[hi],net,final:path[hi],drawdown:draw,costs,dividends:div,orders:count,exposure:exposure/(hi-lo+1),tri50:tri(0),tri200:tri(1)}
 }
 const a=simulate(first,last,'Blend','Equal',false),b=simulate(first,last,'Factors','Equal',false)
 for(const t of Object.keys(scheduled)){
  const i=+t,j=i-1,ready=j-126>=first,ret=x=>ready?x[j]/x[j-126]-1:null
  const r=ret(a),v=ret(b),w=r===v?.5:r>v?2/3:1/3
  fractions[i]=w;mix.push({basket,slip,signal:days[j],execution:days[i],start:ready?days[j-126]:'',momentum:r,factors:v,momentumBudget:w,factorBudget:1-w})
 }
 for(const [lo,hi]of [[first,stop],[stop+1,last]]){
  const core=simulate(lo,hi,'Core','Equal')
  const fixed={}
  for(const sizing of ['Equal','Kelly']){
   fixed[sizing]=simulate(lo,hi,'Fixed',sizing)
   for(const x of [fixed[sizing],simulate(lo,hi,'Dynamic',sizing)]){
    results.push({...x,monthly:core.net,vsMonthly:x.net-core.net,vs50:x.net-x.tri50,vs200:x.net-x.tri200,vsFixed:x.net-fixed[sizing].net})
   }
  }
  regress.push(core,simulate(lo,hi,'Blend','Equal'),simulate(lo,hi,'Factors','Equal'))
 }
 }
 console.log('Completed',basket)
}
save('results',results);save('mix',mix);save('equity',curves);save('orders',orders);save('targets',budgets);save('controls',regress)
console.table(results.filter(x=>x.method==='Dynamic'&&x.slip===5).map(x=>[x.basket,x.period,x.sizing,...['net','monthly','vsFixed','drawdown'].map(k=>(100*x[k]).toFixed(2))]))
