'use strict';
const $=id=>document.getElementById(id);
const names={Selector:'Automatic selector',Four:'Four factors',Momentum:'Momentum',Breadth:'Market breadth',Trend:'Market regime',Fixed:'Fixed 50/50',Dynamic:'Dynamic split',Confidence:'Strategy confidence',Conditional:'Confidence by breadth'};
const about={
 Selector:'High volatility favors four factors. Otherwise strong or weak breadth selects the breadth rule, and mixed breadth uses the index trend.',
 Four:'Ranks momentum, low volatility, earnings yield and profitability using available dated filings.',
 Momentum:'Ranks stocks on their 3, 6 and 12 month returns and buys the leading ten.',
 Breadth:'Above 50% participation, the portfolio uses momentum. Below 50%, it uses four factors. Ties split equally.',
 Trend:'Above its 200-session average, the Nifty 200 TRI signals momentum. Otherwise the model uses four factors.',
 Fixed:'The portfolio splits its budget equally between momentum and four factors.',
 Dynamic:'The strategy leading over 126 sessions gets two thirds of the budget. The other gets one third.',
 Confidence:'Each strategy receives a share based on prior monthly wins, starting with one win each.',
 Conditional:'Confidence uses only prior months that started in the same breadth category.'
};
const pct=x=>(100*x).toFixed(2)+'%',cash=x=>(x<0?'−':'')+'₹'+Math.round(Math.abs(x)).toLocaleString('en-IN');
const graph=$('graph'),ctx=graph.getContext('2d');
let data,active;
function draw(){
 if(!active||!graph.clientWidth)return;
 const w=graph.clientWidth,h=graph.clientHeight,dpr=devicePixelRatio||1;
 graph.width=w*dpr;graph.height=h*dpr;ctx.scale(dpr,dpr);
 const values=Object.values(active).flat().map(x=>x[1]),max=Math.max(...values),min=Math.min(...values);
 const lo=Math.floor(min/100000)*100000,hi=Math.ceil(max/100000)*100000;
 const xx=i=>48+(w-59)*i/(active.Equal.length-1),yy=v=>h-29-(v-lo)/(hi-lo)*(h-51);
 ctx.font='12px system-ui';ctx.fillStyle='#52617c';
 for(let i=0;i<=4;i++){
  const v=lo+(hi-lo)*i/4,y=yy(v);
  ctx.fillText((v/100000).toFixed(1)+'L',0,y+4);ctx.fillStyle='#e7ecf5';ctx.fillRect(46,y,w-52,1);ctx.fillStyle='#52617c'
 }
 for(const [i,key] of ['Equal','Kelly'].entries()){
  ctx.beginPath();ctx.lineWidth=2.4;ctx.strokeStyle=i?'#5033df':'#077970';
  active[key].forEach((x,j)=>ctx.lineTo(xx(j),yy(x[1])));ctx.stroke()
 }
 const months=active.Equal.length<=12;
 active.Equal.forEach(([date],i)=>{if(i%(months?3:w<460?24:12)===0)ctx.fillText(months?date.slice(5,7)+'/26':date.slice(0,4),xx(i)-11,h-5)});
 graph.onpointermove=e=>{
  const i=Math.min(active.Equal.length-1,Math.max(0,Math.round((e.offsetX-48)*(active.Equal.length-1)/(w-59))));
  $('point').textContent=active.Equal[i][0]+' · Without '+cash(active.Equal[i][1])+' · With '+cash(active.Kelly[i][1])
 }
}
function update(){
 const [k,p,b,s]=['model','period','basket','slip'].map(id=>$(id).value);
 const {Equal:a,Kelly:z}=data.sets[k][b+'-'+s+'-'+p];
 const gap=z[2]-a[2],bench=['Monthly equal weight','Nifty 50 TRI','Nifty 200 TRI'];
 const rows=[['Without Kelly',a[0]],['With Kelly',z[0]],...bench.map((t,i)=>[t,z[i+3]])];
 const card=(title,num,note)=>'<article><small>'+title+'</small><b>'+num+'</b><p>'+note+'</p></article>';
 $('cards').innerHTML=card('Without Kelly',cash(a[2]),pct(a[1])+' worst drawdown')+card('With Kelly',cash(z[2]),pct(z[1])+' worst drawdown')+card('Difference with Kelly',(gap>0?'+':'')+cash(gap),((z[0]-a[0])*100).toFixed(2)+' percentage points');
 $('comparison').innerHTML=rows.map(([t,x])=>'<div class="row">'+t+'<b>'+pct(x)+'</b></div>').join('');
 const beat=x=>a.slice(3).filter(v=>x>v).length;
 $('verdict').textContent='Benchmarks beaten out of three · Without Kelly '+beat(a[0])+' · With Kelly '+beat(z[0])+'.';
 active=b==='76'&&s==='5'?data.curves[k][p]:null;
 $('legend').hidden=graph.hidden=!active;$('bars').hidden=!!active;
 $('chartTitle').textContent=active?'Month-end balance in ₹ lakh':'Final account balances';
 $('point').textContent=active?'Move across the chart to inspect each date.':'Each account starts with ₹10 lakh.';
 $('bars').innerHTML=rows.slice(0,2).map(([t,x])=>'<div class="row" style="--size:'+100*(1+x)/(1+Math.max(a[0],z[0]))+'%">'+t+'<b>'+cash(1e6*(1+x))+'</b></div>').join('');
 $('method').textContent=about[k.replace('Cap','')]+(k==='TrendCap'?' Exposure halves when the index closes below its trend average.':k.endsWith('Cap')?' When annualized 63-session volatility exceeds 15%, both accounts reduce exposure.':'');
 $('bias').textContent=b==='30'?'The 30-stock cohort was selected before 2020.':'The broader basket favors surviving stocks. '+(b==='80'?'This version includes four additional exits.':'')+' This is a research basket and does not represent the historical Nifty 200 membership.';
 draw()
}
fetch('research.json').then(r=>r.json()).then(d=>{
 data=d;
 for(const k of Object.keys(data.sets))$('model').add(new Option(names[k.replace('Cap','')]+(k.endsWith('Cap')?' + volatility cap':''),k));
 document.querySelectorAll('select').forEach(el=>el.onchange=update);
 const mean=k=>pct(d.frozen.reduce((a,x)=>a+Number(x[k]),0)/d.frozen.length);
 $('frozen').textContent='18 independent monthly tests between January 2020 and April 2022 with 173–185 eligible stocks from dated membership lists. Mean return without Kelly '+mean('equal')+', with Kelly '+mean('kelly')+', monthly equal weighting '+mean('monthly')+', Nifty 50 TRI '+mean('tri50')+' and Nifty 200 TRI '+mean('tri200')+'. Ten months, including March 2020, were excluded due to data issues. These averages do not represent continuous performance.';
 update();window.addEventListener('resize',draw)
}).catch(()=>{$('cards').textContent='Unable to load the historical comparisons. Reload the page using the website link.'});
