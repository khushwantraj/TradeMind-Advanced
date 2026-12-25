'use strict';
const file=document.getElementById('source'),statusText=document.getElementById('notice');
function parseHistory(raw){
 const lines=raw.trim().split(/\r?\n/),cells=s=>s.split(',').map(x=>x.trim().replace(/^"|"$/g,''));
 const header=cells(lines.shift()).map(x=>x.toLowerCase());
 const required=['date','symbol','close','volume'];
 if(required.some(k=>!header.includes(k))||new Set(header).size!==header.length)throw Error('Use Date,Symbol,Close,Volume as unique column headings.');
 const series=new Map(),dates=new Set();
 for(const [i,line] of lines.entries()){
  const data=cells(line),[day,name,p,v]=required.map(k=>data[header.indexOf(k)]),ticker=name?.toUpperCase();
  if(data.length!==header.length||!/^\d{4}-\d\d-\d\d$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day||day>new Date().toISOString().slice(0,10)||day<'2012-01-01'||!/^[A-Z0-9][A-Z0-9&.-]{0,26}$/.test(ticker||'')||!/^\d+(\.\d+)?$/.test(p)||!(+p>0&&Number.isFinite(+p))||!/^\d+$/.test(v)||!(+v>0&&Number.isSafeInteger(+v)))throw Error('Check row '+(i+2)+' for an invalid date, symbol, close or volume.');
  if(!series.has(ticker))series.set(ticker,new Map());
  if(series.get(ticker).has(day))throw Error('Duplicate '+ticker+' on '+day);
  series.get(ticker).set(day,[p,+v]);dates.add(day)
 }
 const days=Array.from(dates).sort(),prices=Object.create(null);
 if(days.length<3||days.at(-1)<'2013-01-03'||series.size>40)throw Error('Choose up to 40 stocks with at least three trading dates from 2013 onward.');
 for(const [ticker,byDay] of series){
  prices[ticker]=days.map((d,i)=>{
   if(!byDay.has(d))throw Error(ticker+' is missing '+d+'. Use the same trading calendar for every symbol.');
   return [i,...byDay.get(d),'']
  })
 }
 return {days,prices,refs:[]}
}
file.onchange=async()=>{
 try{
  const f=file.files[0];if(!f)return;
  if(f.size>25e6)throw Error('Choose a CSV smaller than 25 MB.');
  const history=parseHistory(await f.text());
  document.getElementById('market').textContent=JSON.stringify(history);
  document.getElementById('start').value=history.days.find(x=>x>='2013');
  document.getElementById('end').value=history.days.at(-1);
  document.getElementById('coverage').textContent=Object.keys(history.prices).length+' stocks · '+history.days.length+' sessions · Imported prices';
  const script=document.createElement('script');
  script.src='engine.js';
  script.onload=()=>{document.getElementById('welcome').hidden=true;document.getElementById('app').hidden=false};
  script.onerror=()=>{statusText.textContent='Could not load the engine. Please reload.'};
  document.body.append(script)
 }catch(e){statusText.textContent=e.message;file.value=''}
};
