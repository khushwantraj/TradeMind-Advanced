// Keep proposed inputs separate from the active account until the user accepts them.
let pendingSetup=null;
function draftQuestions(d){
 const a=[];
 if(d.unfinished)return [['window','How many sessions can pass between steps?',['Within 5 sessions','Within 10 sessions','Within 20 sessions']]];
 if(!d.c.stocks.length)a.push(['stocks','Which NSE symbols should I use?',['Use selected stocks']]);
 if(!d.c.rules.length)a.push(['rules','What should trigger a buy?',['RSI below 30','20 day breakout','Golden cross']]);
 if(!d.dates)a.push(['dates','What dates should I test?',['Past 5 years','Past 12 years','Use builder dates']]);
 if(!d.duration)a.push(['hold','How many sessions should I hold at most?',['Hold 5 sessions','Hold 10 sessions','Hold 20 sessions']]);
 return a
}
function draftEntry(d){
 if(!d.sequence)return d.c.rules.map(formatRule).join(d.c.join==='all'?' AND ':' OR ');
 const {look,limit,windowN,trend,direction,breakout,gap}=d.sequence;
 const high='the prior '+windowN+'-session closing high';
 return 'RSI(14) was below '+limit+' at least once in the previous '+look+' sessions. On the signal day, price must close '+(direction==='gt'?'above':'below')+' its '+trend+'-session SMA and '+(breakout?'cross above '+high:'finish at '+high+' or less than '+gap+'% below it')+'.'
}
function draftSummary(d){
 const c=d.c,question=draftQuestions(d)[0];
 const assumptions=Object.entries(Object.assign({},...c.rules.concat(c.exit).map(x=>x.suggestions||{}))).map(([term,r])=>'Proposed interpretation of “'+term+'” → '+conditionText({op:'test',r}));
 return [...assumptions,'Proposed long trade on '+(c.stocks.join(', ')||'stocks to choose')+' · '+(d.dates?c.start+' to '+c.end:'dates to choose'),
 d.sequence?draftEntry(d)+' Buy at the next close.':'Buy at the next close after '+(c.rules.length?draftEntry(d):'an entry rule you choose')+'.',
 'Exit on '+[...c.exit.map(formatRule),c.stop?c.stop+'% stop':'',c.trailing?c.trailing+'% trailing stop':'',c.target?c.target+'% target':'',d.duration?c.hold+' sessions':'a holding limit to choose','test end'].filter(Boolean).join(' or ')+'.',
 money(c.capital)+' · '+policies[c.policy]+' · '+c.fee+' bps fees and '+c.slip+' bps slippage per side.',
 question?question[1]:'Review the draft, describe a change or say “run it”.'+(d.sequence?' “Run near” uses a gap under '+d.sequence.gap+'%. “Run breakout” requires a cross above resistance.':'')].filter(Boolean).join('\n')
}
function draftControls(){
 const el=$('draftActions'),d=pendingSetup;
 el.replaceChildren();el.hidden=!d;
 $('ideas').hidden=!!d;
 if(!d)return;
 const question=draftQuestions(d)[0];
 const choices=question?question[2]:[...(d.sequence?['Run near','Run breakout']:['Run draft']),'Edit in builder'];
 for(const label of [...choices,'Cancel']){
  const b=document.createElement('button');b.type='button';b.className=label.startsWith('Run')?'primary':'outline';b.textContent=label;
  b.onclick=()=>{if(!busy){$('prompt').value=label;$('chat').requestSubmit()}};
  el.append(b)
 }
}
function sequenceRules(d,q){
 const old=d.sequence||{};
 const read=(re,base)=>+(q.match(re)?.[1]??base);
 const look=read(/(?:within|prior|last|previous|past|lookback(?: to| of)?) (?:the )?(\d+) (?:sessions|days)(?! (?:closing )?(?:high|resistance))/,old.look??20);
 const limit=read(/(?:rsi(?: 14)? (?:below|lt|to)|oversold (?:below|at)) (\d+(?:\.\d+)?)/,old.limit??30);
 const windowN=read(/(\d+) (?:days|sessions?) (?:closing )?(?:high|resistance)/,old.windowN??20);
 const trend=read(/(\d+) sma/,read(/sma (\d+)/,old.trend??200));
 const gap=read(/(?:within|near|distance|gap) (?:to )?(\d+(?:\.\d+)?)\s*%/,old.gap??2);
 const breakout=/wait for|confirmed breakout|breaks? above|only (?:on|after)|^breakout|^run breakout/.test(q)?true:/near|within .*%/.test(q)?false:old.breakout??/breakout/.test(q);
 const direction=/bullish|uptrend|above (?:\d+ sma|sma)/.test(q)?'gt':/bearish|downtrend|below (?:\d+ sma|sma)/.test(q)?'lt':old.direction??'lt';
 d.sequence={look,limit,trend,gap,breakout,windowN,direction};
 d.c.rules=[rule('sma',direction,trend),rule('recentRsi','lt',look,limit),breakout?rule('high','up',windowN):rule('distance','lt',windowN,gap)];
 d.c.join='all'
}
function draftRequest(text,q,base){
 const sequence=/resistance/.test(q)&&/oversold|rsi/.test(q);
 const idea=/\b(?:build|draft|create|design|make|plan|develop|help me (?:test|build)|guide me|i want to (?:test|backtest|try))\b/.test(q);
 const custom=/\b(?:rsi|oversold|overbought|sma|ema|macd|breakout|bollinger|golden cross|death cross|dip|dips|pullback|buy when|strategy)\b/.test(q);
 const launch=/\b(?:backtest|test|simulate|run)\b/.test(q);
 const direct=launch&&custom&&(!symbolsIn(text).length||!/\b(?:20\d\d|years?)\b/.test(q)||!/\b(?:hold|holding|exit|sell|duration)\b/.test(q));
 if(!pendingSetup&&!sequence){
  if(/nifty|regime|breadth|factor|strategy.specific|portfolio|walk.forward|selector|compare|ranking|investing|confidence|sizing methods|^(run|test|backtest) (the |my |this )?strategy[.!?]*$/.test(q))return null;
  if(/design.*(?:dips?|pullbacks?)/.test(q)&&connected&&!/rsi|sma|ema|macd|exit|buy when/.test(q))return null;
  if(!(idea&&custom||direct||/^build a strategy/.test(q)))return null
 }
 if(/^(cancel|no|discard|never mind)[.!]?$/.test(q)){pendingSetup=null;blocked=false;return 'Draft discarded. The builder is unchanged.'}
 const fresh=!pendingSetup||/^new strategy\b|^start over\b/.test(q);
 const d=fresh?{c:{...structuredClone(base),stocks:[],rules:[],exit:[],join:'all',stop:0,trailing:0,target:0},dates:false,duration:false}:structuredClone(pendingSetup);
 const c=d.c;
 const reject=message=>{blocked=true;return message+' No test ran.'+(pendingSetup?' Your previous draft is unchanged.':'')};
 if(/nifty|sensex|all stocks/.test(q))return reject('Index membership is incomplete. Choose individual NSE symbols.');
 if(/\bshort(?:ing)?\b|intraday|weekly|options?|futures?|trailing|vwap|supertrend|stochastic|leverage|\batr\b|\badx\b|[<>]=/.test(q))return reject('This draft supports long positions on daily EQ closes. Please remove the unsupported instruction.');
 if(!fresh&&draftQuestions(d)[0]?.[0]==='hold'&&/^\d+(?: (?:days|sessions))?$/.test(q)){
  text='Hold '+parseInt(q,10)+' sessions';q=normalize(text)
 }
 if(!fresh&&/^(?:show|review|repeat)(?: my| the)? (?:draft|rules|strategy)[?.!]*$/.test(q))return draftSummary(d);
 if(!fresh&&/^(?:why|what is|explain|how does)\b/.test(q)){
  const t=Object.keys(types).find(k=>q.includes(k.toLowerCase()));
  return (t?types[t][2]:'Entry rules use closing prices. Orders execute at the next close.')+'\n'+draftSummary(d)
 }
 const confirm=!fresh&&/^(?:yes|ok|okay|confirm|go ahead|run(?: it| near| breakout| draft| the draft)?|test it|backtest it|edit in builder)[.!]?$/.test(q);
 if(confirm){
  if(draftQuestions(d).length)return draftSummary(d);
  if(!d.sequence&&/^run (?:near|breakout)/.test(q))return reject('This draft has no resistance rule. Please review its entry before running.');
  if(d.sequence)sequenceRules(d,q);
  rangeCheck(c);
  if(q==='edit in builder'){
   pendingSetup=null;blocked=false;setConfig(c);tab='Overview';render();document.querySelector('.settings').scrollIntoView({block:'start'});
   return 'Draft loaded in Strategy settings. Edit the inputs there and click Run backtest.\n'+strategy(c)
  }
  // Preserve the previous account and the draft if the history check fails.
  const res=backtest(c);
  pendingSetup=null;blocked=false;setConfig(c);commitRun(res,c);
  return comparisonAnswer(res)
 }
 const unknown=(text.match(/\b[A-Z][A-Z0-9&-]+\b/g)||[]).filter(k=>!Object.hasOwn(prices,k)&&!['RSI','SMA','EMA','MACD','ROC','AND','OR','NSE','INR','ON','BUY','SELL','TEST','BACKTEST','HOLD','USE','BPS','SL','FROM','TO','WITH','FOR','DAYS','HDFC','BANK','ICICI','TATA','INDIA','INFOSYS'].includes(k));
 if(unknown.length)return reject('Check the ticker or instruction “'+unknown.join(', ')+'”.');
 const part=q.split(/\b(?:exit|sell)\b/)[0];
 const seq=sequence||!!d.sequence||(/resistance/.test(q)&&c.rules.some(r=>r.t==='rsi'&&r.op==='lt'));
 if(seq&&!d.sequence){
  const earlier=c.rules.find(r=>r.t==='rsi'),trend=c.rules.find(r=>r.t==='sma');
  if(c.rules.some(r=>!['sma','rsi'].includes(r.t))||earlier&&(earlier.n!==14||earlier.op!=='lt'))return reject('Start a new RSI resistance draft to avoid losing the other filters.');
  d.sequence={limit:earlier?.v,trend:trend?.n,direction:trend?.op}
 }
 if(seq&&(/\brsi (?!14\b)\d+/.test(part)||/same day|simultaneous|macd|ema|volume|bollinger|rsi(?: 14)? above/.test(part)))return reject('This sequence requires a prior RSI(14) low, an SMA trend filter and a later resistance signal.');
 let phrase=text.replace(/\b(?:RSI\s+(?:is\s+)?)?oversold\b/ig,'RSI below 30').replace(/\b(?:RSI\s+(?:is\s+)?)?overbought\b/ig,'RSI above 70');
 if(!seq){
  phrase=phrase.replace(/\b(?:buying |buy )?(?:dips?|pullbacks?)\b/ig,'RSI below 30').replace(/\b(?:an? )?(?:uptrend|bullish trend)\b/ig,'price above 200 day SMA').replace(/\b(?:a )?(?:downtrend|bearish trend)\b/ig,'price below 200 day SMA');
  if(/then|followed by|after .*rsi|resistance|support level/.test(part))return reject('Please specify simultaneous entry conditions or use the RSI then resistance setup.');
 }
 if(!fresh&&!seq&&/^(?:and|also|plus) (?:price|rsi|sma|ema|macd|volume|roc|above|below)\b/.test(q))phrase='Also require '+phrase;
 const e=parseEdit(phrase,c,null);
 if(e.missing.length&&(!seq||e.missing.some(m=>!/^Specify the indicator|^I need the full/.test(m))))return reject(e.missing.join(' '));
 if(!fresh&&!e.fields.length&&!/resistance|use (?:builder dates|selected stocks)|near|breakout|within|lookback|gap |use defaults/.test(q))return reject('Please specify a ticker, date range, buy condition, exit or holding period.');
 if(e.fields.includes('stocks'))c.stocks=e.c.stocks;
 if(e.fields.includes('join'))c.join=e.c.join;
 if(/use selected stocks/.test(q))c.stocks=base.stocks.slice();
 if(/use builder dates/.test(q)){c.start=base.start;c.end=base.end;d.dates=true}
 for(const k of ['start','end','capital','fee','slip','policy','estimator','stop','target','limit','cap','uncertainty','exit'])if(e.fields.includes(k))c[k]=e.c[k];
 if(e.fields.includes('start')&&e.fields.includes('end'))d.dates=true;
 if(e.fields.includes('hold')&&(/hold|exit after|sell after|duration/.test(q)||/^\d+ (days|sessions)\b/.test(q))){c.hold=e.c.hold;d.duration=true}
 if(seq){
  sequenceRules(d,part);
  if(fresh){if(!c.stocks.length)c.stocks=base.stocks.slice();d.duration=true}
 }else if(e.fields.includes('rules')){
  c.rules=e.c.rules.filter((r,i,a)=>i===a.findIndex(t=>JSON.stringify(t)===JSON.stringify(r)));c.join=e.c.join
 }
 if(/use defaults/.test(q)){if(!c.stocks.length)c.stocks=base.stocks.slice();d.duration=true;d.dates=true}
 pendingSetup=d;blocked=true;return draftSummary(d)
}
