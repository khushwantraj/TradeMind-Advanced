const cacheKey='trademind-lab-settings-v1';
let saved=[];
try{saved=JSON.parse(localStorage.getItem(cacheKey)||'[]').slice(0,15)}catch{}
function keep(c){
 saved=[c,...saved.filter(x=>JSON.stringify(c)!==JSON.stringify(x))].slice(0,15);
 try{localStorage.setItem(cacheKey,JSON.stringify(saved))}catch{}
}
function historyTable(){
 return runs.length?tbl(['Run','Dates','Sizing','Hold','Return','Drawdown','Trades'],runs.slice(0,8).map(({c,results},i)=>{
 const r=results[c.policy];return [esc(c.stocks.join(', ')),c.start+' – '+c.end,policies[c.policy],c.hold,signed(r.ret),signed(r.draw),r.count]})):'<p>No tests in this session.</p>'
}
function showHistory(){
 modal('Run history',historyTable()+'<h3>Saved settings</h3><p>Only inputs are saved in this browser. Load a strategy and run it to recalculate.</p>'+saved.map((c,i)=>'<div class="item"><div class="split"><b>'+esc(c.stocks.join(', '))+'</b><button data-load="'+i+'" class="outline">Load settings</button></div><p>'+esc(description(c))+' · ₹'+fmt(c.capital,0)+' · '+(c.fee+c.slip)+' bps per side</p></div>').join(''));
 document.querySelectorAll('[data-load]').forEach(b=>b.onclick=()=>{setConfig(saved[b.dataset.load]);$('modal').close();window.scrollTo(0,0)})
}
function durationTable(){
 const c=current.c,p=prepare(c),rows=[...new Set([5,10,20,60,c.hold])].sort((x,y)=>x-y).map(hold=>{
 const r=simulate({...c,hold},p,active);return [hold,r.count,pct(r.ret),money(r.final),pct(r.draw),fmt(r.avgHold,1)]});
 $('periods').innerHTML=tbl(['Sessions','Trades','Return','Final equity','Drawdown','Avg. hold'],rows);return rows
}
function fail(e){$('warn').textContent=e.message;$('warn').hidden=false}
function run(){
 let c=settings();return commitRun(backtest(c),c)
}
function commitRun(res,c){
 current=res;active=c.policy;tab='Overview';dirty=false;$('stale').hidden=true;$('warn').hidden=true;
 runs.unshift(res);runs=runs.slice(0,8);keep(c);render();return res.results[active]
}
$('run').onclick=async()=>{
 if(pendingSetup){showChat();bubble('assistant','Finish or cancel the draft first.\n'+draftSummary(pendingSetup));return}
 if(tab==='Models'){render();return}
 if(tab==='Investing'){$('investRun').click();return}
 $('run').disabled=true;await new Promise(r=>setTimeout(r,25));
 try{run();if(innerWidth<=880)$('result').scrollIntoView({block:'start'})}catch(e){fail(e);$('warn').scrollIntoView({block:'center'})}finally{$('run').disabled=false}
};
$('saved').onclick=showHistory;
$('lab').onclick=()=>{tab='Overview';render();window.scrollTo(0,0)};
$('methods').onclick=()=>modal('How it works','<h3>What a test means</h3><p>These are modelled trades on recorded prices, not broker fills or predictions. Pick a fixed basket of NSE stocks. There is no historical Nifty 200 test because daily membership is incomplete. Choosing today’s stocks for earlier dates can create survivorship bias.</p><h3>Signal and execution</h3><p>Entry rules apply at each close. A signal sets a rupee budget for the next recorded close. Buy whole shares up to that amount, with no borrowing or shorting. Exits occur at the next close after a stop, target or exit condition, or at the holding limit. Only one position per symbol. Slots and cash from pending sales are available after the sale. The final session closes all positions. A gap can exceed a stop.</p><p>Fees and slippage are separate user inputs charged on entry and exit. The default is zero. There is no liquidity, tax or dividend model. Buy &amp; hold buys an equal budget per stock on the first close, sells on the last, and uses the same costs.</p><h3>Position sizing</h3><p>Equal weight assigns one slot per stock up to the position limit, with alphabetical priority. Signal Kelly uses the net returns of completed equal-weight trades with the same rules and costs, including available pre-test history since 2013. End-of-test liquidations are excluded. After 20 trades on five exit dates, the estimate mixes the stock’s own history with the other stocks using weight n/(n+20) on the stock when peers exist. It applies a quadratic log-growth approximation with 252-session correlations, fixed existing exposures, mean shrinkage and cash and stock caps. The original mode uses 252 daily stock returns directly. When slots are scarce, high full weights get priority and the subset is refitted. Half and quarter Kelly scale new targets. Both models are uncertain. Open the Kelly tab to inspect the estimates.</p><h3>Market records</h3><p>Positive-volume EQ closes span '+days[0]+' through '+days.at(-1)+'. The first year supplies indicator history. Confirmed split and bonus ratios change units on their ex-dates. Fractional entitlements are valued proportionally. Dividends are excluded. Detected gaps, unresolved rights, demergers and certain identity or price jumps interrupt a series. Detection is incomplete. Check sources before interpreting any run.</p><h3>Statistics</h3><p>Drawdown uses daily closing equity and the initial capital. CAGR requires one year. Sharpe and Sortino use daily equity returns, zero cash yield, zero target and 252 sessions per year. Undefined ratios show a dash. Monthly changes include partial months.</p><p><a href="records/TradeMind.html" target="_blank" rel="noopener">Inspect prices and Nifty 200 records ↗</a> · <a href="data/actions.csv" download>Download action register</a></p>');
setRules(...presets.custom);chips();
if(location.hash==='#models')tab='Models';
if(location.hash==='#investing')tab='Investing';
render()
