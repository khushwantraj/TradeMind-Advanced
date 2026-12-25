// Only explicit and supported changes reach the calculator. Model output never supplies prices.
function rule(t='rsi',op='lt',n=types[t][1],v=types[t][3]??0){return {t,op,n,v}}
const aliases={'infosys':'INFY','tata consultancy services':'TCS','hdfc bank':'HDFCBANK','state bank of india':'SBIN','icici bank':'ICICIBANK','reliance industries':'RELIANCE','bharti airtel':'BHARTIARTL','tata steel':'TATASTEEL','axis bank':'AXISBANK','hindustan unilever':'HINDUNILVR','bajaj finance':'BAJFINANCE'};
function symbolsIn(text){
 let s=' '+text+' ';
 for(const [a,b] of Object.entries(aliases))s=s.replace(new RegExp('\\b'+a+'\\b','ig'),b);
 return [...new Set(s.split(/[^a-z0-9&-]+/i).filter(x=>x&&Object.hasOwn(prices,x.toUpperCase())&&(!/^(it|idea|today|policy|power|time|target|sun|page|max|lt|of|all|bank|only|for|and|can|at|cash|stock|first|last|end|is|on|high|low|go|close|rate|five|one|best|stop|hold|next|open|new|long|position|risk|india|more|set|value|market|chart|cost|limit|profit|return|use|above|below|sell|buy|test|yes|no|data|trade|daily|net|money|how|month|year|start|any|each|cap|change|zero|after|before|just|day|price|take|shares|same|add|over|under|now|run|top|future|name|instead|previous|rule|vol|indian|average|red|green|total|gold)$/i.test(x)||x===x.toUpperCase())).map(x=>x.toUpperCase()))]
}
function normalize(text){
 return text.toLowerCase().replace(/[–—]/g,'-').replace(/(\d),(?=\d)/g,'$1').replace(/(\d)\s*[- ](?:trading )?days?\b/g,'$1 days').replace(/\brelative strength index\b/g,'rsi').replace(/\bexponential moving average\b/g,'ema').replace(/\b(?:simple )?moving average\b/g,'sma').replace(/\b(?:is |goes |dips |falls |drops |slips |moves |breaks |stays |rises |gets |closes )+(?=above|below|under|over)/g,'').replace(/less than|lower than|beneath|under|below|<(?!=)/g,'below').replace(/greater than|higher than|above|over\b|>(?!=)/g,'above').replace(/\b(?:its |the |a )+(?=\d|rsi|ema|sma|macd)/g,'').replace(/cross(?:es|ing|ed)?\s*(?:up through|up|above)/g,'crosses above').replace(/cross(?:es|ing|ed)?\s*(?:down through|down|below)/g,'crosses below').replace(/(\d+) days (sma|ema)/g,'$1 $2').replace(/\b(rsi|roc)\s*\((\d+)\)/g,'$1 $2').replace(/\s+/g,' ').trim()
}
function parseSignals(s){
 const out=[],op=d=>d.includes('cross')?(d.includes('below')?'down':'up'):d.includes('below')?'lt':'gt';
 let m=s.match(/(?:sma\s*)?(\d+)\s*(?:sma\s*)?(crosses above|crosses below|above|below)\s*(?:sma\s*)?(\d+)\s*(?:sma)?\b/);
 if(m&&m[0].includes('sma')&&s.includes('sma')&&!/ema/.test(m[0])&&(/sma\s*\d+\s*(?:crosses )?(?:above|below)|\d+\s*sma\s*(?:crosses )?(?:above|below)/.test(m[0]))){out.push(rule('pair',op(m[2]),+m[1],+m[3]));s=s.replace(m[0],' ')}
 for(let a of s.matchAll(/\b(rsi|roc|relative volume|volume)\s*(\d+)?\s*(?:is |goes |falls |drops |hits |of )?((?:crosses )?(?:above|below))\s*(-?\d+(?:\.\d+)?)/g)){
 let t=a[1].includes('volume')?'vol':a[1];out.push(rule(t,op(a[3]),+(a[2]||types[t][1]),+a[4]))}
 for(let a of s.matchAll(/((?:crosses )?(?:above|below))\s*(?:(\d+)\s*(sma|ema)|(sma|ema)\s*\(?(\d+))/g))out.push(rule(a[3]||a[4],op(a[1]),+(a[2]||a[5])));
 for(let a of s.matchAll(/\bmacd\s*(?:line )?((?:crosses )?(?:above|below))/g))out.push(rule('macd',op(a[1])));
 for(let a of s.matchAll(/((?:crosses )?(?:above|below))\s*(?:the )?(lower|upper)\s*(?:bollinger|band)/g))out.push(rule(a[2],op(a[1]),+(s.match(/(\d+) days bollinger/)?.[1]||20)));
 for(let a of s.matchAll(/(\d+) days (?:closing )?(breakout|high|low)/g))out.push(rule(a[2]==='low'?'low':'high',a[2]==='low'?'lt':'gt',+a[1]));
 if(!out.length&&/golden cross|death cross/.test(s))out.push(rule('pair',s.includes('death')?'down':'up',50,200));
 return out
}
const namePolicy=q=>/quarter[- ]?kelly|one fourth kelly/.test(q)?'quarter':/half[- ]?kelly|50% kelly/.test(q)?'half':/full[- ]?kelly/.test(q)?'full':/equal[- ]?(?:weight|allocation)/.test(q)?'equal':null;
function parseEdit(text,base,lastField){
 let q=normalize(text).replaceAll('crossabove','crossover'),c=structuredClone(base),fields=[],missing=[];
 function put(key,v){c[key]=v;fields.push(key)}
 let names=symbolsIn(text);
 if(names.length)put('stocks',/\b(remove|exclude|drop)\b/.test(q)?c.stocks.filter(s=>!names.includes(s)):/\b(add|include|also test)\b/.test(q)?[...new Set([...c.stocks,...names])]:names);
 if(/\b(?:short sell|shorting|go short|sell short|options?|futures?|intraday|trailing stop|vwap|supertrend|atr|stochastic|adx|weekly|minute|leverage|penny stocks|crypto|bitcoin|p\/e|fibonacci|short strategy)\b|[<>]=/.test(q))missing.push('That instruction includes an unsupported instrument, indicator or order type. I can use daily EQ closes, long positions and the rules in Strategy settings.');
 let parts=q.split(/\b(?:exit|sell|close (?:it|the trade|position))\s*(?:when|once|if|at|on)?\s*/);
 let entries=parseSignals(parts[0]),exits=parseSignals(parts.slice(1).join(' '));
 if(entries.length){
  let plus=/\b(?:add|also require|and require|keep .+ and)\b/.test(parts[0]);
  if(plus)entries=[...c.rules,...entries];
  else if(entries.length===1&&/change|instead|replace|make (?:it|rsi)|adjust/.test(q)&&c.rules.some(r=>r.t===entries[0].t))entries=c.rules.map(r=>r.t===entries[0].t?entries[0]:r);
  put('rules',entries);if(!plus||/\bor\b/.test(parts[0]))c.join=/\bor\b/.test(parts[0])?'any':'all'
 }
 if(exits.length)put('exit',exits);
 if(/remove (?:the )?exit|clear exits/.test(q))put('exit',[]);
 if(/remove (?:the )?(?:rsi|sma|ema|macd)/.test(q))put('rules',c.rules.filter(r=>!q.includes(r.t)));
 if(!entries.length&&!exits.length){
  let preset=/mean reversion|bollinger bounce/.test(q)?'bands':/moving average crossover|sma crossover|sma crossabove/.test(q)?'cross':/rsi pullback/.test(q)?'dip':/macd momentum/.test(q)?'momentum':/breakout/.test(q)?'break':null;
  if(preset){let [a,b]=structuredClone(presets[preset]);put('rules',a);put('exit',b)}
  else if(/(?:change|set|make|use|adjust|increase|lower|raise|reduce) (?:the )?rsi(?: threshold)? (?:to )?\d/.test(q)&&c.rules.some(r=>r.t==='rsi')){
   const v=+q.match(/rsi(?: threshold)? (?:to )?(\d+(?:\.\d+)?)/)[1];put('rules',c.rules.map(r=>r.t==='rsi'?{...r,v}:r))
  }else if(/\b(?:ema|sma|rsi|macd|bollinger|roc)\b/.test(q)&&!/^remove/.test(q))missing.push('Specify the indicator direction and level, for example “RSI below 30” or “price above 200 day SMA”.')
 }
 if(parts.length>1&&!exits.length&&/\b(?:rsi|sma|macd|ema|bollinger|roc)\b/.test(parts[1]))missing.push('Please clarify the exit signal.');
 const years=q.match(/\b(?:last|past|previous)\s+(\d+|ten|five|three|two|one)\s+years?/);
 const dates=[...q.matchAll(/\b(20\d\d)(?:-(\d\d)-(\d\d))?\b/g)].map(m=>m[0]);
 if(years){
  let n=+years[1]||({ten:10,five:5,three:3,two:2,one:1})[years[1]];put('end',days.at(-1));put('start',String(+c.end.slice(0,4)-n)+c.end.slice(4))
 }else if(dates.length){
  const start=d=>d.length===4?d+'-01-01':d,end=d=>d.length===4?(d===days.at(-1).slice(0,4)?days.at(-1):d+'-12-31'):d;
  if(dates.length>1){put('start',start(dates[0]));put('end',end(dates[1]))}
  else if(/(?:until|through|till|end(?:ing)?(?: on)?) 20/.test(q))put('end',end(dates[0]));
  else {put('start',start(dates[0]));put('end',/since|from|onwards|today|present/.test(q)?days.at(-1):end(dates[0]))}
 }
 const amt=q.match(/(?:₹|rs\.?|inr|capital(?: of| to| is)?)\s*(\d+(?:\.\d+)?)\s*(lakh[s]?|lac[s]?|crore[s]?|million|k\b)?/)||q.match(/(\d+(?:\.\d+)?)\s*(lakh[s]?|lac[s]?|crore[s]?|million)\b/);
 if(amt)put('capital',+amt[1]*(amt[2]?.startsWith('l')?1e5:amt[2]?.startsWith('c')?1e7:amt[2]==='million'?1e6:amt[2]==='k'?1000:1));
 for(const [k,pat] of Object.entries({stop:'stop[ -]?loss|stop|sl',target:'profit target|target|take profit',limit:'max(?:imum)? (?:open )?positions|position limit',cap:'stock cap|weight cap',fee:'fee[s]?|cost[s]?|brokerage',slip:'slippage',uncertainty:'shrinkage|mean shrink'})){
  let x=q.match(new RegExp('\\b(?:'+pat+')\\s*(?:of|to|at|is|=|:)?\\s*(\\d+(?:\\.\\d+)?)\\s*(%|bps)?'))||q.match(new RegExp('(\\d+(?:\\.\\d+)?)\\s*(%|bps)?\\s*(?:'+pat+')\\b'));
  if(x)put(k,+x[1]*(x[2]==='%'&&['fee','slip'].includes(k)?100:1));
  if(new RegExp('(?:remove|disable|no) (?:the )?(?:'+pat+')\\b').test(q)&&['fee','slip','stop','target'].includes(k))put(k,0)
 }
 const policy=namePolicy(q);if(policy)put('policy',policy);
 if(/\b(?:original|legacy|old) (?:half |full |quarter )?kelly\b/.test(q))put('estimator','legacy');
 if(/\b(?:signal(?:[- ]based)?|strategy[- ]specific) (?:half |full |quarter )?kelly\b/.test(q))put('estimator','signal');
 if(/\bnew strategy\b/.test(q)&&!entries.length)missing.push('Tell me the new entry rule or ask me to design one.');
 if(/\b(?:rsi|ema|sma|macd|roc)\b/.test(parts[0])&&entries.length){
  for(const t of new Set(parts[0].match(/\b(?:rsi|ema|sma|macd|roc)\b/g)))if(!entries.some(r=>r.t===t||t==='sma'&&r.t==='pair'))missing.push('I need the full '+t.toUpperCase()+' rule.');
 }
 const h=q.match(/\b(?:hold(?:ing)?(?: (?:it|them|period|the trade|positions?))?|exit after|sell after|holding period|duration)\s*(?:for|to|of|is|=|:)?\s*(\d+)/)||q.match(/\b(\d+) (?:trading )?(?:days|sessions)\b(?!\s*(?:sma|ema|breakout|high|low|bollinger|rsi))/);
 if(h)put('hold',+h[1]);
 const num=q.match(/^(?:(?:change|make|set|try|use|switch)(?: it| that)?(?: to)?\s+)?(\d+)(?: instead)?[?.!]*$/);
 if(num&&['hold','fee','slip','limit','stop','target','cap','capital','uncertainty'].includes(lastField))put(lastField,+num[1]);
 if(/(?:use|switch to|join with) or\b/.test(q))put('join','any');
 if(/(?:use|switch to|join with) and\b/.test(q))put('join','all');
 return {c,fields,missing}
}

