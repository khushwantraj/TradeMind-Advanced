'use strict';
const studyContext=JSON.parse($('context').textContent);
const strategyStudy='<a href="Portfolio/Results/TradeMind-portfolio.html" target="_blank" rel="noopener">Explore investing and trading results ↗</a>';
function marketReview(){
 const rs=current.results,x=rs[active],start=x.curve[0].date,end=x.curve.at(-1).date;
 const levels=studyContext.levels;
 const indexRet=n=>levels[end][n]/levels[start][n]-1;
 const relative=(r,n)=>fmt((r.ret-indexRet(n))*100)+' pp';
 const state=levels[end][2],rows=Object.values(rs).map(r=>[policies[r.policy],pct(r.ret),money(r.final),relative(r,0),relative(r,1)]);
 const buckets={};let prev=days.indexOf(start)-1;
 for(const point of x.curve){
  const name=levels[days[prev++]]?.[2]||'Warmup',b=buckets[name]??={n:0,g:1};
  b.n++;b.g*=1+point.r
 }
 const timing=start+' to '+end+' · '+current.c.stocks.join(', ');
 $('result').innerHTML='<div class="pad"><h2>Market comparison</h2><p>'+esc(timing)+'</p>'+stat([['Nifty 50 TRI',pct(indexRet(0))],['Nifty 200 TRI',pct(indexRet(1))],[policies[active],pct(x.ret)]])+
 '<p>Gaps in percentage points. Both indices reinvest dividends. These strategy returns exclude dividends and include the costs in your settings.</p>'+
 tbl(['Sizing','Return','Balance','vs 50 TRI','vs 200 TRI'],rows)+'<h3>'+policies[active]+' by market regime</h3><p>Final close · '+state+'. Each daily change below uses the preceding close’s regime. Returns compound across all dates in that regime.</p>'+
 tbl(['Nifty 200 TRI regime','Sessions','Compounded return'],Object.entries(buckets).map(([s,b])=>[s,b.n,pct(b.g-1)]))+
 '<p>High volatility takes priority when 21-session volatility exceeds 1.5 times 252-session volatility. An uptrend requires the index above a rising 200-session average. A downtrend requires the reverse. Other sessions are sideways.</p><p>'+strategyStudy+'</p><button id="exportMarket" class="outline">Export benchmark levels</button></div>';
 $('exportMarket').onclick=()=>csv('benchmark-levels',x.curve.map(t=>({date:t.date,equity:t.e,nifty50TRI:levels[t.date][0],nifty200TRI:levels[t.date][1],regimeAtClose:levels[t.date][2]})));
 return timing+'\n'+policies[active]+' '+pct(x.ret)+' · Nifty 50 TRI '+pct(indexRet(0))+' · Nifty 200 TRI '+pct(indexRet(1))+'\nFinal market regime · '+state+'. Indices include dividends. Strategy returns exclude them.'
}
function portfolioAnswer(recent){
 const period=recent?'recent':'test',r=studyContext.portfolios.filter(x=>x.window===period&&x.slip===5);
 return 'Fixed five-rule study on 30 stocks · '+(recent?'2026 through 17 December':'2020–2025')+' · 5 bps slippage per side. This is separate from the builder.\n'+r.map(x=>({equal:'Equal budgets',pooled:'Strategy Kelly',regime:'Regime Kelly'}[x.method])+' + '+(x.stock==='fixed'?'fixed trades':'walk-forward trades')+' · '+pct(x.net)+' return · '+pct(x.drawdown)+' drawdown').join('\n')+'\nOpen the five-strategy portfolio report for daily budgets and both TRI benchmarks.'
}
