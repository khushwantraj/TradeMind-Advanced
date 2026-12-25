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
const results=[],signals=[],daily=[],orders=[]
function save(name,a){const cols=Object.keys(a[0]);fs.writeFileSync(name+'.csv',[cols,...a.map(x=>cols.map(k=>x[k]))].join('\n'))}
for(const {keys,targets} of datasets)for(const slip of [5,0,10]){
 const basket=String(keys.length),opts={basket,slip,capital:1e6}
 const shadow=rule=>run({...opts,rule,period:'all',shadow:true},'Equal').curve
 const m=shadow('Blend'),f=shadow('Factors'),first=days.indexOf(m[0].date),decisions=[]
 for(const signal of Object.keys(targets).sort()){
  const j=days.indexOf(signal),i=j-first,date=days[j+1],t=targets[signal]
  assert(j>=199&&date&&date.slice(0,7)!==signal.slice(0,7))
  const index=tri[signal][1],avg=sum(days.slice(j-199,j+1).map(d=>tri[d][1]))/200
  assert(avg>0&&index>0)
  const ret=x=>i>=126?x[i].equity/x[i-126].equity-1:null
  const mom=ret(m),fac=ret(f),leader=mom===fac?.5:+(mom>fac),trend=+(index>avg),risk=index<avg?.5:1
  decisions.push({basket,slip,signal,date,index,avg,mom,fac,leader,trend,risk})
  for(const [rule,w] of Object.entries({Momentum:1,Four:0,Leader:leader,Trend:trend,Tilt:(1+leader)/3}))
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
  for(const rule of ['Momentum','Four','Leader','Trend','Tilt'])for(const guard of [0,1])for(const sizing of ['Equal','Kelly']){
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

