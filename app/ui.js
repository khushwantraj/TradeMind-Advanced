const $=id=>document.getElementById(id),{days,prices,refs}=JSON.parse($('market').textContent),{actions,meta}=JSON.parse($('ca').textContent);
const symbols=Object.keys(prices).sort(),esc=s=>String(s).replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[x]));
const fmt=(n,d=2)=>n==null||!Number.isFinite(n)?'—':n.toLocaleString('en-IN',{maximumFractionDigits:d,minimumFractionDigits:d}),money=n=>n==null?'—':'₹'+fmt(n),pct=n=>n==null?'—':fmt(100*n)+'%',tone=n=>n<0?'negative':n>0?'positive':'',signed=(n,f=pct)=>'<span class="'+tone(n)+'">'+f(n)+'</span>';
const paths={spark:'M12 1Q13 11 23 12Q13 13 12 23Q11 13 1 12Q11 11 12 1Z',play:'M5 3L21 12L5 21Z',send:'M3 3L22 12L3 21L6 12ZM6 12H21',sliders:'M1 5H7M11 5H23M1 12H15M19 12H23M1 19H5M9 19H23M7 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M15 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0M5 19a2 2 0 1 0 4 0a2 2 0 1 0-4 0',plus:'M12 4V20M4 12H20',trash:'M5 6L6 21H18L19 6M3 6H21M9 6V3H15V6M10 10V17M14 10V17'};
const icon=(name,w=20)=>'<svg viewBox="0 0 24 24" width="'+w+'" height="'+w+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i,el.closest('h2')?25:20));
let stocks=['TCS','INFY'],current=null,tab='Overview',active='half',runs=[],chart=null,dirty=false;
const labels={emaPair:'Two EMAs',recentRsi:'Prior min RSI(14)',distance:'Below high (%)',sma:'Price vs SMA',ema:'Price vs EMA',rsi:'RSI',pair:'Two SMAs',high:'Prior high',low:'Prior low',vol:'Rel. volume',roc:'ROC %',macd:'MACD',upper:'Upper band',lower:'Lower band'};
const opts=(obj,v)=>Object.entries(obj).map(([k,s])=>'<option value="'+k+'" '+(k===v?'selected':'')+'>'+s+'</option>').join('');
const presets={custom:[[rule()],[]],dip:[[rule(),rule('sma','gt',200)],[]],cross:[[rule('pair','up')],[rule('pair','down')]],break:[[rule('high','gt')],[rule('low','lt',10)]],bands:[[rule('lower','lt')],[rule('sma','gt')]],momentum:[[rule('macd','up')],[rule('macd','down')]]};
function addRule(id,r){
 const parent=$(id),box=document.createElement('div');box.className='rule';parent.append(box);
 function paint(x){
 if(x.t==='expression'){
  box.innerHTML='<div class="split"><span>Grouped rule <em></em></span><button title="Remove condition" aria-label="Remove condition">'+icon('trash',16)+'</button></div><textarea aria-label="Grouped rule" rows="5" style="width:100%;font:inherit;resize:vertical"></textarea>';
  const input=box.querySelector('textarea');input.value=x.source;
  box.read=()=>({t:'expression',source:input.value,suggestions:x.suggestions||{}});
  box.querySelector('button').onclick=()=>{box.remove();renumber();changed(true)};
  return
 }
 const {t,op,n,v}=x,threshold=scalar(t)||['pair','emaPair'].includes(t);
 box.innerHTML='<div class="split"><span>'+(id==='rules'?'Condition':'Exit')+' <em></em></span>'+(threshold?'<small>· '+(['pair','emaPair'].includes(t)?'fast':'period')+'</small><input type="number" aria-label="Indicator period" class="period" value="'+n+'">':'')+'<button title="Remove condition" aria-label="Remove condition">'+icon('trash',16)+'</button></div><div class="ruleline"><select aria-label="Indicator" title="'+esc(types[t][2])+'">'+opts(labels,t)+'</select><select aria-label="Comparison">'+opts(relation,op)+'</select>'+(t==='macd'?'<small>Signal</small>':'<input type="number" aria-label="'+(threshold?'Threshold or slow period':'Period')+'" value="'+(threshold?v:n)+'">')+'</div>';
 const [type,rel]=box.querySelectorAll('select'),val=box.querySelector('.ruleline input'),per=box.querySelector('.period');
 box.read=()=>rule(t,rel.value,t==='macd'?0:(per||val).valueAsNumber,threshold?val.valueAsNumber:0);
 type.onchange=()=>{paint(rule(type.value,rel.value));renumber()};
 box.querySelector('button').onclick=()=>{box.remove();renumber();changed(true)}
 }
 paint(r);renumber()
}
function renumber(){for(const id of ['rules','exit'])Array.from($(id).children).forEach((el,i)=>el.querySelector('em').textContent=i+1);$('logic').hidden=$('rules').children.length<2}
function setRules(r,e){for(let [id,list] of [['rules',r],['exit',e]]){$(id).replaceChildren();list.forEach(x=>addRule(id,x))}renumber()}
function chips(){
 $('stocks').replaceChildren();for(let k of stocks){let b=document.createElement('button');b.textContent=k+'  ×';b.onclick=()=>{stocks=stocks.filter(s=>s!==k);chips();changed()};$('stocks').append(b)}
 let b=document.createElement('button');b.innerHTML=icon('plus');b.className='pick';b.title='Select stocks';b.setAttribute('aria-label','Select stocks');b.onclick=picker;$('stocks').append(b)
}
function modal(title,html){$('heading').textContent=title;$('content').innerHTML=html;if(!$('modal').open)$('modal').showModal()}
$('close').onclick=()=>$('modal').close();
function picker(){
 modal('Choose NSE symbols','<input id="search" type="search" placeholder="Search tickers" aria-label="Search tickers"><div class="split"><small id="chosen"></small><button id="done" class="outline">Done</button></div><div class="results" id="picklist"></div><p>Custom basket only. Available dates can include gaps. Daily Nifty 200 membership is incomplete.</p>');
 function draw(){const q=$('search').value.trim().toUpperCase();$('picklist').replaceChildren();$('chosen').textContent=stocks.length+' selected · 40 maximum';
 for(const k of symbols.filter(k=>k.includes(q))){let b=document.createElement('button'),a=prices[k];b.innerHTML='<b>'+esc(k)+'</b><small>'+days[a[0][0]]+' – '+days[a.at(-1)[0]]+'</small>'+(stocks.includes(k)?'✓':'＋');b.onclick=()=>{if(stocks.includes(k))stocks=stocks.filter(v=>v!==k);else if(stocks.length<40)stocks.push(k);chips();draw();changed()};$('picklist').append(b)}
 if(!$('picklist').children.length)$('picklist').textContent='No matching symbol.'}
 $('done').onclick=()=>$('modal').close();$('search').oninput=draw;draw();$('search').focus()
}
const nums=['capital','limit','hold','fee','slip','stop','target','trailing','cap','uncertainty'],strs=['start','end','join','policy','estimator'];
function settings(){
 let c={stocks:[...stocks]};
 for(let k of nums)c[k]=k==='capital'?(/^[\d,]+(\.\d+)?$/.test($(k).value.trim())?Number($(k).value.replaceAll(',','')):NaN):$(k).valueAsNumber;
 for(let k of strs)c[k]=$(k).value;
 for(let k of ['rules','exit'])c[k]=Array.from($(k).children,x=>x.read());
 return c
}
function setConfig(c){
 c={trailing:0,estimator:'legacy',...c};
 stocks=c.stocks.slice();chips();for(let k of [...nums,...strs])$(k).value=c[k];
 $('capital').value=c.capital.toLocaleString('en-IN',{maximumFractionDigits:2});
 $('preset').value='custom';setRules(c.rules,c.exit);$('risk').open=!!(c.exit.length||c.trailing||c.stop||c.target||c.fee||c.slip||c.cap!==100||c.uncertainty!==50);
 changed()
}
const description=c=>c.stocks.join(', ')+' · '+c.start+' to '+c.end+' · '+c.rules.map(formatRule).join(c.join==='all'?' AND ':' OR ')+' · '+c.hold+' sessions · '+policies[c.policy];
function changed(custom=false){if(custom)$('preset').value='custom';dirty=true;$('stale').hidden=!current;$('warn').hidden=true}
$('preset').onchange=()=>{setRules(...presets[$('preset').value]);$('join').value='all';$('risk').open=!!$('exit').children.length;changed()};
$('more').onclick=()=>{addRule('rules',rule('sma','gt',200));changed(true)};
$('exitMore').onclick=()=>{addRule('exit',rule('rsi','gt',70));changed(true)};
document.querySelector('.settings').addEventListener('input',e=>changed(!!e.target.closest('.rule')));
for(let id of ['start','end'])$(id).max=days.at(-1);
function csv(name,rows){
 if(!rows.length)return;
 const q=x=>'"'+String(x??'').replaceAll('"','""')+'"',keys=Object.keys(rows[0]);
 const a=document.createElement('a');a.download='TradeMind-'+name+'.csv';a.href=URL.createObjectURL(new Blob(['\uFEFF'+[keys,...rows.map(r=>keys.map(k=>r[k]))].map(row=>row.map(q).join(',')).join('\r\n')],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500)
}
function tbl(head,rows){return '<div class="scroll"><table><thead><tr>'+head.map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+rows.map(a=>'<tr>'+a.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}
const stat=rows=>'<div class="stats">'+rows.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>';
const tabs=['Overview','Trades','Kelly','Monthly','Compare','Market','Investing','Models'];
const empty='<div class="plot empty"><div><svg viewBox="0 0 96 62" width="90"><path fill="#c6c3ff" d="M3 59V44L29 30V59Z"/><path fill="#a49bff" d="M34 59V29L60 15V59Z"/><path fill="#7e70ff" d="M65 59V15L92 1V45Z"/></svg>Run a backtest to see results</div></div>';
const colors=['#4025ee','#089e96','#96a5bb'];
function drawChart(canvas,series){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 const dpr=devicePixelRatio||1;canvas.width=w*dpr;canvas.height=h*dpr;const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
 const values=series.flatMap(x=>x.curve.map(v=>v.e)),a=Math.min(...values),b=Math.max(...values),pad=(b-a)*.08||a*.02||1;
 const l=w<460?63:83,T=14,B=h-29,W=w-l-14,N=series[0].curve.length;
 const X=i=>l+W*i/(N-1),Y=v=>T+(B-T)*(b+pad-v)/(b-a+pad*2);
 ctx.font='12px Segoe UI, Arial';ctx.textAlign='right';ctx.fillStyle='#5d6b84';
 for(let j=0;j<=5;j++){let y=T+(B-T)*j/5;ctx.strokeStyle='#e0e6f1';ctx.beginPath();ctx.moveTo(l,y);ctx.lineTo(w-8,y);ctx.stroke();let val=b+pad-j*(b-a+2*pad)/5;ctx.fillText('₹'+(val>=1e7?fmt(val/1e7,2)+'Cr':val>=1e5?fmt(val/1e5,2)+'L':fmt(val,0)),l-8,y+4)}
 const ticks=Math.min(N-1,w<460?2:5);
 for(let i=0;i<=ticks;i++){let j=Math.round(i*(N-1)/ticks);ctx.textAlign=i===0?'left':i===ticks?'right':'center';ctx.fillText(series[0].curve[j].date.slice(0,N>130?7:10),X(j),h-5)}
 series.slice().reverse().forEach((s,i)=>{ctx.strokeStyle=colors[series.length-i-1];ctx.lineWidth=i===series.length-1?2.3:1.55;ctx.beginPath();s.curve.forEach((v,j)=>j?ctx.lineTo(X(j),Y(v.e)):ctx.moveTo(X(j),Y(v.e)));ctx.stroke()});
 const tip=$('tip');
 canvas.onpointermove=e=>{const i=Math.min(N-1,Math.max(0,Math.round((e.offsetX-l)/W*(N-1))));tip.textContent=series[0].curve[i].date+'\n'+series.map(s=>policies[s.policy]+'   '+money(s.curve[i].e)).join('\n');tip.hidden=false;tip.style.left=Math.max(0,Math.min(X(i)+8,w-tip.offsetWidth-3))+'px';tip.style.top='0'};
 canvas.onpointerleave=()=>tip.hidden=true
}
function compareTable(rs){
 return tbl(['Sizing','Return','Final equity','CAGR','Drawdown','Sharpe','Trades','Win rate'],rs.map(r=>[policies[r.policy],signed(r.ret),money(r.final),pct(r.cagr),signed(r.draw),fmt(r.sharpe),r.count,pct(r.win)]))
}
function render(){
 document.body.classList.toggle('modelMode',tab==='Models');
 chart?.disconnect();$('tabs').replaceChildren();
 for(const t of tabs){const b=document.createElement('button');b.textContent=t;b.className=tab===t?'active':'';b.onclick=()=>{tab=t;render()};$('tabs').append(b)}
 const c=current?.c,r=current?.results[active],out=$('result'),rs=current?.results;
 const series=[r,rs?.[active==='equal'?'half':'equal'],rs?.hold];
 $('further').replaceChildren();out.innerHTML='';
 if(tab==='Models')return modelPanel();
 if(tab==='Investing')return investmentPanel();
 if(!current&&tab!=='Overview'){out.innerHTML='<div class="pad"><h2>'+tab+'</h2>'+empty+'</div>';return}
 if(tab==='Market'){marketReview();return}
 if(tab==='Overview'){
 const rows=[['Return',r?signed(r.ret):'—','Net change vs starting capital'],['Final equity',r?'₹'+fmt(r.final,0):'—','After liquidation and configured costs'],['Drawdown',r?signed(r.draw):'—','Worst fall from a running peak'],['Trades',r?r.count:'—','Closed positions']];
 out.innerHTML='<div class="metrics">'+rows.map(([t,v,h])=>'<div>'+t+'<span class="hint" title="'+h+'">ⓘ</span><b>'+v+'</b></div>').join('')+'</div><div class="pad"><div class="split charthead"><h2>Portfolio value</h2><div class="legend">'+(r?series.map(s=>policies[s.policy]):['Half Kelly','Equal weight','Buy & hold']).map((n,i)=>'<span><b style="background:'+colors[i]+'"></b>'+n+'</span>').join('')+'</div></div>'+(r?'<div class="plot"><canvas id="plot" aria-label="Equity in rupees over the selected period"></canvas><div id="tip" class="tip" hidden></div></div><p>'+policies[active]+' · '+r.curve[0].date+' to '+r.curve.at(-1).date+' · Historical backtest · '+(c.fee+c.slip)+' bps per side · Dividends excluded</p>':empty)+'</div>';
 if(r){chart=new ResizeObserver(()=>drawChart($('plot'),series));chart.observe($('plot'))}
 }else{
 out.innerHTML='<div class="pad"><div class="split"><h2>'+tab+'</h2><select id="view" aria-label="View sizing">'+opts(Object.fromEntries(modes.slice(0,4).map(k=>[k,policies[k]])),active)+'</select></div><div id="body"></div></div>';
 $('view').onchange=()=>{active=$('view').value;render()};
 const body=$('body');
 if(tab==='Trades'){
 body.innerHTML='<p>Long positions · raw NSE execution closes. Open a date to inspect the exchange report.</p>'+(!r.count?'<p>No completed trades.</p>':tbl(['Stock','Signal','Entry','Exit','Days','Shares','Entry ₹','Exit ₹','Net P&L','Return','Exit reason'],r.trades.map(t=>[esc(t.symbol),t.signal,...[t.entry,t.exit].map(d=>'<a target="_blank" rel="noopener" href="'+refs[days.indexOf(d)][0]+'">'+d+' ↗</a>'),t.sessions,t.shares,t.entryClose,t.exitClose,signed(t.pnl,money),pct(t.returnPct/100),t.reason]))+'<button class="outline" id="log">Export trades</button>');
 if($('log'))$('log').onclick=()=>csv(active+'-trades',r.trades)
 }else if(tab==='Kelly'){
 const x=active==='equal'?rs.half:r;
 const conditional=c.estimator!=='legacy',label=conditional?'Signal Kelly uses net results from the same rules on this basket. The equal-weight reference includes eligible signals Kelly skipped. At least 20 completed reference trades on five exit dates are required. Each stock borrows evidence from other stocks following the same rules. The latest 252 daily returns supply only correlations.':'Original model uses 252 daily stock returns through the signal close.';
 body.innerHTML='<p>'+label+' '+c.uncertainty+'% mean shrinkage · '+c.cap+'% cap per new holding · no leverage.</p>'+compareTable(modes.slice(0,4).map(k=>rs[k]))+'<h3>'+policies[x.policy]+' sizing decisions</h3><p>Targets are fractions of equity at the signal. Orders use whole shares at the next close. Zero means stay in cash for that signal.</p>'+(!x.decisions.length?'<p>No eligible sizing decisions in this window.</p>':conditional?tbl(['Signal','Stock','Closed','Same stock','Last exit','Net mean','Shrunk edge','Full target','Sized target'],x.decisions.map(d=>[d.date,esc(d.symbol),d.closed,d.stockClosed,d.lastExit||'—',pct(d.mean),d.ready?pct(d.edge):'Waiting',pct(d.full),pct(d.target)])):tbl(['Signal','Stock','Base date','Mean / day','Full target','Sized target'],x.decisions.map(d=>[d.date,esc(d.symbol),d.from,pct(d.meanDaily),pct(d.full),pct(d.target)]))+'<button class="outline" id="weights">Export weights</button>');
 if(conditional&&x.decisions.length)body.insertAdjacentHTML('beforeend','<button class="outline" id="signalCsv">Export signal weights</button>');
 if($('signalCsv'))$('signalCsv').onclick=()=>csv(x.policy+'-signal-targets',x.decisions);
 if($('weights'))$('weights').onclick=()=>csv(x.policy+'-targets',x.decisions)
 }else if(tab==='Monthly'){
 const years=[...new Set(Object.keys(r.monthly).map(k=>k.slice(0,4)))];
 body.innerHTML='<p>Compounded monthly change in equity. First and last months can be partial.</p>'+tbl(['Year',...'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')],years.map(y=>[y,...Array.from({length:12},(_,i)=>{const v=r.monthly[y+'-'+String(i+1).padStart(2,'0')];return v==null?'—':'<span style="display:block;padding:6px;border-radius:4px;background:'+(v>0?'#daf6ee':v<0?'#ffe2e3':'#f2f5fb')+'">'+signed(v)+'</span>'})]))
 }else{
 body.innerHTML='<p>Same inputs and dates across sizing methods. Buy &amp; hold uses all selected names at equal initial weights.</p>'+compareTable(Object.values(rs))+'<h3>Holding period analysis</h3><p>Only the maximum duration changes. Exit signals can shorten a trade.</p><button class="outline" id="duration">Compare 5, 10, 20 and 60 sessions</button><div id="periods"></div><h3>Recent strategies</h3>'+historyTable();
 $('duration').onclick=durationTable;
 body.insertAdjacentHTML('afterbegin','<h3>Adaptive Kelly</h3><p>Use three prior years to select the Kelly fraction each January. Compare it with equal weighting at a similar risk target.</p><button id="walkTest" class="outline">Run walk-forward comparison</button><div id="walkResult" aria-live="polite"></div>');
 $('walkTest').onclick=()=>{try{showWalk()}catch(e){$('walkResult').textContent=e.message}};
 if(current.review&&!dirty)showWalk()
 }
 }
 if(!r)return;
 $('further').innerHTML='<section class="panel pad"><div class="split"><h2>Performance details</h2><button id="curve" class="outline">Export equity</button></div><p>'+esc(description({...c,policy:active}))+'</p>'+(!r.count?'<div class="note">No trades executed. Signal Kelly waits for 20 closed reference trades over five exit dates. Check the entry conditions, available history, whole-share budget and Kelly weights.</div>':'')+stat([['Net change',signed(r.final-c.capital,money)],['CAGR',pct(r.cagr)],['Sharpe',fmt(r.sharpe)],['Sortino',fmt(r.sortino)],['Win rate',pct(r.win)],['Profit factor',fmt(r.factor)],['Mean P&L / trade',money(r.expectancy)],['Best trade',money(r.best)],['Worst trade',money(r.worst)],['Avg. sessions',fmt(r.avgHold,1)],['Peak open positions',r.maxOpen],['Costs',money(r.costs)]])+'<p>'+(r.trough?'Deepest decline from '+r.trough.peak+' to '+r.trough.low+'. ':'')+r.signals+' entry signals · '+r.skips+' capacity or budget skips · '+r.zero+' zero targets · '+r.insufficient+' stock sessions lacking history.</p><details><summary>Data checks and adjustments</summary><p>Price returns only. '+(current.uses.length?'NSE adjustments in the input history are shown below.':'No split or bonus factors applied.')+'</p>'+tbl(['Stock','Ex-date','Factor','NSE notice'],current.uses.map(a=>[esc(a.k),a.date,a.factor,'<a target="_blank" rel="noopener" href="'+meta[a.date.slice(0,4)][0]+'">'+esc(a.description)+' ↗</a>']))+'</details></section>';
 $('curve').onclick=()=>csv(active+'-equity',r.curve)
}

