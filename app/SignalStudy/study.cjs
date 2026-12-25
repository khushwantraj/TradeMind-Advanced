'use strict'
const fs=require('fs'),assert=require('assert/strict'),crypto=require('crypto')
const {lib,days,prices,refs,actions,meta,lo,pool,list,member}=require('./input.cjs')
const plan=require('./protocol.json'),universe=pool.slice(0,30),keys=universe.map(x=>x.k)
const {capital,slots,holding,cap,lookback,shrink,costs:C}=plan
const {evaluate}=new Function(fs.readFileSync('../indicators.js','utf8')+';return {evaluate}')()
const first=d=>days.findIndex(x=>x>=d),last=d=>days.findLastIndex(x=>x<=d)
const events=plan.events.map(([k,notice,ex,type,url])=>{
 const alert=days.findIndex(x=>x>notice),reset=first(ex)
 assert(days[alert+1]<ex)
 return {k,notice,ex,type,url,alert,reset,exit:days[alert+1],resume:type==='retired'?Infinity:reset+lookback}
})
const sum=a=>a.reduce((x,y)=>x+y,0),mean=a=>sum(a)/a.length
const strategies=plan.strategies.map(x=>x[0])
const allRules=[[['rsi','lt',14,30],['sma','gt',200]],[['high','gt',20]],[['pair','up',20,50]],[['macd','up',0]],[['lower','lt',20]]]
const policies=Object.keys(plan.size)
const out='Results';fs.mkdirSync(out,{recursive:true})
function csv(name,rows){
 assert(rows.length>0)
 const cols=Object.keys(rows[0]),q=v=>'"'+String(v??'').replaceAll('"','""')+'"'
 fs.writeFileSync(out+'/'+name+'.csv','\ufeff'+[cols,...rows.map(x=>cols.map(k=>x[k]))].map(row=>row.map(q).join(',')).join('\r\n'))
}
function asset(k,stop=days.length-1){
 const ev=events.filter(x=>x.k===k),a=[],ch={},breaks=new Set(ev.map(e=>e.reset))
 let f=1,lastIdx,prev;
 for(const [i,p,v,isin] of prices[k]){
  if(i>stop)break
  const act=actions[k]?.[days[i]],ratio=act?.[0]??1
  if(ratio===0)assert(breaks.has(i),k+days[i])
  if(i>=lo)assert.equal(i,lastIdx+1,k+days[i])
  if(breaks.has(i))f=1
  f*=ratio||1
  let adj=+p*f
  a[i]={p:+p,m:f,v,isin,adj,ret:prev&&!breaks.has(i)?adj/prev.adj-1:null,buy:[]}
  if(i>=lo&&Math.abs(a[i].ret)>.25)assert(['AXISBANK','INDUSINDBK'].includes(k),k+days[i])
  if(act&&ratio>1)ch[days[i]]=act
  lastIdx=i;prev=a[i]
 }
 const retired=ev.find(e=>e.type==='retired')
 assert(lastIdx>=Math.min(stop,retired?retired.reset-1:Infinity),k)
 const starts=[a.findIndex(Boolean),...[...breaks].filter(i=>i<=lastIdx)],ends=[...starts.slice(1),lastIdx+1]
 starts.forEach((start,z)=>{
  const data=a.slice(start,ends[z]).map((x,j)=>[start+j,x.adj,x.v/x.m])
  allRules.forEach((rules,id)=>{
   const flags=rules.map(([t,op,n,v])=>evaluate(data,{t,op,n,v}).flag)
   for(let j=0;j<data.length;j++)a[start+j].buy[id]=flags.every(row=>row[j])
  })
 })
 return {at:i=>a[i],start:starts[0],valid:i=>!ev.some(e=>i>=e.alert&&i<e.resume),alert:i=>ev.some(e=>e.alert===i),ch}
}
const assets=Object.fromEntries(keys.map(k=>[k,asset(k)]))
function schedule(id,start,end,univ=keys,A=assets){
 const pending=new Map(),orders=[]
 for(let i=start;i<=end;i++){
  const buy=[],sell=[]
  if(id===-1&&i===start)for(let k of univ)if(A[k].valid(i)){pending.set(k,i);buy.push(k)}
  for(const [k,j] of pending)if(i===end||(id>=0&&i>=j+holding)||A[k].alert(i-1)){
   sell.push({k,why:A[k].alert(i-1)?'notice':i===end&&i<j+holding?'end':'scheduled'})
   pending.delete(k)
  }
  // Schedule i+1 entries from information at i. Sales at i+1 cannot fund them.
  const newNames=[]
  if(id>=0&&i<end-1)for(let k of univ){
   if(pending.size===slots)break
   if(!pending.has(k)&&A[k].valid(i)&&A[k].at(i).buy[id]){
    pending.set(k,i+1);newNames.push(k)
   }
  }
  orders[i]={sell,newNames,buy}
 }
 return orders
}
const feeBuy=C.stt+C.buyStamp+(C.exchange+C.sebi+C.ipft)*(1+C.gst),feeSell=feeBuy-C.buyStamp
function simulate(id,policy,slip,start,end,sched,A=assets){
 const history=id>=0&&["half","quarter","full"].includes(policy)?lib.signalLedger(ledger(id,slip,start,end,sched,A)):null
 const passive=id===-1,frac=plan.size[policy],s=slip/1e4,by=new Map(),curve=[],trades=[],targets=[]
 let cash=capital,orders=[],fees=0,drag=0,turnover=0,zero=0,blocked=0,maxOpen=0
 const value=(x,i)=>x.qty*A[x.k].at(i).m/x.units*A[x.k].at(i).p
 function buy(k,budget,weight,i,signal){
  const {p,m}=A[k].at(i),unit=p*(1+feeBuy+s),qty=Math.floor(Math.min(cash,budget)/unit)
  if(qty<=0){if(weight<1e-9)zero++;else blocked++;return}
  const gross=p*qty,paid=gross*(1+feeBuy+s)
  by.set(k,{k,i,signal,qty,units:m,paid,entry:p,weight})
  cash-=paid;fees+=gross*feeBuy;drag+=gross*s;turnover+=gross
 }
 for(let i=start;i<=end;i++){
  const {sell,newNames,buy:initial}=sched[i]
  for(const {k,why} of sell){
   let x=by.get(k);if(!x)continue
   let gross=value(x,i),fee=gross*feeSell+C.sellDP,net=gross-fee-gross*s
   cash+=net;fees+=fee;drag+=gross*s;turnover+=gross;by.delete(k)
   trades.push({symbol:k,signal:x.signal,paid:x.paid,netReturn:(net-x.paid)/x.paid,entry:days[x.i],exit:days[i],sessions:i-x.i,reason:why,weight:x.weight,shares:x.qty,exitShares:x.qty*A[k].at(i).m/x.units,buy:x.entry,sell:A[k].at(i).p,fees:x.qty*x.entry*feeBuy+fee,slippage:(x.qty*x.entry+gross)*s,pnl:net-x.paid})
  }
  if(initial.length)for(let k of initial)buy(k,capital/initial.length,1/initial.length,i,'initial')
  for(const o of orders)buy(o.k,o.budget,o.weight,i,days[i-1])
  orders=[];maxOpen=Math.max(maxOpen,by.size)
  assert(cash>=-1e-6&&(passive||by.size<=slots))
  const holdings=Array.from(by.values()),e=cash+sum(holdings.map(x=>value(x,i)))
  curve.push({date:days[i],equity:e,cash})
  if(newNames.length){
   const held=Object.fromEntries(holdings.map(x=>[x.k,value(x,i)/e]))
   const kel=['quarter','half','full'].includes(policy)
   let fit=null
   if(kel){
    for(let k of newNames)assert(A[k].valid(i))
    // An existing position on notice day remains exposed until tomorrow's sale.
    for(let k of [...newNames,...Object.keys(held)]){
     assert(A[k].at(i-lookback)&&(A[k].valid(i)||A[k].alert(i)),k+days[i])
     for(let t=i-lookback+1;t<=i;t++)assert(Number.isFinite(A[k].at(t).ret))
    }
    fit=lib.signalKelly(A,newNames,i,held,{cap:cap*100,uncertainty:shrink*100},cash/e,history);assert(fit)
   }
   for(let j=0;j<newNames.length;j++){
    const k=newNames[j],weight=kel?fit.w[j]*frac:Math.min(frac,cash/e/newNames.length)
    orders.push({k,weight,budget:e*weight})
    targets.push({date:days[i],k,weight,full:fit?.w[j],edge:fit?.means[j],...fit?.info[j],from:kel?days[i-lookback]:null})
   }
   assert(sum(orders.map(o=>o.budget))<=cash+.00001)
  }
 }
 assert.equal(by.size,0)
 assert(Math.abs(cash-capital-sum(trades.map(x=>x.pnl)))<.001)
 const summary={...stats(curve,capital),trades:trades.length,win:trades.length?trades.filter(x=>x.pnl>0).length/trades.length:null,fees,slippage:drag,costs:fees+drag,turnover,exitsOnNotice:trades.filter(x=>x.reason==='notice').length,zero,blocked,maxOpen}
 return {summary,curve,trades,targets}
}
// Independent reference positions are tradeable under the same slots, whole shares and costs.
const reference=new Map(),observations=[];
function ledger(id,slip,start,end,sched,A){
 const key=[id,slip,start,end].join('.');
 if(reference.has(key))return reference.get(key)
 let samples=[];
 for(const window of ['train','test','recent']){
  const [f,t]=plan[window],lo=first(f),hi=Math.min(last(t),end)
  if(lo>end)break
  const scheduleForWindow=lo===start?sched:schedule(id,lo,hi,keys,A)
  const ref=simulate(id,'equal',slip,lo,hi,scheduleForWindow,A)
  for(const x of ref.trades)if(x.reason!=='end')samples.push(x);
 }
 reference.set(key,samples);return samples
}
function stats(curve,initial){
 let peak=initial,dd=0,prev=initial,exposure=0
 const r=curve.map(x=>{const ret=x.equity/prev-1;prev=x.equity;peak=Math.max(peak,prev);dd=Math.min(dd,prev/peak-1);exposure+=1-x.cash/x.equity;return ret})
 const mu=mean(r),sd=Math.sqrt(sum(r.map(x=>(x-mu)**2))/(r.length-1))
 let years=(Date.parse(curve.at(-1).date)-Date.parse(curve[0].date))/31557600000
 return {sessions:r.length,final:prev,return:prev/initial-1,cagr:years>1?(prev/initial)**(1/years)-1:null,drawdown:dd,sharpe:sd?mu/sd*Math.sqrt(252):null,exposure:exposure/r.length}
}
if(process.argv.includes('--prefix')){
 const report=JSON.parse(fs.readFileSync(out+'/report.json','utf8'))
 let checks=0
 for(const date of ['2021-07-01','2024-11-01']){
  const start=first(plan.test[0]),end=last(date)
  const A=Object.fromEntries(keys.map(k=>[k,asset(k,end)]))
  for(let id=0;id<5;id++){
   const sched=schedule(id,start,end,keys,A)
   for(const policy of ['equal','half']){
    const partial=simulate(id,policy,5,start,end,sched,A).curve.slice(0,-1)
    assert.deepEqual(partial,report.evidence[strategies[id]+' '+policy].slice(0,partial.length))
    checks+=partial.length
   }
  }
 }
 const msg='PASS '+checks+' daily equity and cash pairs before forced liquidation matched for 2 time cutoffs, 5 strategies and 2 sizing methods.'
 fs.writeFileSync(out+'/prefix-check.txt',msg);console.log(msg);process.exit()
}
const totals=[],logs=[],curves=[],weights=[],yearly=[],evidence={},train=[]
for(const window of ['train','test','recent']){
 const [from,to]=plan[window],start=first(from),end=last(to)
 for(const id of [-1,0,1,2,3,4]){
  const strategy=strategies[id]||'Buy and hold',sched=schedule(id,start,end)
  for(const slip of window==='test'?plan.slippageBps:[5])for(const policy of id===-1?['passive']:policies){
   const tag={window,strategy,policy,slip},r=simulate(id,policy,slip,start,end,sched)
   totals.push({...tag,...r.summary})
   if(policy==='half'){
    const ref=ledger(id,slip,start,end,sched,assets)
    for(const x of ref)if(x.exit>=from||(slip!==5&&window==='test'))observations.push({...tag,window:x.exit<from?'train':window,policy:'reference',...x})
   }
   if(['quarter','half','full'].includes(policy))for(const x of r.targets)weights.push({...tag,...x})
   if(slip!==5)continue
   if(window==='train'&&policy==='equal')train.push({strategy,score:r.summary.sharpe})
   for(const x of r.trades)logs.push({...tag,...x})
   
   {
    let y=from.slice(0,4),year=[],v=capital
    const flush=()=>{yearly.push({...tag,year:y,opening:v,...stats(year,v)});v=year.at(-1).equity;year=[]}
    for(const x of r.curve){
     if(y!==x.date.slice(0,4)){flush();y=x.date.slice(0,4)}
     year.push(x);curves.push({...tag,...x})
    }
    flush()
   }
   if(window==='test'&&['equal','half'].includes(policy))evidence[strategy+' '+policy]=r.curve
  }
 }
 if(window==='train'){train.sort((a,b)=>b.score-a.score);console.log('training leader',train[0]);fs.writeFileSync(out+'/training.json',JSON.stringify(train))}
 console.log('done',window)
}
csv('reference',observations);csv('summary',totals);csv('trades',logs);csv('equity',curves);csv('yearly',yearly);csv('weights',weights);
csv('universe',list.map(x=>({symbol:x.k,liquidity:x.liq,training:x.train,rank:pool.indexOf(x)>=0?pool.indexOf(x)+1:null,selected:keys.includes(x.k)})))
csv('notices',events.map(x=>({symbol:x.k,public:x.notice,order:days[x.alert],close:x.exit,event:x.ex,eligible:days[x.resume]||'outside study',type:x.type,source:x.url})))
csv('prices',days.slice(lo).map((date,i)=>({date,url:refs[lo+i][0],sha256:refs[lo+i][1]})))
const report={keys,totals,yearly,train,events,protocol:plan,dates:days.slice(lo),evidence}
fs.writeFileSync(out+'/report.json',JSON.stringify(report))
console.table(totals.filter(x=>x.window==='test'&&x.slip===5).map(x=>[x.strategy,x.policy,...[x.return,x.drawdown,x.sharpe,x.exposure].map(v=>v.toFixed(3)),x.trades,Math.round(x.costs)]))

