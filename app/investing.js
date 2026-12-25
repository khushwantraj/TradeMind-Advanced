'use strict';
// Exact dated ranks and optimized weights are computed in Investing/test.py.
// Cash, quantities and fees are replayed here for the selected account size.
const monthlyData=JSON.parse($('monthlyData').textContent);
const investments={'3M':'3-month momentum','6M':'6-month momentum','12M':'12-month momentum',Blend:'Blended momentum',Matched:'Matched momentum',Factors:'Four factors','70+Blend':'70/30 · Momentum','70+Factors':'70/30 · Four factors',Core:'Monthly core',Static:'Buy and hold'};
const wideData=JSON.parse($('wideData').textContent);
const exitData=JSON.parse($('exitData').textContent);
const monthlyPrices=Object.fromEntries(exitData.keys.map(k=>[k,new Map(prices[k].map(([i,p])=>[i,+p]))]));
let investState={basket:'30',rule:'6M',period:'test',capital:1000000,slip:5};
function monthlyRun({basket,rule,period,capital,slip,allocation,shadow,plan},sizing){
 const {keys,dividends,exits,targets}=basket==='80'?exitData:basket==='76'?wideData:monthlyData,lo=days.indexOf(period!=='recent'?'2020-01-01':'2026-01-01'),hi=days.indexOf(period==='test'?'2025-12-31':'2026-12-17');
 const qty=Object.fromEntries(keys.map(k=>[k,0])),fee=.001+(.0000307+.000001+.000000001)*1.18+slip/10000;
 let cash=capital,div=0,cost=0,peak=capital,draw=0,final=capital;
 const trades=[],curve=[];
 const price=(k,i)=>{const x=monthlyPrices[k].get(i);if(!(x>0))throw Error('Missing price for '+k+' '+days[i]);return x};
 for(let i=lo;i<=hi;i++){
  const d=days[i],signal=days[i-1],factor=k=>actions[k]?.[d]?.[0]??1;
  for(const k of keys)if(qty[k]){
   div+=qty[k]*(dividends[d+'|'+k]||0);
   if(!factor(k))throw Error('Unresolved event '+k+' '+d);
   qty[k]*=factor(k)
  }
  let target=null;
  if(i===hi&&!shadow)target={};
  else if(i===lo||(rule!=='Static'&&targets[signal])){
   const t=targets[signal],mix=plan?plan[signal].weight:rule==='Dynamic'?allocation[signal]:rule==='Fixed'?.5:null;
   const w=mix===null?t[rule==='Static'?'CoreEqual':rule+sizing]:Object.fromEntries(keys.map(k=>[k,(plan?plan[signal].scale:1)*(mix*(t['Blend'+sizing][k]||0)+(1-mix)*(t['Factors'+sizing][k]||0))]).filter(([,v])=>v>0));
   const base=cash+sum(keys.filter(k=>qty[k]).map(k=>qty[k]*price(k,i-1)/factor(k)));
   target=Object.fromEntries(Object.entries(w).map(([k,v])=>[k,Math.floor(base*v*factor(k)/price(k,i-1))]))
  }
  if(exits[d]){target??={...qty};for(const k of [exits[d]].flat())target[k]=0}
  if(target){
   const delta=k=>(target[k]||0)-qty[k];
   const trade=(k,q)=>{
    if(!q)return;
    const p=price(k,i),charges=Math.abs(q)*p*(fee+(q>0?.00015:0))+(q<0?15.34:0);
    cash-=q*p+charges;cost+=charges;qty[k]+=q;
    if(cash<-.00001||qty[k]<0)throw Error('Account reconciliation failed');
    trades.push({rule,sizing,signal,date:d,symbol:k,shares:q,price:p,charges})
   };
   for(const k of keys)if(delta(k)<0)trade(k,delta(k));
   const buys=keys.filter(k=>delta(k)>0),total=sum(buys.map(k=>delta(k)*price(k,i)*(1+fee+.00015)));
   const scale=total?Math.min(1,cash/total):0;
   for(const k of buys)trade(k,Math.floor(delta(k)*scale))
  }
  final=cash+div+sum(keys.filter(k=>qty[k]).map(k=>qty[k]*price(k,i)));
  peak=Math.max(peak,final);draw=Math.min(draw,final/peak-1);
  curve.push({date:d,equity:final,cash,dividends:div})
 }
 return {sizing,final,net:final/capital-1,draw,cost,div,trades,curve}
}
function investmentPanel(){
 const s=investState;
 $('result').innerHTML='<div class="pad"><h2>Monthly investing</h2><p>These fixed research baskets are separate from the custom stock builder.</p><label>Research basket<select id="invBasket">'+opts({'30':'Original 30 stocks','76':'Broader 76 stocks'},s.basket)+'</select></label><div class="pair"><label>Selection<select id="invRule">'+opts(investments,s.rule)+'</select></label><label>Period<select id="invPeriod">'+opts({test:'2020–2025',recent:'2026 to 17 Dec'},s.period)+'</select></label></div><div class="pair"><label>Starting capital (₹)<input type="number" min="1" id="invCapital" value="'+s.capital+'"></label><label>Slippage per side (bps)<select id="invSlip">'+opts({0:'0',5:'5',10:'10'},String(s.slip))+'</select></label></div><button class="primary" id="investRun">Run portfolio comparison</button><div id="invOutput" aria-live="polite"></div></div>';
 const update=()=>{
  const cap=$('invCapital').valueAsNumber;
  if(!(cap>=1&&cap<=1e11)){$('invOutput').textContent='Enter starting capital between ₹1 and ₹100 billion.';return}
  Object.assign(s,{basket:$('invBasket').value,rule:$('invRule').value,period:$('invPeriod').value,slip:+$('invSlip').value,capital:cap});
  const rs=['Static','Core'].includes(s.rule)?[monthlyRun(s,'Equal')]:['Equal','Kelly'].map(x=>monthlyRun(s,x));
  const series=rs[0].curve,first=series[0].date,last=series.at(-1).date,L=studyContext.levels;
  const bench=[0,1].map(i=>L[last][i]/L[first][i]-1);
  const core=monthlyRun({...s,rule:'Core'},'Equal');
  const info=s.basket+' stocks · '+investments[s.rule]+' · '+first+' to '+last+' · '+money(cap)+' · '+s.slip+' bps per side';
  const labels=['Nifty 50 TRI','Nifty 200 TRI'];
  const detail={Factors:'Rank momentum, low volatility, earnings yield and profitability on stocks with dated annual filings.',Matched:'Blended momentum on the four-factor eligible subset.',Core:'Rebalance all eligible names equally each month.',Static:'Hold the initial basket subject to corporate-event exits.',Blend:'Average the three momentum ranks.'}[s.rule]||(s.rule.startsWith('70+')?'70% monthly basket core and 30% in the selected top-ten satellite. Kelly sizes the satellite only.':'Buy the top ten by trailing split-adjusted price momentum at each monthly rebalance.');
  $('invOutput').innerHTML='<h3>'+esc(info)+'</h3><p>'+detail+'</p>'+tbl(['Method','Net return','Balance','Drawdown','vs 50 TRI','vs 200 TRI'],rs.map(r=>[r.sizing==='Equal'?'No Kelly':'Kelly',pct(r.net),money(r.final),pct(r.draw),...bench.map(b=>fmt(100*(r.net-b))+' pp')]).concat(bench.map((v,i)=>[labels[i],pct(v),money((1+v)*cap),'—','—','—'])))+
  '<p>Monthly equal weighting across this basket · '+pct(core.net)+' · '+money(core.final)+'.</p>'+ (s.basket==='76'?'<p>Added stocks required continuous history. This can favor survivors. <a href="Broader/Comparison.html" target="_blank" rel="noopener">Compare all broader tests ↗</a></p>':'')+
  '<p>Kelly uses the last 252 sessions and limits each active weight to 20%. Stock accounts include estimated delivery costs and gross dividends held separately. TRI reinvests dividends.</p>'+
  tbl(['Method','Dividends','Costs','Orders'],rs.map(r=>[r.sizing,money(r.div),money(r.cost),r.trades.length]))+
  '<button id="invTrades" class="outline">Export orders</button> <button class="outline" id="invDaily">Export daily balances</button><p>'+strategyStudy+'</p>';
  $('invTrades').onclick=()=>csv('investment-orders',rs.flatMap(r=>r.trades));
  $('invDaily').onclick=()=>csv('investment-equity',series.map((x,i)=>({date:x.date,equal:x.equity,kelly:rs[1]?.curve[i].equity,tri50:L[x.date][0],tri200:L[x.date][1]})));
  return info+'\nMonthly equal weight '+pct(core.net)+'\n'+rs.map(r=>(r.sizing==='Equal'?'Without Kelly':'With Kelly')+' '+pct(r.net)+' · '+money(r.final)+' · drawdown '+pct(r.draw)).join('\n')+'\nNifty 50 TRI '+pct(bench[0])+' · Nifty 200 TRI '+pct(bench[1])+'. Fixed basket, historical comparison after costs.'
 };
 for(const k of ['invBasket','invRule','invPeriod','invSlip','invCapital'])$(k).onchange=update;
 $('investRun').onclick=update;
 return update()
}
function investingRequest(q){
 if(!/momentum|multi[- ]?factor|four[- ]?factor|core[- ]?satellite|70\s*\/\s*30/.test(q)||!/run|test|compare|show|try/.test(q))return null;
 if(/\b(buy|sell|rsi|macd|exit|hold|nifty 200 stocks)\b/.test(q))return null;
 const span=q.match(/\b(3|6|12|three|six|twelve)[ -]months?/);
 const core=/core[- ]?satellite|70\s*\/\s*30/.test(q),factor=/factor/.test(q);
 const rule=core?(factor?'70+Factors':'70+Blend'):factor?'Factors':/matched/.test(q)?'Matched':span?({three:'3',six:'6',twelve:'12'}[span[1]]||span[1])+'M':'Blend';
 const cost=q.match(/(\d+)\s*bps/);
 if((cost&&![0,5,10].includes(+cost[1]))||/\b(?!3\b|6\b|12\b)\d+[ -]months?|\b20(?!20|25|26)\d\d\b|₹|lakh|crore|\bfrom\b/.test(q))return 'Use Investing to set the amount. This study supports 2020–2025 or 2026 through 17 December, 3/6/12-month momentum and 0/5/10 bps slippage.';
 if(/76|broader/.test(q))investState.basket='76';else if(/30 stocks|original basket/.test(q))investState.basket='30';
 investState.rule=rule;investState.period=/2026|recent/.test(q)?'recent':'test';investState.slip=cost?+cost[1]:5;
 tab='Investing';return render()
}
