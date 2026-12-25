// Publish exits and entry opportunities from exactly the same scheduling pass as the single rules.
const {plan,days,first,last,strategies,schedule,csv,keys}=require('./study.cjs'),assert=require('assert/strict')
const all=[]
for(const window of ['test','recent']){
 const start=first(plan[window][0]),end=last(plan[window][1])
 strategies.forEach((strategy,id)=>{
  const plan=schedule(id,start,end),pending=new Map()
  for(let i=start;i<=end;i++){
   const {sell,newNames}=plan[i]
   for(const {k,why} of sell){
    assert(pending.has(k))
    const j=pending.get(k)
    all.push({window,strategy,k,signal:days[j],entry:days[j+1],exit:days[i],reason:why})
    pending.delete(k)
   }
   for(const k of newNames)pending.set(k,i)
  }
  assert.equal(pending.size,0)
 })
}
csv('opportunities',all)
console.log(all.length,'scheduled opportunities',keys.length,'stocks')
