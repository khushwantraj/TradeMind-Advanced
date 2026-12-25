'use strict'
const fs=require('fs'),assert=require('assert/strict'),crypto=require('crypto')
process.chdir(__dirname)
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p)),sum=a=>a.reduce((x,y)=>x+y,0)
for(const [k,h] of Object.entries(json('../Dynamic/freeze.json').digest))
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync('../Dynamic/'+k)).digest('hex'),h)
const {days,prices}=json('../Portfolio/market.json'),{actions}=json('../data/actions.json')
const tri=Object.fromEntries(read('../Portfolio/benchmarks.csv').trim().split(/\r?\n/).slice(1).map(x=>{const [d,a,b]=x.split(',');return [d,[+a,+b]]}))
const datasets=['../Investing/monthly.json','../Broader/monthly.json','../Dynamic/exit-basket.json'].map(json)
const engine=read('../investing.js')
const run=Function('monthlyData','wideData','exitData','days','prices','actions','sum',engine.slice(engine.indexOf('const monthlyPrices='),engine.indexOf('function investmentPanel'))+';return monthlyRun')(...datasets,days,prices,actions,sum)
const panel=Object.fromEntries(Object.entries(prices).map(([k,p])=>[k,new Map(p.map(([i,v])=>[i,+v]))]));const results=[],signals=[],daily=[],orders=[]
function save(name,a){const cols=Object.keys(a[0]);fs.writeFileSync(name+'.csv',[cols,...a.map(x=>cols.map(k=>x[k]))].join('\n'))}
for(const {keys,targets} of datasets)for(const slip of [5,0,10]){
 const basket=String(keys.length),opts={basket,slip,capital:1e6}
 const shadow=rule=>run({...opts,rule,period:'all',shadow:true},'Equal').curve
 const m=shadow('Blend'),f=shadow('Factors'),first=days.indexOf(m[0].date),decisions=[]
 for(const signal of Object.keys(targets).sort()){
  const j=days.indexOf(signal),i=j-first,date=days[j+1],t=targets[signal]
  assert(j>=199&&date&&date.slice(0,7)!==signal.slice(0,7))
  const members=Object.keys(t.CoreEqual)
  const above=members.filter(k=>{
   let scale=1,total=0
   for(let z=j;z>j-200;z--){
    const p=panel[k].get(z)
    assert(p>0&&scale>0,k+' '+days[z])
    total+=p/scale
    scale*=actions[k]?.[days[z]]?.[0]??1
   }
   return panel[k].get(j)>total/200
  }).length
  const breadth=above/members.length,state=Math.sign(breadth-.5)
  const changes=days.slice(j-62,j+1).map((d,z)=>tri[d][1]/tri[days[j-63+z]][1]-1)
  const mean=sum(changes)/63,vol=Math.sqrt(252*sum(changes.map(x=>(x-mean)**2))/62)
  assert(vol>0)
  const risk=Math.min(1,.15/vol)
  const last=decisions.at(-1)
  if(last){
   const change=x=>x[i].equity/(last.offset<0?1e6:x[last.offset].equity)-1
   last.mom=change(m);last.fac=change(f)
  }
  const similar=decisions.filter(x=>x.state===state)
  const score=a=>(1+sum(a.map(x=>x.mom===x.fac?.5:+(x.mom>x.fac))))/(2+a.length)
  const pooled=score(decisions),conditional=score(similar)
  decisions.push({basket,slip,signal,date,offset:i,above,count:members.length,breadth,state,vol,risk,pooled,conditional,similar:similar.length,mom:null,fac:null})
  for(const [rule,w] of Object.entries({Momentum:1,Four:0,Fixed:.5,Breadth:(1+state)/2,Confidence:pooled,Conditional:conditional}))
   for(const s of ['Equal','Kelly'])for(const guard of [0,1]){
    const weights={}
    for(const k of keys){
     const v=(w*(t['Blend'+s][k]||0)+(1-w)*(t['Factors'+s][k]||0))*(guard?risk:1)
     assert(v>=0);if(v)weights[k]=v
    }
    assert(sum(Object.values(weights))<=1.000001*(guard?risk:1))
    t[rule+guard+s]=weights
   }
 }
 assert.equal(decisions.length,84)
 for(const period of ['test','recent']){
  const simulate=(rule,s)=>run({...opts,period,rule},s)
  const core=simulate('Core','Equal'),lo=core.curve[0].date,hi=core.curve.at(-1).date
  const [tri50,tri200]=[0,1].map(i=>tri[hi][i]/tri[lo][i]-1),monthly=core.net,paths={}
  for(const rule of ['Momentum','Four','Fixed','Breadth','Confidence','Conditional'])for(const guard of [0,1])for(const sizing of ['Equal','Kelly']){
   const tag={basket,slip,period,rule,guard,sizing},r=simulate(rule+guard,sizing)
   assert(Number.isFinite(r.net)&&Math.abs(r.final-r.curve.at(-1).cash-r.div)<1e-5)
   results.push({...tag,lo,hi,net:r.net,draw:r.draw,final:r.final,cost:r.cost,monthly,tri50,tri200,beatAll:r.net>Math.max(monthly,tri50,tri200)})
   paths[rule+guard+sizing]=Object.fromEntries(r.curve.map(x=>[x.date,x.equity]))
   if(slip===5&&basket==='76'){
    for(const x of r.curve)daily.push({...tag,...x})
    for(const {rule:unused,...x} of r.trades)orders.push({...tag,...x})
   }
  }
  const subset=decisions.filter(x=>x.date>=lo&&x.date<=hi)
  for(const [n,x] of subset.entries()){
   const end=subset[n+1]?.signal||hi
   const change=k=>paths[k][end]/(n?paths[k][x.signal]:1e6)-1
   signals.push({...x,period,end,nextMom:change('Momentum0Equal'),nextFour:change('Four0Equal'),kellyMom:change('Momentum0Kelly'),kellyFour:change('Four0Kelly')})
  }
 }
}
save('results',results);save('signals',signals);save('daily',daily);save('orders',orders)
console.log(results.length,signals.length)

