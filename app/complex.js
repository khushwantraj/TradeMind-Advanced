// Translate the conditions separately from dates, costs, tickers and position limits.
const complexExample='Test TCS and INFY from 2018 to 2025. Buy when RSI falls below 35 then within 10 sessions RSI crosses above 40 and (price is above the 200-day SMA or volume is above 1.5 times its 20-day average). Exit when RSI is above 70 or price crosses below the 20-day EMA. Hold up to 15 sessions, 5% trailing stop, 11 bps fees and 5 bps slippage. Compare with and without Kelly.';
function comparisonAnswer(res){
 const xs=res.results,plain=xs.equal;
 return ['Historical backtest on NSE closes',strategy(res.c),'Same rules and dates for all sizing methods.',
  'Without Kelly · '+summary(plain),...[xs.quarter,xs.half,xs.full].map(r=>'With Kelly · '+summary(r)+' · '+money(r.final-plain.final)+' vs equal'),
  !plain.count?'No equal-weight trades filled. Check dates, indicators and available history.':!xs.full.count?'Kelly stayed in cash. A zero return here means no trades.':'',
  'Dividends excluded. Fees and slippage apply on each side.'].filter(Boolean).join('\n')
}
const conceptMenu={...menu,recover:rule('rsi','up',14,30),fade:rule('rsi','down',14,70),marketUp:{t:'indexTrend',v:200,n:200,op:'gt'},marketDown:{t:'indexTrend',v:200,n:200,op:'lt'}};
async function conversationalPlan(text,q,base){
 const suggestions={};
 for(let attempt=0;attempt<=4;attempt++){
  const result=complexRequest(text,q,base,suggestions);
  if(!result?.phrase)return result;
  const {phrase,message}=result;
  if(!connected||attempt===4||phrase.length>200||/\d|\b(?:hour|minutes?|weekly|quarterly|monthly|short|opening|open|fundamentals|dividends|earnings|futures|options|sentiment|news|profit|loss)\b/.test(phrase))return message;
  const choices=Object.fromEntries(Object.entries(conceptMenu).map(([k,r])=>[k,conditionText({op:'test',r})]));
  try{
   const resp=await fetch('/chat',{method:'POST',headers:{'Content-Type':'application/json','X-Session':'__SESSION__'},body:JSON.stringify({translate:true,phrase,choices})});
   const k=(await resp.json()).text;
   if(!resp.ok||!Object.hasOwn(conceptMenu,k))return message;
   suggestions[phrase]=conceptMenu[k]
  }catch{return message}
 }
}
function complexRequest(text,q,base,suggestions={}){
 const prior=pendingSetup;
 const advanced=/\b(?:then|followed by|consecutive|trailing stop|trailing loss|times|relative volume|breakdown)\b|\d\s*[×x]|\bema\b.*\bema\b|\b(?:and|or)\s*\(|\band\b.*\bor\b|\bor\b.*\band\b|\bwith and without kelly\b|\b(?:nifty 50|nifty 200) tri (?:above|below)/.test(q);
 const intent=/\b(?:when|if|buy|enter|entry|sell|exit|build|create|test|backtest|draft|strategy|run|trade|require)\b/.test(q);
 const signal=/\b(?:rsi|sma|ema|macd|volume|roc|oversold|overbought|breakout|breakdown|price|bollinger|golden cross|death cross|uptrend|downtrend)\b/.test(q);
 if(!prior?.advanced){
  if(prior?.sequence||/resistance/.test(q)&&/oversold|rsi/.test(q)&&!/within \d+ (?:days|sessions) (?:price|rsi)/.test(q))return null;
  if(!((advanced&&(signal||prior||/trailing stop|buy when|enter when|buy if/.test(q))&&(/trailing stop/.test(q)||intent||prior))||/^(?:complex strategy|advanced strategy)/.test(q)))return null;
  if(!signal&&prior&&!/\d+\s*%.*trailing stop|trailing stop.*\d+/.test(q))return null;
  if(!prior&&/^(?:what|how|explain|why)\b/.test(q))return null
 }
 if(prior?.unfinished&&/^(?:yes|ok|run|confirm|edit in builder)/.test(q))return 'Specify the sequence window first.';
 if(/^(?:yes|ok|okay|confirm|go ahead|run(?: it| draft| the draft)?|test it|backtest it|edit in builder|cancel|no|discard|never mind|show draft|review draft|repeat draft)[.!]?$/.test(q))return null;

 if(prior?.advanced&&/^(?:explain|why|how does|what is)\b/.test(q))return null;
 const d=prior?structuredClone(prior):{c:{...structuredClone(base),stocks:[],rules:[],exit:[],stop:0,target:0,trailing:0,join:'all'},dates:false,duration:false};
 d.advanced=true;
 const c=d.c;
 let s=text.trim().replace(/’/g,"'").replace(/(\d),(?=\d)/g,'$1').replace(/([a-z])\s*,?\s+and then\b/ig,'$1 then').replace(/\s+/g,' ');
 const correction=s.match(/^(?:please )?(?:change|replace|switch|update|make) (?:the )?(?:(entry|exit) )?(?:rsi |threshold |window |period )?(?:from )?(\d+(?:\.\d+)?) (?:to|with) (\d+(?:\.\d+)?)[.!]?$/i);
 if(prior?.advanced&&correction){
  const [,which,from,to]=correction;
  const group=which?.toLowerCase()==='entry'?c.rules:which?c.exit:[...c.rules,...c.exit];
  const matches=group.filter(x=>x.t==='expression').flatMap(x=>[...x.source.matchAll(/\d+(?:\.\d+)?/g)].filter(m=>m[0]===from).map(m=>[x,m.index]));
  if(matches.length!==1)return 'That value needs a unique match. Specify entry or exit, or restate the full condition. The draft is unchanged.';
  const [x,i]=matches[0];
  Object.assign(x,expressionRule(x.source.slice(0,i)+to+x.source.slice(i+from.length),x.suggestions));
  pendingSetup=d;return draftSummary(d)
 }
 if(d.unfinished&&/^within \d+ (?:trading )?(?:sessions?|days?)[.!]?$/i.test(s)){
  s=d.unfinished.replace(/\bthen\b/i,'then '+s.replace(/[.!]$/,''));
 }
 delete d.unfinished;
 function refuse(message){
  blocked=true;
  return message+' No test ran.'+(prior?' Review the existing draft or replace the condition.':'')
 }
 if(/\b(?:short|shorting|options?|futures?|intraday|weekly|hourly|minute|leverage|vwap|atr|adx|supertrend|stochastic|candlestick|open price|next open|fundamental|p\/e|market cap|sensex|all stocks|limit order|market order|pyramiding|partial exit|dividend yield)\b|[<>]=/i.test(s))return refuse('I support long-only daily close signals and next-close trades. This request includes unavailable data or order types.');
 if(/\bnifty\b/i.test(s.replace(/nifty (50|200) tri\s+(?:is\s+)?(?:above|below)/ig,'')))return refuse('I cannot substitute a current index list for historical membership. Specify individual NSE tickers.');
 if(/(?:without|skip|disable|no) (?:a )?(?:stop loss|target|trailing stop)/i.test(s))s=s.replace(/without /ig,'no ');
 const unknown=(s.match(/\b[A-Z][A-Z0-9&-]+\b/g)||[]).filter(k=>!Object.hasOwn(prices,k)&&!('RSI SMA EMA MACD ROC AND OR NOT NSE INR ON BUY SELL TEST BACKTEST HOLD USE BPS SL FROM TO WITH FOR DAYS HDFC BANK ICICI TATA INDIA INFOSYS IF EXIT WHEN ABOVE BELOW THEN TRI NIFTY'.split(' ').includes(k)));
 if(unknown.length)return refuse('Please check '+unknown.join(', ')+'.');
 const names=symbolsIn(s);
 if(names.length)c.stocks=names;
 if(/use selected stocks/i.test(s))c.stocks=base.stocks.slice();
 if(/use builder dates/i.test(s))d.dates=true;
 const meta=parseEdit(s,c,null);
 for(const k of ['capital','policy','estimator','limit','cap','uncertainty'])if(meta.fields.includes(k))c[k]=meta.c[k];
 if(meta.fields.includes('start')&&meta.fields.includes('end')){c.start=meta.c.start;c.end=meta.c.end;d.dates=true}
 let touched=names.length>0||/use (?:selected stocks|builder dates)/i.test(s)||meta.fields.some(k=>['capital','start','end','policy','estimator','limit','cap','uncertainty'].includes(k));
 if(/^\d+(?: (?:sessions?|days?))?$/i.test(s)&&draftQuestions(d)[0]?.[0]==='hold')s='hold '+s;
 const clean=x=>x.trim().replace(/^[.,;:\s]+|[.,;:\s]+$/g,'').replace(/(?:^|\s)(and|or|with|use|for|using|set|add|a|an|at|compare|plus|to)(?=[.,;:\s]*$)/i,'').replace(/[.,;:\s]+$/g,'');
 const strip=(re,fn)=>{s=s.replace(re,(...m)=>{fn(...m);touched=true;return ' '})};
 strip(/\b(?:hold(?:ing)?(?: period)?|exit after|sell after|maximum hold|duration)\s*(?:up to|for|of|to|=|:)?\s*(\d+)\s*(?:trading )?(?:days?|sessions?)?\b/ig,(_,n)=>{c.hold=+n;d.duration=true});
 for(const [k,pat] of [['trailing','trailing (?:stop(?: loss)?|loss)'],['stop','stop[ -]?loss|stop|sl'],['target','profit target|take profit|target'],['fee','fees?|costs?'],['slip','slippage']]){
  const rx=new RegExp('\\b(?:remove|disable|no) (?:the )?(?:'+pat+')\\b|(?:\\b(?:'+pat+')\\s*(?:of|to|at|is|=|:)?\\s*(\\d+(?:\\.\\d+)?)\\s*(%|bps)?|\\b(\\d+(?:\\.\\d+)?)\\s*(%|bps)\\s*(?:'+pat+')\\b)','ig');
  strip(rx,(_,a,b,f,g)=>{c[k]=+(a||f||0)*((b||g)==='%'&&['fee','slip'].includes(k)?100:1)})
 }
 if(/\btrailing\b/i.test(s))return refuse('Specify the trailing stop as a percentage of the highest closing price since entry.');
 s=s.replace(/(?:compare\s+)?(?:with and without|without and with|with|use|using)?\s*(?:full |half |quarter )?kelly\b/ig,' ')
  .replace(/\b(?:from |since |between |in )?20\d\d(?:-\d\d-\d\d)?(?:\s*(?:to|through|until|and|-)\s*20\d\d(?:-\d\d-\d\d)?)?\b/ig,' ')
  .replace(/\b(?:for )?(?:the )?(?:past|last|previous)\s+(?:\d+|ten|five|three|two|one)\s+years?\b/ig,' ')
  .replace(/(?:₹|rs\.?|inr|capital(?: of| to| is)?)\s*\d+(?:\.\d+)?\s*(?:lakhs?|lacs?|crores?|million|k\b)?/ig,' ')
  .replace(/\b(?:and|or|with|use|using|a|an|set|add|the|for|compare|plus)\b(?=[ ,.;]*$)/ig,' ');
 // Remove connectors left after stripping sizing and cost clauses.
 s=s.replace(/(?:\b(?:and|or|with|use|using|a|an|set|add|the|for|compare|plus)\b|[ ,.;])+$/i,'').trim();
 const parts=s.split(/\b(?:sell|exit)(?:\s+(?:when|if|once|on))?\s+/i);
 if(parts.length>2)return refuse('Combine exit conditions using AND or OR after one “exit when”.');
 const entryMark=/\b(?:buy|enter|entry|go long|open a trade|purchase|invest)\s*(?:when|if|once|on|:|only when)?\s+/i;
 const prefix=parts[0].match(entryMark);
 let entry=clean(prefix?parts[0].slice(prefix.index+prefix[0].length):parts[0]);
 let exit=clean(parts[1]||'');
 const append=/^(?:also require|add|and|or|also|plus)\b/i.test(entry);
 const start=entry.search(/\b(?:price|close|stock price|rsi|sma|ema|macd|volume|relative volume|roc|golden cross|death cross|bullish|bearish|uptrend|downtrend|high volume|\d+[ -]day|nifty (?:50|200) tri)\b/i);
 if(!prefix&&start>0&&!/^[ (]*$/.test(entry.slice(0,start))&&!/^(?:not |\d+ (?:sma|ema)|either |both )/i.test(entry)){
  if(/^(?:and|or|add|also|require|change|replace|test|backtest|run|draft|create|build|i want|try|when|if|use|strategy|on|for)\b/i.test(entry))entry=entry.slice(start)
 }
 if(!prefix&&!signal&&start===-1){
  if(!touched&&entry)return refuse('What condition should I use?');
  entry=''
 }

 if(prefix&&/\b(?:rsi|sma|ema|macd|above|below|volume|after|then|before)\b/i.test(parts[0].slice(0,prefix.index)))return refuse('Please put all entry conditions after “buy when”, including earlier events.');
 if(prefix&&!entry||parts.length===2&&!exit)return refuse('Please finish the buy or exit condition.');
 if(!entry&&!exit&&!touched)return refuse('Which rule should I change? Say “buy when …”, “exit when …” or give a holding period.');
 try{
  if(entry){
   if(append&&c.rules.length){
    const prev=c.rules.map(x=>x.t==='expression'?x.source:formatRule(x)).join(c.join==='all'?' and ':' or ');
    entry='('+prev+') '+(/^or\b/i.test(parts[0])?'or':'and')+' ('+entry+')'
   }
   c.rules=[expressionRule(entry,{...(append?c.rules[0]?.suggestions:{}),...suggestions})];c.join='all'
  }
  if(exit)c.exit=[expressionRule(exit,suggestions)]
 }catch(e){
  if(/How soon/.test(e.message)){pendingSetup={...d,unfinished:text};blocked=true;return e.message}
  if(e.phrase)return {phrase:e.phrase,message:refuse(e.message)};
  return refuse(e.message)
 }
 pendingSetup=d;blocked=true;
 return draftSummary(d)
}
