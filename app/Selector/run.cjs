'use strict'
const fs=require('fs'),assert=require('assert/strict'),crypto=require('crypto')
process.chdir(__dirname)
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p)),sum=a=>a.reduce((x,y)=>x+y,0)
for(const [k,h] of Object.entries(json('../Dynamic/freeze.json').digest))
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync('../Dynamic/'+k)).digest('hex'),h)
const {days,prices}=json('../Portfolio/market.json'),{actions}=json('../data/actions.json')
const datasets=['../Investing/monthly.json','../Broader/monthly.json','../Dynamic/exit-basket.json'].map(json)
const engine=read('../investing.js')
const compare=Function('monthlyData','wideData','exitData','days','prices','actions','sum','studyContext',
 engine.slice(engine.indexOf('const monthlyPrices='),engine.indexOf('function investmentPanel'))+read('../models.js')+
 ';for(const k of Object.keys(modelLabels))if(k!=="Selector")delete modelLabels[k];return compareModels')(...datasets,days,prices,actions,sum,json('../Portfolio/context.json'))
const results=[],signals=[],daily=[],orders=[]
function save(name,a){const cols=Object.keys(a[0]);fs.writeFileSync(name+'.csv',[cols,...a.map(x=>cols.map(k=>x[k]))].join('\n'))}
for(const basket of ['76','30','80'])for(const slip of [5,0,10]){
 const data=compare({basket,slip,capital:1e6})
 if(slip===5)for(const c of data.choices){
  const {signal,trade,above,count,breadth,index,avg,vol,longVol,policy}=c
  signals.push({basket,signal,trade,above,count,breadth,index,avg,vol,longVol,policy,holding:data.plans.Selector[signal].weight?'Momentum':'Four'})
 }
 for(const period of ['test','recent']){
  const {lo,hi,benchmarks:[monthly,tri50,tri200],models}=data[period]
  for(const {sizing,net,draw,final,cost,curve,trades} of models.Selector){
   const tag={basket,slip,period,rule:'Selector',sizing}
   results.push({...tag,lo,hi,net,draw,final,cost,monthly,tri50,tri200,beatAll:net>Math.max(monthly,tri50,tri200)})
   if(basket==='76'&&slip===5){
    console.log(period,sizing,net,draw,final,monthly,tri50,tri200)
    for(const x of curve)daily.push({...tag,...x})
    for(const x of trades)orders.push({...tag,...x})
   }
  }
 }
}
save('results',results);save('signals',signals);save('daily',daily);save('orders',orders)
