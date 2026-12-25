const fs=require('fs'),assert=require('assert/strict'),crypto=require('crypto')
process.chdir(__dirname)
const read=f=>fs.readFileSync(f,'utf8'),json=f=>JSON.parse(read(f)),sum=a=>a.reduce((x,y)=>x+y,0)
for(const [path,sha] of Object.entries(json('manifest.json').files))assert.equal(crypto.createHash('sha256').update(fs.readFileSync('snapshot/'+path)).digest('hex'),sha)
for(const [path,sha] of Object.entries(json('snapshot/Dynamic/freeze.json').digest))assert.equal(crypto.createHash('sha256').update(fs.readFileSync('../Dynamic/'+path)).digest('hex'),sha)
function rows(f){let [h,...a]=read(f+'.csv').trim().split(/\r?\n/);return a.map(x=>Object.fromEntries(x.split(',').map((v,i)=>[h.split(',')[i],v])))}
const {days,prices}=json('../Portfolio/market.json'),{actions}=json('../data/actions.json'),basket=json('monthly.json'),L=json('snapshot/Portfolio/context.json').levels
for(const x of rows('renames'))for(const r of prices[x.new])if(days[r[0]]>=x.day&&days[r[0]]<=x.end){
 assert(r[3]===x.isin&&!prices[x.symbol].some(a=>a[0]===r[0]));prices[x.symbol].push(r)
}
const src=read('snapshot/investing.js')
const engine=src.slice(src.indexOf('const monthlyPrices='),src.indexOf('function investmentPanel')).replace(/lo=days.indexOf.*?;/,'lo=days.indexOf(period.start),hi=days.indexOf(period.end);')
const [run,planner]=Function('exitData','days','prices','actions','sum','studyContext',engine+read('snapshot/models.js')+';return [monthlyRun,monthlyPlans]')(basket,days,prices,actions,sum,{levels:L})
const results=[],trades=[],daily=[]
for(const p of rows('coverage')){
 if(p.blocked)continue
 const c={signal:p.signal,capital:1e6},plan=planner('80',[c],[{date:p.start}],[]).Selector
 assert.equal(c.policy,p.policy);assert.equal(plan[p.signal].weight,+(p.holding==='Blend'))
 const sim=(rule,sizing)=>run({basket:'80',rule,period:p,slip:5,capital:1e6,plan:rule==='Core'?undefined:plan},sizing)
 const [a,b,core]=[sim('Selector','Equal'),sim('Selector','Kelly'),sim('Core','Equal')]
 for(const r of [a,b,core]){
  assert(Number.isFinite(r.net)&&Math.abs(r.final-r.curve.at(-1).cash-r.div)<1e-5)
  const account=r===core?'Core':r.sizing
  for(const t of r.trades)trades.push({account,...t})
  for(const t of r.curve)daily.push({account,...t})
 }
 const tri=j=>L[p.end][j]/L[p.start][j]-1
 results.push({start:p.start,end:p.end,eligible:p.eligible,policy:p.policy,holding:p.holding,equal:a.net,kelly:b.net,monthly:core.net,tri50:tri(0),tri200:tri(1),equalDraw:a.draw,kellyDraw:b.draw})
}
for(const [f,a] of Object.entries({results,trades,daily}))fs.writeFileSync(f+'.csv',[Object.keys(a[0]),...a.map(Object.values)].map(r=>r.join(',')).join('\n'))
console.log(results.length)
for(const k of ['equal','kelly','monthly','tri50','tri200'])console.log(k,sum(results.map(r=>r[k]))/results.length,results.filter(r=>r[k]>Math.max(r.monthly,r.tri50,r.tri200)).length)

