let historyLog=[],lastField=null,connected=false,busy=false,blocked=false;
const botStatus=async()=>{
 if(location.protocol==='file:'){$('status').textContent='Strategy commands · Open Start TradeMind.cmd for conversational AI';return}
 try{
 const data=await (await fetch('/state')).json();connected=data.ready;$('status').textContent=data.status;
 if(!connected&&data.status.startsWith('Starting'))setTimeout(botStatus,1800)
 }catch{$('status').textContent='Strategy commands only · reconnect the local server'}
};
function showChat(){
 $('chatbody').hidden=false;
 $('assistant').scrollIntoView({block:'nearest'});$('messages').scrollTop=$('messages').scrollHeight
}
function bubble(role,content){
 let el=document.createElement('div');el.className='bubble '+role;el.textContent=content;$('messages').append(el);historyLog.push({role,content});showChat()
}
function summary(r){
 return policies[r.policy]+' · '+r.count+' trades · '+money(r.final)+' ending equity · '+pct(r.ret)+' return · '+pct(r.draw)+' worst drawdown'
}
function strategy(c){
 return description(c)+'\nKelly inputs · '+(c.estimator==='legacy'?'original stock returns':'completed strategy trades')+'\n'+money(c.capital)+' capital · up to '+c.limit+' positions · '+c.cap+'% cap · '+c.uncertainty+'% mean shrinkage · '+c.fee+' bps fees and '+c.slip+' bps slippage per side.\nExit on '+[...c.exit.map(formatRule),c.stop?c.stop+'% stop':'',c.trailing?c.trailing+'% trailing stop':'',c.target?c.target+'% target':'',c.hold+' sessions or test end'].filter(Boolean).join(' or ')+'.'
}
function facts(){
 let s='Builder inputs (not results)\n'+strategy(settings());
 if(current){
  const r=current.results[active];
  s+='\nLast completed test '+(dirty?'(settings changed since)':'')+'\n'+strategy(current.c)+'\n'+Object.values(current.results).map(summary).join('\n')+'\nSelected '+policies[active]+' · Sharpe '+fmt(r.sharpe)+' · win rate '+pct(r.win)+' · costs '+money(r.costs)+' · zero weights '+r.zero;
  if(r.trough)s+='\nPeak '+r.trough.peak+' trough '+r.trough.low;
  if(runs[1])s+='\nPrevious test '+summary(runs[1].results[runs[1].c.policy])
 }else s+='\nNo completed test.';
 return s
}
async function tutor(){
 if(!connected)return 'I can build and run a test from these controls. Open Start TradeMind.cmd for free-form questions and follow-ups. Try “Backtest TCS and INFY since 2020, RSI below 30, hold 10 days with half Kelly”.';
 const res=await fetch('/chat',{method:'POST',headers:{'Content-Type':'application/json','X-Session':'__SESSION__'},body:JSON.stringify({lab:true,history:historyLog.slice(-10),context:facts()})});
 const x=await res.json();if(!res.ok)throw Error(x.error||'Local AI did not respond.');
 return x.text
}
function runAnswer(){
 if(blocked)return 'Your last request needs clarification. Please name the stocks and supported rules to test, or review the builder and click Run backtest.';
 return historicalAnswer(run())
}
function historicalAnswer(r){
 if(current.c.rules.some(x=>x.t==='expression')||current.c.exit.some(x=>x.t==='expression'))return comparisonAnswer(current);
 return 'Historical backtest on NSE closes\n'+strategy(current.c)+'\n\n'+summary(r)+'. '+(r.count?'Average hold '+fmt(r.avgHold,1)+' sessions. Win rate '+pct(r.win)+'.':'No positions were filled. Signal Kelly needs 20 closed reference trades across five exit dates and positive estimated edge. Check the Kelly tab.')+'\nThese are modelled trades. Dividends are excluded.'
}
async function answer(text){
 const q=normalize(text),c=settings(),r=current?.results[active],names=symbolsIn(text);
 if(/frozen selector|selector validation|historical membership test/.test(q)){
  const a=JSON.parse($('frozenStudy').textContent);
  const report=['equal','kelly','monthly','tri50','tri200'].map((key,i)=>['Without Kelly','With Kelly','Monthly equal weight','Nifty 50 TRI','Nifty 200 TRI'][i]+' '+pct(sum(a.map(x=>+x[key]))/a.length));
  return 'Frozen selector v1 · '+a.length+' independent months from January 2020 through April 2022. Arithmetic mean after estimated stock costs. Ten months omitted. Historical only, no forward results yet.\n'+report.join('\n')
 }
 const multi=await conversationalPlan(text,q,c);if(multi)return multi;
 const setup=draftRequest(text,q,c);if(setup)return setup;
 const modelReply=modelRequest(q);if(modelReply)return modelReply;
 const inv=investingRequest(q);if(inv)return inv;
 const execute=/\b(?:backtest|back test|test|run|rerun|retest|test it|simulate|go ahead|yes please|do it|test this)\b/.test(q)||/^(yes|ok|okay|test)[.!]?$/.test(q);
 const question=/^(?:please )?(?:why|what is|what are|what does|how does|how do|explain|tell me about|what's|can you explain|help me understand|describe|teach|define|how would|what did|what was|why did|is it)\b/.test(q);
 if(/(?:five|5)[- ]strateg|strategy[- ]level kelly|regime[- ](?:aware )?kelly portfolio/.test(q)&&!/buy |sell |since |from |hold |backtest.*nifty/.test(q))return portfolioAnswer(/2026|recent/.test(q));
 if(/market regime|market condition/.test(q)&&!execute&&!/compar/.test(q)){
  const requested=q.match(/\d{4}-\d\d-\d\d/)?.[0];
  if(!requested&&/20\d\d|yesterday|today/.test(q))return 'Please give a recorded date as YYYY-MM-DD.';
  const date=requested||days.at(-1),data=studyContext.levels[date];
  return data?date+' · '+data[2]+' · Nifty 200 TRI '+fmt(data[1])+'. Regimes use the 200-session trend and 21 versus 252-session volatility.':'No verified benchmark observation on that date.'
 }
 if(/benchmark|\btri\b|compar.*nifty\s*(?:50|200)/.test(q)&&!/buy |sell |since |from |hold |backtest|test on|all stocks|constituents|\d{4}/.test(q)){
  if(!current||dirty||blocked)return 'Run the strategy in the builder first, then ask me to compare it with the TRI benchmarks.';
  tab='Market';render();return marketReview()
 }
 if(/nifty\s*[- ]?\d+|sensex|whole (?:market|index)|all (?:the )?(?:stocks|shares)/.test(q)){
  blocked=true;return 'I cannot run an index-wide test. Daily Nifty 200 membership is incomplete, and I won’t substitute a current list. You can inspect dated lists in Data & verification. Which individual NSE symbols should I use instead?'
 }
 if(/(?:guarantee|predict|tomorrow|will i earn|buy now|place (?:an? )?order)/.test(q))return 'I can evaluate past rules on recorded closes. I cannot predict future prices, recommend purchases or send orders.';
 if(/(?:close|price|volume|quote)\b/.test(q)&&names.length===1&&!execute&&!/above|below|buy|sell|rule|exit|why/.test(q)){
  let d=q.match(/\b20\d\d-\d\d-\d\d\b/)?.[0],a=prices[names[0]];
  if(!d&&/\d{4}|yesterday|today/.test(q))return 'Please use the precise date in YYYY-MM-DD format.';
  let row=d?a.find(x=>days[x[0]]===d):a.at(-1);
  return row?names[0]+' · '+days[row[0]]+' · NSE EQ close ₹'+row[1]+' · '+fmt(row[2],0)+' shares traded. See Data & verification for the source.':'No EQ close for that symbol on that exact date.'
 }
 if(/what (?:are|is) (?:the |my )?(?:settings|strategy|rules)|show (?:the |my )?(?:settings|rules|strategy)/.test(q))return strategy(c);
 const review=/walk[- ]?forward|adaptive kelly|risk[- ]?(matched|targeted)/.test(q);
 if(review&&!question&&!/\d|buy |sell |since |from |hold |\brsi\b|\bsma\b|\bmacd\b|breakout|bollinger/.test(q)&&!names.length){
  if(blocked)return 'Please confirm your strategy in the builder and run it first.';
  if(!current||dirty)run();
  tab='Compare';render();return showWalk()
 }
 if(review&&question&&!execute)return 'Adaptive Kelly blends recent and long-run net trade results and reduces size in volatile periods. Each January, walk-forward testing picks the fraction with the highest net Sharpe over three prior years. The risk-targeted comparison gives each entry an equal budget adjusted using past volatility. Ask me to run walk-forward validation.';
 const compare=/compar|versus|\bvs\b|difference between/.test(q);
 if(compare&&/previous|last run|earlier|prior (?:one|run)/.test(q)){
  if(!runs[1])return 'Run two strategies in this session to compare them.';
  tab='Compare';render();return runs.slice(0,2).map((x,i)=>(i?'Previous':'Latest')+' · '+description(x.c)+'\n'+summary(x.results[x.c.policy])).join('\n\n')
 }
 if(r&&!execute&&!/change|instead|use |switch|make it|what if|add /.test(q)){
  if(compare&&/holding|duration|periods/.test(q)){
   tab='Compare';render();return 'Holding limit · trades · return · ending equity · drawdown · average hold\n'+durationTable().map(x=>x.join(' · ')).join('\n')
  }
  if(compare&&!/from |since |buy |hold \d|below |above /.test(q)&&!question){
   tab='Compare';render();return 'Same signals and dates for each sizing method. Buy & hold is the passive benchmark.\n'+Object.values(current.results).map(summary).join('\n')
  }
  if(/(?:best|worst|largest|biggest) (?:trade|winner|loss|loser|gain|profit)/.test(q)){
   const high=!/worst|loss|loser/.test(q),x=r.trades.slice().sort((a,b)=>high?b.pnl-a.pnl:a.pnl-b.pnl)[0];
   return x?x.symbol+' · '+x.entry+' to '+x.exit+' · '+money(x.pnl)+' net P&L · '+fmt(x.returnPct)+'% · '+x.reason+'.':'No trades were filled.'
  }
  if(/(?:show|open|list).*(?:trades|positions|trade log|monthly|heatmap|weights|allocation)/.test(q)){
   tab=/monthly|heatmap/.test(q)?'Monthly':/allocation|weights/.test(q)?'Kelly':'Trades';render();return 'I opened '+tab+' for the last completed run.\n'+summary(r)
  }
  if(/(?:when|date|how (?:large|big|deep)|what was).*drawdown|^drawdown/.test(q))return r.trough?'Peak on '+r.trough.peak+' to trough on '+r.trough.low+' · '+pct(r.draw)+' based on daily closing equity.':'No decline from a running peak in this test.';
  if(/summar|how (?:much|many|did)|show results|what (?:was|is) (?:my |the )?(?:return|performance|profit|win rate|sharpe)/.test(q)&&!/\b20\d\d\b|hold|if|why|effect/.test(q))return 'Last completed run · '+summary(r)+'\nNet change '+money(r.final-current.c.capital)+' · Sharpe '+fmt(r.sharpe)+' · win rate '+pct(r.win)+'.'
 }
 const guidance=coaching(q,r);if(guidance)return guidance;
 if(question&&!/change|instead|rerun|switch/.test(q))return tutor();
 const edit=parseEdit(text,c,lastField),next=edit.c;
 const unknown=text.match(/\b[A-Z][A-Z0-9&-]{1,}\b/g)?.filter(x=>!Object.hasOwn(prices,x)&&!['INR','NSE','SMA','RSI','EMA','MACD','ROC','SL','AND','OR','EQ','BPS','MY','AI','USD','ON','OF','THE','FOR','TO','WITH','IT','RUN','BACKTEST','SELL','BUY','FROM','HOLD','DAYS','WHEN','IF','USE','ABOVE','BELOW','INDIA','BANK','HDFC','ICICI','INFOSYS','TATA'].includes(x))||[];
 const symbolPhrase=q.match(/\b(?:backtest|trade|test|buy|switch to|instead use)\s+(?:on |for )?([a-z][a-z0-9&-]*)\b/);
 if(symbolPhrase&&!names.length&&!/^(it|this|that|my|the|a|an|when|if|from|for|since|now|again|using|with|on|and|below|above|our|at|half|quarter|full|equal|rsi|ema|sma|macd|golden|death|price|breakout|momentum|bollinger|mean|dips?|in|during|past|last|strategy|stocks|only|each|all|both)$/.test(symbolPhrase[1]))unknown.push(symbolPhrase[1]);
 const specified=/\b(?:backtest|test|run it|switch|try|use|trade)\s+(?:on |for |with )?[a-z]{2}/.test(q);
 const suspicious=!names.length&&specified&&!/backtest (?:it|this|my|the|a |using|when|from|since|for |with |again)|test (?:it|this|my|the|a |using|when|from|since|for |with |again)|run it|use (?:half|full|quarter|equal)|switch to (?:half|full|quarter|equal)|rsi|ema|sma|macd/.test(q);
 if(unknown.length&& (execute||edit.fields.length)||suspicious&&execute){
  blocked=true;return 'I couldn’t match '+(unknown.length?unknown.join(', '):'the requested symbol')+' to a supported ticker. Use the NSE spelling from the stock picker. I left the settings unchanged.'
 }
 if(edit.missing.length){blocked=true;return edit.missing.join(' ')+' I left the settings unchanged.'}
 if(!edit.fields.includes('rules')&&/\b(?:draft|suggest|design|propose|build|create|invent|devise|develop|come up with|make me|dip[s]?|trend following|trend-following|buy weakness)\b/.test(q)){
  blocked=true;return design(next)
 }
 if(edit.fields.length){
  rangeCheck(next);if(blocked&&!names.length&&!edit.fields.includes('rules'))return 'Please restate the stock symbols or entry rules before continuing.';
  blocked=false;lastField=edit.fields.at(-1);setConfig(next);
  if(execute||((/what if|instead|rerun|try |how about|what happens if/.test(q))&&current)){
   const out=runAnswer();
   if(review){tab='Compare';render();return strategy(current.c)+'\n'+showWalk()}
   return out+(compare?'\n\n'+Object.values(current.results).filter(x=>x.policy!==active).map(summary).join('\n'):'')
  }
  return 'I updated the builder. Review these settings, including any unchanged values.\n'+strategy(next)+'\nSay “run it” or tell me what to change.'
 }
 if(execute&&/^(?:please |can you )?(?:(?:run|test|backtest|retest|rerun|simulate)(?: (?:it|now|again|this|that|the strategy|my strategy|the backtest|a backtest|this strategy|the test))*|yes|yes please|ok|okay|go ahead|do it)[?.!]*$/.test(q))return runAnswer();
 if(execute){blocked=true;return 'I couldn’t translate the whole request into supported rules. Which stock, entry condition and holding period should I use?'}
 return tutor()
}
$('ask').onclick=()=>{showChat();$('prompt').focus()};
$('prompt').onfocus=showChat;
$('clear').onclick=()=>{if(!busy){pendingSetup=null;draftControls();historyLog=[];lastField=null;topic='';blocked=false;$('messages').replaceChildren();$('prompt').focus()}};
for(const suggestion of ['Build a strategy',complexExample,'Bearish trend with RSI oversold then near resistance for the past 12 years','Backtest TCS and INFY from 2020 to 2024 with RSI below 30, hold 10 days and use half Kelly','Compare sizing methods','Explain Kelly in simple words']){
 let b=document.createElement('button');b.textContent=suggestion===complexExample?'Try a multi-step strategy':suggestion.startsWith('Bearish')?'RSI near resistance':suggestion.startsWith('Backtest')?'Test an RSI strategy':suggestion;b.onclick=()=>{$('prompt').value=suggestion;if(suggestion==='Build a strategy')$('chat').requestSubmit();else $('prompt').focus()};$('ideas').append(b)
}
$('chat').onsubmit=async e=>{
 e.preventDefault();const q=$('prompt').value.trim();if(!q||busy)return;
 busy=true;$('send').disabled=true;$('prompt').value='';bubble('user',q);
 const waiting=document.createElement('div');waiting.className='bubble';waiting.textContent='Inder is working…';$('messages').append(waiting);showChat();
 try{const reply=await answer(q);bubble('assistant',reply)}catch(e){blocked=true;bubble('assistant','I stopped here. '+e.message)}finally{waiting.remove();draftControls();busy=false;$('send').disabled=false;if(normalize(q)==='edit in builder'&&!pendingSetup)document.querySelector('.settings').scrollIntoView({block:'start'});else showChat()}
};
botStatus()
if(location.hash==='#inder'){showChat();$('prompt').focus()}

for(const [id,question] of [['askThree','Compare four factors, market breadth and market regime switching for both periods'],['askModels','Compare all investment models for both periods'],['askDynamic','Show dynamic allocation drawdowns for both periods']])$(id).onclick=()=>{if(!busy){$('prompt').value=question;$('chat').requestSubmit()}};
