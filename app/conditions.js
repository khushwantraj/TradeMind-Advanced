// A closed rule language. User text is never run as JavaScript.
function parseCondition(raw,suggestions={}){
 if(typeof raw!=='string'||raw.length>1400)throw Error('Shorten this condition to 1,400 characters.');
 let nodes=0;
 const source=normalize(raw.replace(/\bbreaks? (above|below)/ig,'crosses $1').replace(/\b(?:picks up|recovers|bounces|climbs|moves) (?:back )?above/ig,'crosses above').replace(/\b(?:falls|drops) back below/ig,'crosses below').replace(/\b(?:and )?(?:within|over) the next (\d+) (days?|sessions?),? /ig,'within $1 $2 ').replace(/\b(sma|ema|rsi|roc)\s*\((\d+)\)/gi,'$1 $2').replace(/(\d)\s*[x×]\s*/gi,'$1 times '))
  .replace(/\s*(?:,\s*)?(?:and then|followed by|then)\s+/g,' then ')
  .replace(/\b(?:within|in) (?:the )?next (\d+) (?:sessions?|days)\b/g,'within $1 days')
  .replace(/,\s*(?:and |plus )?/g,' and ').replace(/\b(?:plus|along with|as well as)\b/g,'and')
  .replace(/\b(?:either|both|also|the|its|their)\b/g,' ').replace(/\s+/g,' ').trim();
 function parse(s,depth=0){
  if(++nodes>48||depth>14)throw Error('Split the strategy into smaller groups.');
  s=s.trim().replace(/^(?:when|if|once|require|buy when|enter when)\s+/,'').trim();
  let level=0,outer=true;
  const splits=[];
  for(let i=0;i<s.length;i++){
   if(s[i]==='(')level++;
   if(s[i]===')'&&--level<0)throw Error('Check the parentheses.');
   if(level===0&&i<s.length-1)outer=false;
   if(level===0&&s[i]===' '){
    const op=s.slice(i).match(/^ (then|and|or) /);
    if(op)splits.push([i,op[1]])
   }
  }
  if(level)throw Error('Check the parentheses.');
  const child=x=>parse(x,depth+1);
  if(outer&&s.startsWith('('))return child(s.slice(1,-1));
  const then=splits.filter(x=>x[1]==='then').at(-1);
  if(then){
   const rest=s.slice(then[0]+6).trim();
   const m=rest.match(/^within (\d+) (?:days|sessions?)\s+(.+)$/)||rest.match(/^(.+?)\s+within (\d+) (?:days|sessions?)$/);
   if(!m)throw Error('How soon must the next condition occur? For example, say “within 10 sessions”.');
   const first=/^\d+$/.test(m[1]);
   return {op:'then',n:span(+(first?m[1]:m[2])),left:child(s.slice(0,then[0])),right:child(first?m[2]:m[1])}
  }
  for(const op of ['or','and']){
   const hit=splits.find(x=>x[1]===op);
   if(hit)return {op,left:child(s.slice(0,hit[0])),right:child(s.slice(hit[0]+op.length+2))}
  }
  const period=s.match(/^(.+?) for (\d+) (?:consecutive )?(?:days|sessions?)$/);
  if(period)return {op:'streak',n:span(+period[2]),left:child(period[1])};
  if(s.startsWith('not '))return {op:'not',left:child(s.slice(4))};
  return {op:'test',r:atom(s)}
 }
 function span(n){if(!Number.isInteger(n)||n<1||n>500)throw Error('Use 1 to 500 sessions for a time window.');return n}
 function atom(s){
  let v=s.replace(/\b(?:stock price|closing price|close price|stock|close)\b/g,'price')
   .replace(/\b(?:is|was|has|stays|remains|moves|goes|gets|turns|falls|rises|drops|closes|trades|go|rise|fall|back)\b/g,' ')
   .replace(/\b(?:very )?oversold\b/g,'below 30').replace(/\boverbought\b/g,'above 70')
   .replace(/\b(?:breaks? out above|breaks? above)\b/,'crosses above')
   .replace(/\b(?:a|an)\b/g,' ').replace(/\s+/g,' ').trim();
  const presets={'uptrend':'price above 200 sma','bullish trend':'price above 200 sma','downtrend':'price below 200 sma','bearish trend':'price below 200 sma','golden cross':'50 sma crosses above 200 sma','death cross':'50 sma crosses below 200 sma','high volume':'volume above 1.5 times 20 days average','bullish macd crossover':'macd crosses above signal','bearish macd crossover':'macd crosses below signal','buy dips':'rsi below 30'};
  if(Object.hasOwn(presets,v))v=presets[v];
  v=v.replace(/\b(sma|ema) ?(\d+)\b/g,'$2 $1').replace(/\b(\d+) days (sma|ema)\b/g,'$1 $2');
  const op=x=>({'above':'gt','below':'lt','crosses above':'up','crosses below':'down'})[x];
  let m;
  if(m=v.match(/^nifty (50|200) tri (above|below) (\d+) sma$/))return {t:'indexTrend',op:op(m[2]),n:span(+m[3]),v:+m[1]};
  if(m=v.match(/^(rsi|roc)\s*(\d+)? (crosses above|crosses below|above|below) (-?\d+(?:\.\d+)?)%?$/))return rule(m[1],op(m[3]),+(m[2]||types[m[1]][1]),+m[4]);
  if(m=v.match(/^(?:price )?(crosses above|crosses below|above|below) (\d+) (sma|ema)$/))return rule(m[3],op(m[1]),+m[2]);
  if(m=v.match(/^(\d+) (sma|ema) (crosses above|crosses below|above|below) (\d+) \2$/))return rule(m[2]==='ema'?'emaPair':'pair',op(m[3]),+m[1],+m[4]);
  if(m=v.match(/^macd(?: line)? (crosses above|crosses below|above|below)(?: (?:signal|signal line))?$/))return rule('macd',op(m[1]));
  if(m=v.match(/^(?:relative )?volume (above|below) (\d+(?:\.\d+)?)(?: times)?(?: (?:prior )?(?:(\d+) days )?(?:average|avg|normal)(?: volume)?)?$/))return rule('vol',op(m[1]),+(m[3]||20),+m[2]);
  if(m=v.match(/^(?:price )?(crosses above|crosses below|above|below) (?:prior |previous )?(\d+) days (?:closing )?(high|low)$/))return rule(m[3],op(m[1]),+m[2]);
  if(m=v.match(/^(?:price )?(\d+) days (breakout|breakdown)$/))return rule(m[2]==='breakout'?'high':'low',m[2]==='breakout'?'gt':'lt',+m[1]);
  if(m=v.match(/^(?:price )?(crosses above|crosses below|above|below) (upper|lower) (?:bollinger ?(?:band)?|band)$/))return rule(m[2],op(m[1]));
  if(m=v.match(/^(?:price )?(?:near|within) (\d+(?:\.\d+)?)% (?:of |below )?(?:prior )?(\d+) days (?:resistance|high)$/))return rule('distance','lt',+m[2],+m[1]);
  if(Object.hasOwn(suggestions,s))return suggestions[s];
  const err=Error('I could not translate “'+s+'”. Give an indicator, direction and threshold or period.');
  err.phrase=s;throw err
 }
 return parse(source)
}
function conditionText(node){
 const {op,left,right,n,r}=node;
 if(op==='test'){
  const cmp={gt:'above',lt:'below',up:'crosses above',down:'crosses below'}[r.op];
  if(r.t==='indexTrend')return 'Nifty '+r.v+' TRI '+cmp+' '+r.n+' SMA';
  if(['pair','emaPair'].includes(r.t)){const ma=r.t==='pair'?'SMA':'EMA';return r.n+' '+ma+' '+cmp+' '+r.v+' '+ma}
  if(r.t==='vol')return 'volume '+cmp+' '+r.v+'× prior '+r.n+'-session average';
  if(r.t==='high'||r.t==='low')return 'price '+cmp+' prior '+r.n+'-session closing '+r.t;
  if(['sma','ema'].includes(r.t))return 'price '+cmp+' '+r.n+' '+r.t.toUpperCase();
  if(r.t==='distance')return 'less than '+r.v+'% below or at the prior '+r.n+'-session high';
  return formatRule(r)
 }
 const a=conditionText(left);
 if(op==='streak')return '('+a+') for '+n+' consecutive sessions';
 if(op==='not')return 'NOT ('+a+')';
 return '('+a+(op==='then'?' THEN within '+n+' sessions ':' '+op.toUpperCase()+' ')+conditionText(right)+')'
}
function expressionRule(source,suggestions={}){
 const tree=parseCondition(source,suggestions);
 return {t:'expression',source,suggestions,display:conditionText(tree)}

}
// Null means insufficient history. A prior event must strictly precede this session.
function evaluateExpression(data,r){
 const indexed=fn=>data.map((_,i)=>fn(i));
 function series(node){
  const {op,n}=node;
  if(op==='test'){
   if(node.r.t==='indexTrend'){
    const {v,n,op}=node.r;
    const levels=days.map(d=>studyContext.levels[d]?.[v===50?0:1]);
    const trend=sma(levels,n);
    return data.map(([j])=>{
     if(j<n-1)return null;
     if(!Number.isFinite(trend[j]))throw Error('Missing TRI history at '+days[j]);
     return op==='gt'?levels[j]>trend[j]:levels[j]<trend[j]
    })
   }
   const x=evaluate(data,node.r);
   return indexed(i=>x.first>=0&&i>=x.first&&Number.isFinite(x.a[i]-x.b[i])?x.flag[i]:null)
  }
  const a=series(node.left);
  if(op==='not')return a.map(x=>x===null?null:!x);
  if(op==='streak'){
   let count=0,ready=0;
   return a.map(x=>{count=x?count+1:0;ready=x===null?0:ready+1;return ready<n?null:count>=n})
  }
  const b=series(node.right);
  if(op==='then'){
   let last=-Infinity,ready=0;
   return indexed(i=>{
    const result=ready<n||b[i]===null?null:b[i]&&i-last<=n;
    if(a[i])last=i;
    ready=a[i]===null?0:ready+1;
    return result
   })
  }
  return indexed(i=>op==='and'?(a[i]===false||b[i]===false?false:a[i]===null||b[i]===null?null:true):(a[i]||b[i]?true:a[i]===null||b[i]===null?null:false))
 }
 const flags=series(parseCondition(r.source,r.suggestions));
 return {r,flag:flags.map(Boolean),a:flags.map(x=>x===null?NaN:+x),b:flags.map(()=>0),first:flags.findIndex(x=>x!==null)}
}
