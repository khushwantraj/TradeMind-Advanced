const menu={
 rsiBelow30:rule(),rsiAbove70:rule('rsi','gt',14,70),aboveSMA200:rule('sma','gt',200),belowSMA200:rule('sma','lt',200),
 aboveSMA20:rule('sma','gt'),belowSMA20:rule('sma','lt'),aboveEMA20:rule('ema','gt'),belowEMA20:rule('ema','lt'),
 abovePriorHigh20:rule('high','gt'),belowPriorLow10:rule('low','lt',10),fastCrossUp:rule('pair','up'),fastCrossDown:rule('pair','down'),
 belowLowerBand:rule('lower','lt'),aboveUpperBand:rule('upper','gt'),macdCrossUp:rule('macd','up'),macdCrossDown:rule('macd','down'),
 highVolume:rule('vol','gt'),positiveMomentum:rule('roc','gt')
};
async function design(next){
 if(!connected)return 'Open Start TradeMind.cmd to have the local model design a strategy. You can also specify exact rules here.';
 const res=await fetch('/chat',{method:'POST',headers:{'Content-Type':'application/json','X-Session':'__SESSION__'},body:JSON.stringify({draft:true,choices:Object.keys(menu),history:historyLog.slice(-5)})});
 const {text}=await res.json();if(!res.ok||!Array.isArray(text))throw Error('I could not build that draft. Please give me an entry rule.');
 let [entry,filter,exit]=text;
 if(!Object.hasOwn(menu,entry)||!(filter==='none'||Object.hasOwn(menu,filter))||!(exit==='time'||Object.hasOwn(menu,exit)))throw Error('Unsupported draft.');
 const q=historyLog.at(-1).content.toLowerCase();
 // A named setup must include every promised condition, even if the model omitted one.
 if(/\b(?:dips?|pullbacks?|oversold|buy weakness)\b/.test(q)){
  entry='rsiBelow30';filter=/uptrend|rising trend|trend is up|bullish trend/.test(q)?'aboveSMA200':'none';
  exit=/rebound|recover|mean reversion/.test(q)?'aboveSMA20':'time'
 }
 let rules=[menu[entry]];if(filter!=='none'&&entry!==filter&&menu[filter].t!==menu[entry].t)rules.push(menu[filter]);
 next.rules=rules;next.join='all';next.exit=exit!=='time'&&exit!==entry&&exit!==filter?[menu[exit]]:[];
 rangeCheck(next);pendingSetup={c:next,dates:true,duration:true};blocked=true;lastField=null;
 return 'Proposed strategy · review before running\n'+strategy(next)+'\n\n'+rules.map(x=>types[x.t][2]).join(' ')+' These are proposed rules from the supported menu. Other controls retain the displayed settings. Say “run it” to calculate or describe an edit.'
}
let topic='';
function coaching(q,r){
 const simple=/simpler|beginner|plain (?:english|words)|rephrase|more simply|easy words|like i.m|say that again/.test(q);
 const question=/why|explain|meaning|help me understand|how (?:does|do|can|could)|what (?:is|does|are)|tell me|does .*kelly|could i lose|can i lose/.test(q);
 let key=simple&&topic?topic:question?(/(?:cash|uninvested|idle)/.test(q)?'cash':/kelly|limit.*loss|lose half|maximum loss|loss cap/.test(q)?'kelly':/drawdown/.test(q)?'drawdown':/no trades|zero trades|no positions/.test(q)?'zero':''):'';
 topic=key;
 if(!key)return null;
 let facts=r?' In the last '+policies[r.policy]+' test, '+r.count+' positions closed and '+r.zero+' sizing targets were zero.':'';
 if(key==='cash')return (simple?'Keeping cash means you put less money into stocks. You miss some gains if they rise and take less of the fall if they drop. Cash does not guarantee a loss limit.':'The strategy keeps cash between signals. Kelly can also assign a zero weight when the historical returns do not justify adding exposure. Fractional sizing, position caps and whole shares leave additional cash. None of these sets a guaranteed loss limit.')+facts;
 if(key==='kelly')return (simple?'Kelly estimates how much to put into each trade. Half Kelly takes half the suggested new position. It does not cap how much you could lose.':'Signal Kelly learns from closed trades under the same rules, after costs. It waits for 20 completed trades across five exit dates and uses 252 daily returns to measure how stocks move together. The original model uses daily stock returns for its estimates. Half and quarter Kelly scale new target weights, not maximum losses. No allocation guarantees a return or a loss limit.')+facts;
 if(key==='zero')return r?'There were '+r.signals+' entry signals, '+r.zero+' zero targets, '+r.skips+' capacity or whole-share skips and '+r.insufficient+' stock sessions without enough history. Check the Kelly tab for the actual weights.':'Run the strategy first so I can check the signal counts.';
 return 'Drawdown measures how far the portfolio fell from its previous highest value.'+(r?.trough?' The largest decline was '+pct(r.draw)+' from '+r.trough.peak+' to '+r.trough.low+'.':'')
}
