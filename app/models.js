'use strict';
const modelLabels={Selector:'Automatic selector',Factors:'Four factors',Breadth:'Market breadth',Trend:'Market regime switch',Confidence:'Strategy confidence',Conditional:'Confidence by breadth',Combined:'Confidence + vol cap by breadth',Blend:'Blended momentum',Fixed:'Fixed 50/50',Dynamic:'Dynamic split','70+Blend':'70/30 momentum','70+Factors':'70/30 four factors'};
const modelState={basket:'76',slip:5,capital:1000000,rule:'Selector',period:'test'};
const cappedRules={VolBlend:'Blend',VolFactors:'Factors',VolFixed:'Fixed',VolBreadth:'Breadth',VolConfidence:'Confidence',Combined:'Conditional'};
for(const [key,base] of Object.entries(cappedRules))if(key!=='Combined')modelLabels[key]=modelLabels[base]+' + vol cap';
function monthlyPlans(basket,choices,m,f){
 const dataset=basket==='80'?exitData:basket==='76'?wideData:monthlyData;
 const plans={},scores=new Map(),L=studyContext.levels;
 const stats=k=>{if(!scores.has(k))scores.set(k,{wins:1,total:2});return scores.get(k)};
 let previous;
 for(const c of choices){
  const d=c.signal,j=days.indexOf(d),i=j-days.indexOf(m[0].date);
  const members=Object.keys(dataset.targets[d].CoreEqual);
  const above=members.filter(k=>{
   let total=0,scale=1;
   for(let z=j;z>j-200;z--){
    const price=monthlyPrices[k].get(z);
    if(!(price>0&&scale>0))throw Error('Incomplete breadth history '+k+' '+days[z]);
    total+=price/scale;
    scale*=actions[k]?.[days[z]]?.[0]??1
   }
   return monthlyPrices[k].get(j)>total/200
  }).length;
  const breadth=above/members.length,state=Math.sign(breadth-.5);
  const index=z=>L[days[z]][1],avg=sum(days.slice(j-199,j+1).map(d=>L[d][1]))/200;
  const changes=Array.from({length:63},(_,n)=>index(j-62+n)/index(j-63+n)-1);
  const mean=sum(changes)/63,vol=Math.sqrt(252*sum(changes.map(x=>(x-mean)**2))/62);
  if(!(vol>0&&avg>0&&members.length))throw Error('Incomplete monthly data '+d);
  // Only credit a month once its closing balances are observed.
  if(previous){
   const growth=x=>x[i].equity/(previous.i<0?c.capital:x[previous.i].equity)-1;
   const a=growth(m),b=growth(f);
   for(const key of ['all',previous.state]){
    const score=stats(key);score.total++;score.wins+=a===b?.5:+(a>b)
   }
  }
  previous={i,state};
  const score=k=>stats(k).wins/stats(k).total;
  const weights={Blend:1,Factors:0,Fixed:.5,Breadth:(1+state)/2,Trend:+(index(j)>avg),Confidence:score('all'),Conditional:score(state),Dynamic:c.momentumWeight};
  const year=Array.from({length:252},(_,n)=>index(j-251+n)/index(j-252+n)-1);
  const annualMean=sum(year)/252,longVol=Math.sqrt(252*sum(year.map(x=>(x-annualMean)**2))/251);
  if(!(longVol>0))throw Error('Incomplete volatility history '+d);
  const policy=vol>longVol?'Factors':breadth>=.6||breadth<=.4?'Breadth':'Trend';
  weights.Selector=weights[policy];
  Object.assign(c,{policy,longVol,above,count:members.length,breadth,index:index(j),avg,vol,risk:Math.min(1,.15/vol),pooled:score('all'),conditional:score(state)});
  for(const k of Object.keys(modelLabels)){
   if(k.startsWith('70'))continue;
   const base=cappedRules[k];
   (plans[k]??={})[d]={weight:weights[base||k],scale:base?c.risk:1}
  }
 }
 return plans
}
let modelCache;
function compareModels({basket,slip,capital}){
 const options={basket,slip,capital};
 // Reference accounts do not liquidate at the 2025 boundary. Both use identical costs.
 const shadow=rule=>monthlyRun({...options,period:'all',rule,shadow:true},'Equal').curve;
 const a=shadow('Blend'),b=shadow('Factors'),allocation={},choices=[];
 for(let i=0;i<a.length;i++){
  const t=a[i].date;
  if(i&&t.slice(0,7)===a[i-1].date.slice(0,7))continue;
  const signal=days[days.indexOf(t)-1],growth=x=>i>126?x[i-1].equity/x[i-127].equity-1:null;
  const m=growth(a),f=growth(b),part=m===f?.5:m>f?2/3:1/3;
  allocation[signal]=part;choices.push({basket,capital,slip,signal,trade:t,momentumReturn:m,factorReturn:f,momentumWeight:part,factorWeight:1-part});
 }
 const plans=monthlyPlans(basket,choices,a,b);
 const result={choices,plans};
 for(const period of ['test','recent']){
  const run=(rule,sizing)=>monthlyRun({...options,period,rule,allocation,plan:plans[rule]},sizing);
  const core=run('Core','Equal'),lo=core.curve[0].date,hi=core.curve.at(-1).date,L=studyContext.levels;
  const benchmarks=[core.net,...[0,1].map(j=>L[hi][j]/L[lo][j]-1)];
  const models={};
  for(const k of Object.keys(modelLabels)){
   if(basket==='80'&&k.startsWith('70'))continue;
   models[k]=['Equal','Kelly'].map(s=>run(k,s))
  }
  result[period]={lo,hi,benchmarks,models,core};
 }
 return result
}
const modelBench=['Monthly equal weight','Nifty 50 TRI','Nifty 200 TRI'];
function modelPanel(){
 const s=modelState,key=[s.basket,s.capital,s.slip].join('|');
 if(!modelCache||modelCache.key!==key)modelCache={key,...compareModels(s)};
 const data=modelCache,out=$('result');
 if(!data.test.models[s.rule])s.rule='Dynamic';
 const labels=Object.fromEntries(Object.keys(data.test.models).map(k=>[k,modelLabels[k]]));
 const val=(x,b)=>x>Math.max(...b)?'<strong class="modelWin">'+pct(x)+'</strong>':pct(x);
 const rows=Object.keys(labels).map(k=>['<button class="text" data-model="'+k+'">'+labels[k]+'</button>',...['test','recent'].flatMap(p=>data[p].models[k].map(x=>val(x.net,data[p].benchmarks)))]);
 const extra=rows.splice(4),headers=['Model','2020–25<br>Without Kelly','2020–25<br>With Kelly','2026¹<br>Without Kelly','2026¹<br>With Kelly'];
 modelBench.forEach((label,i)=>rows.push([label,...['test','recent'].flatMap(p=>Array(2).fill(pct(data[p].benchmarks[i])))]));
 const {lo,hi,benchmarks,models}=data[s.period],runs=models[s.rule];
 const pp=x=>fmt(x*100)+' pp',mix=data.choices.filter(x=>x.trade>=lo&&x.trade<=hi);
 const plan=data.plans[s.rule];
 const decisions=plan?mix.map(x=>{
  const {weight,scale}=plan[x.signal];
  return {...x,policy:s.rule==='Selector'?x.policy:s.rule,model:s.rule,momentumWeight:weight*scale,factorWeight:(1-weight)*scale,cashTarget:1-scale}
 }):[];
 const detail=({Selector:'Use four factors when 63-session index volatility exceeds 252-session volatility. Otherwise follow breadth at 40% or below and 60% or above. In between, follow the index trend.',Breadth:'Momentum when more than half the eligible stocks are above their 200-session averages. Four factors below half. Equal split on ties.',Trend:'Momentum when Nifty 200 TRI closes above its 200-session average. Four factors otherwise.',Confidence:'Momentum receives its share of prior monthly wins against four factors. Scores start with one win each.',Conditional:'Confidence uses completed months that started in the same breadth category. Scores start with one win each.',Fixed:'Half the budget goes to each strategy every month.',Dynamic:'The leader over the previous 126 sessions gets two thirds next month. Equal sizing and Kelly follow the same signal. Ties and short histories use 50/50.',Blend:'Top ten by average 3-, 6- and 12-month momentum rank.',Factors:'Top ten by momentum, lower volatility, earnings yield and estimated profitability using previously published results.'}[cappedRules[s.rule]||s.rule]||'70% monthly equal weighting plus 30% in the selected strategy. Kelly only sizes the satellite.')+(cappedRules[s.rule]?' Stock targets scale down when annualized 63-session Nifty 200 TRI volatility exceeds 15%.':'');
 out.innerHTML='<div class="pad modelView"><div class="split"><h2>Investment models</h2><button class="outline" id="exportModels">Export comparison</button></div>'+
 '<div class="pair"><label>Research basket<select id="modelBasket">'+opts({'30':'30 · pre-2020 selection','76':'76 · broader basket','80':'80 · includes four departures'},s.basket)+'</select></label><label>Slippage per side<select id="modelSlip">'+opts({0:'0 bps',5:'5 bps',10:'10 bps'},String(s.slip))+'</select></label></div>'+
 '<p>₹10 lakh per period · Cumulative returns after estimated costs. Green beats all three benchmarks for that period.</p>'+
 tbl(headers,rows)+'<details '+(Object.keys(labels).indexOf(s.rule)>3?'open':'')+'><summary>More models · confidence, volatility caps and allocation strategies</summary>'+tbl(headers,extra.concat(rows.slice(3)))+'</details>'+
 '<p>¹ Through 17 December 2026. Stock accounts hold gross dividends separately. TRI reinvests them. '+(s.basket==='30'?'The original selection used data through 2019.':'The broader screen favors surviving stocks.')+'</p>'+
 '<div class="pair"><label>Inspect model<select id="modelRule">'+opts(labels,s.rule)+'</select></label><label>Period<select id="modelPeriod">'+opts({test:'2020–2025',recent:'2026 through 17 Dec'},s.period)+'</select></label></div>'+
 '<p>'+detail+'</p>'+tbl(['Sizing','Balance','Drawdown','vs monthly','vs 50 TRI','vs 200 TRI'],runs.map((r,i)=>[i?'Kelly':'Equal',money(r.final),pct(r.draw),...benchmarks.map(b=>pp(r.net-b))]))+
 '<p>Kelly changed the final balance by '+money(runs[1].final-runs[0].final)+'. Gaps are percentage points. Kelly uses 252 sessions of stock returns and limits each active weight to 20%.</p>'+
 '<button class="outline" id="modelOrders">Export trades</button> <button class="outline" id="modelWeights">Export monthly decisions</button>'+
 (plan?'<details><summary>Monthly decisions · '+mix.length+'</summary>'+tbl(['Trade','Rule','63d vol','252d vol','Breadth','TRI','200-day avg','Momentum','Four factors','Cash target'],decisions.map(x=>[x.trade,modelLabels[x.policy],pct(x.vol),pct(x.longVol),pct(x.breadth),fmt(x.index),fmt(x.avg),pct(x.momentumWeight),pct(x.factorWeight),pct(x.cashTarget)]))+'</details>':'')+'</div>';
 $('modelWeights').hidden=!plan;
 for(const field of ['Basket','Slip','Rule','Period'])$('model'+field).onchange=e=>{s[field.toLowerCase()]=field==='Slip'?+e.target.value:e.target.value;modelPanel()};
 out.querySelectorAll('[data-model]').forEach(el=>el.onclick=()=>{s.rule=el.dataset.model;modelPanel()});
 $('modelOrders').onclick=()=>csv('model-orders',runs.flatMap(x=>x.trades));
 $('modelWeights').onclick=()=>csv('model-decisions',decisions);
 $('exportModels').onclick=()=>csv('models',['test','recent'].flatMap(p=>Object.entries(data[p].models).flatMap(([k,rs])=>rs.map(r=>({basket:s.basket,slip:s.slip,first:data[p].lo,last:data[p].hi,model:k,sizing:r.sizing,net:r.net,final:r.final,drawdown:r.draw,monthly:data[p].benchmarks[0],tri50:data[p].benchmarks[1],tri200:data[p].benchmarks[2]})))));
 return data
}
function modelRequest(q){
 const dynamic=/dynamic (?:allocation|split|kelly|model|investing)|switch between/.test(q),fixed=/50\s*(?:\/|:|-)\s*50|fixed (?:allocation|split|mix)/.test(q);
 const all=/(?:all|three|3|investment) (?:three |3 |investment )?(?:models|strategies)|compare models/.test(q);
 const follow=tab==='Models'&&!/explain|simple words|what is|define|teach/.test(q)&&/kelly|benchmark|drawdown|2026|2020|basket|stocks|slippage|bps|momentum|factors?/.test(q);
 const group=/three (?:strategies|principal|main)|flagship/.test(q);
 const requested=[];
 if(/four[- ]factors?/.test(q)&&!dynamic)requested.push('Factors');
 if(/breadth/.test(q)&&!/confidence/.test(q))requested.push('Breadth');
 if(/regime (?:switch|model|strategy)|market regime.*(?:kelly|compare|backtest)|market regime$|regime switching/.test(q))requested.push('Trend');
 if(/confidence/.test(q))requested.push(/breadth/.test(q)?'Conditional':'Confidence');
 if(/combined model|all three combined|combin.*three strateg|automatic (?:market )?select|auto[- ]?switch|automatic strategy|market selector/.test(q))requested.splice(0,requested.length,/confidence/.test(q)?'Combined':'Selector');
 const cap=/volatility[- ](?:based|adjusted|cap|sizing)|vol cap/.test(q);
 if(cap&&requested.includes('Trend'))return 'The volatility cap is available for breadth, momentum, four factors, confidence and fixed 50/50. The regime switch uses full targets.';
 if(cap&&!requested.length)requested.push(/momentum/.test(q)?'Blend':'Fixed');
 if(cap)for(const [i,k] of requested.entries())requested[i]=Object.keys(cappedRules).find(v=>cappedRules[v]===k)||k;
 const standalone=/standalone|four[- ]factor model|multi[- ]factor model|blended momentum model/.test(q);
 if(!(requested.length||group||dynamic||fixed||all||follow||standalone)||/\b(?:rsi|macd|buy|sell|exit|hold)\b|\d+[- ]month|core[- ]satellite/.test(q))return null;
 const cost=q.match(/(\d+)\s*bps/),basket=q.match(/(\d+)[ -]stocks?/);
 if(cost&&![0,5,10].includes(+cost[1])||basket&&!['30','76','80'].includes(basket[1])||/\b20(?!20|25|26)\d\d\b|₹|lakh|crore/.test(q))return 'Models supports ₹10 lakh, 30, 76 or 80 stocks, 0, 5 or 10 bps and the two displayed periods.';
 const s=modelState;
 if(basket)s.basket=basket[1];if(cost)s.slip=+cost[1];
 if(/2026|recent/.test(q))s.period='recent';else if(/2020/.test(q))s.period='test';
 if(requested.length)s.rule=requested[0];else if(dynamic)s.rule='Dynamic';else if(fixed)s.rule='Fixed';else if(/factor|standalone/.test(q)&&!/momentum/.test(q))s.rule='Factors';else if(/momentum/.test(q))s.rule='Blend';
 tab='Models';const data=render();
 const periods=/both periods|both windows|2020.*2026/.test(q)||!/2026|recent|2020|2025/.test(q)?['test','recent']:[s.period];
 return s.basket+' stocks · ₹10 lakh · '+s.slip+' bps per side · net historical returns\n'+periods.map(p=>{
  const a=data[p],lines=(requested.length?requested:group?['Factors','Breadth','Trend']:all?Object.keys(a.models):[s.rule]).map(k=>modelLabels[k]+' · '+a.models[k].map((x,i)=>(i?'with Kelly ':'without Kelly ')+pct(x.net)+(x.net>Math.max(...a.benchmarks)?' (beat all three)':'')+(/drawdown/.test(q)?' drawdown '+pct(x.draw):'')).join(' · '));
  return a.lo+' to '+a.hi+'\n'+lines.join('\n')+'\n'+modelBench.map((n,i)=>n+' '+pct(a.benchmarks[i])).join(' · ')
 }).join('\n\n')
}
