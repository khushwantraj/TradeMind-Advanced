const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('node:assert/strict');
process.chdir(__dirname);
const load=f=>fs.readFileSync('../'+f,'utf8');
function source(f,hash){let s=load(f);assert.equal(crypto.createHash('sha256').update(s).digest('hex'),hash);return JSON.parse(s)}
const {days,prices,refs,records}=source('Portfolio/market.json','de72dcf2d04d8c89c6b7a1429b0868b2f1f740369ccc82843b45513e2ce5da8f');
const {actions,meta}=source('data/actions.json','40b2cbff10f8d868c4804126fdd94ffa2a3b11c08b363d2c308ba9ba6da19e16');
const lib=new Function('days','prices','actions',load('indicators.js')+'\n'+load('engine.js')+'\n'+load('signal-kelly.js')+'\n'+load('adaptive.js')+';return {adaptiveHistory,adaptiveBrake,adaptiveChoices,chooseWalk,walkMoments,sameRisk,asset,signalLedger,signalKelly,kelly,prepare,rangeCheck,simulate}')(days,prices,actions);
const lo=days.findIndex(d=>d>='2014-01-01'),j=days.findLastIndex(d=>d<'2020-01-01'),hi=days.length-1;
const member=records.find(r=>r.date==='2013-06-28');
let list=member.rows.map(([k,p,series])=>{
 const a=prices[k]||[],values=a.filter(([i])=>days[i]>='2013-07-01'&&i<lo).map(([,p,v])=>+p*v).sort((a,b)=>a-b);
 const liq=values[Math.floor(values.length/2)]||0;
 function check(end){
 try{const x=lib.asset(k,{rules:[],exit:[]},lo,end);return lo-x.start>=252?'ok':'under 252 warmup observations'}catch(e){return e.message.split(' Choose')[0]}}
 const train=series==='EQ'?check(j):'non EQ';
 return {k,liq,train,coverage:train==='ok'?check(hi):'not screened'}
}).sort((a,b)=>b.liq-a.liq||a.k.localeCompare(b.k));
const pool=list.filter(x=>x.train==='ok'),eligible=pool.filter(x=>x.coverage==='ok');
if(require.main===module){
console.log(list.length,pool.length,eligible.length);
console.log(pool.slice(0,45).map(r=>r.k+(r.coverage==='ok'?'':'*')).join(' '));console.log(pool.filter(x=>x.coverage!=='ok').slice(0,20).map(x=>x.coverage.slice(0,65)).join('\n'))}
module.exports={lib,days,prices,refs,actions,meta,lo,j,hi,pool,list,eligible,member};

