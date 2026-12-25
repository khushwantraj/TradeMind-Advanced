const $=id=>document.getElementById(id),{days,refs,records,prices}=JSON.parse($('tape').textContent),keys=Object.keys(prices).sort(),maxDate=days.at(-1),f=n=>n.toLocaleString('en-IN'),money=s=>'₹'+s;
$('tape').remove();
let selected='TCS',view=null,cursor=0,chatlog=[],ai=false;
function element(tag,text,cls){let el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el}
function button(text,fn,cls){let b=element('button',text,cls);b.onclick=fn;return b}
function tab(index){if(index)indexShow();$('prices').hidden=index;$('index').hidden=!index;$('toPrice').classList.toggle('on',!index);$('toIndex').classList.toggle('on',index);if(!index&&view)plot()}
$('toPrice').onclick=()=>tab(false);$('toIndex').onclick=()=>tab(true);
function choose(k){focus=k;asof=null;previous='price';
 selected=k;let a=prices[k],d=days[a[0][0]],e=days[a.at(-1)[0]];
 $('stock').textContent=k+'   ▾';$('coverage').textContent='EQ records from '+d+' to '+e;
 for(let id of ['start','end']){$(id).min=d;$(id).max=e}
 $('start').value=days[a[Math.max(0,a.length-252)][0]];$('end').value=e;
}
function list(){
 let q=$('search').value.trim().toUpperCase();
 $('pickerList').replaceChildren();
 for(let k of keys.filter(k=>k.includes(q)).sort((a,b)=>Number(b.startsWith(q))-Number(a.startsWith(q))||a.localeCompare(b))){
 let b=button(k,()=>{$('picker').close();choose(k);refresh()});b.append(element('small',f(prices[k].length)+' observations'));$('pickerList').append(b)}
 if(!$('pickerList').childElementCount)$('pickerList').textContent='Symbol unavailable.'
}
$('stock').onclick=()=>{$('search').value='';list();$('picker').showModal();$('search').focus()};
$('search').oninput=list;$('search').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('pickerList').firstElementChild?.click()}};
for(let dlg of document.querySelectorAll('dialog'))dlg.querySelector('button').onclick=()=>dlg.close();
function table(id,headers,rows){
 let t=$(id);t.replaceChildren();let head=t.createTHead().insertRow();headers.forEach(s=>head.append(element('th',s)));let body=t.createTBody();rows.forEach(row=>line(body,row));return body
}
function line(body,row){let tr=body.insertRow();row.forEach(x=>{let cell=tr.insertCell();if(x instanceof Node)cell.append(x);else cell.textContent=x??'—'})}
function link(txt,url){let a=element('a',txt);a.href=url;a.target='_blank';a.rel='noopener';return a}
__HISTORY_JS__
setupHistory();

let screened=null;
function screenList(){
 if(mode()!=='files'||currentFile().type)throw Error('Choose a month-end report with published closes first.');
 let r=records[+$('month').value];
 let filters=Array.from($('filters').children,b=>b.read());
 if(!filters.length)throw Error('Add at least one condition on the price tab first.');
 let results={},matches=0,available=0,logic=$('join').value;
 for(let [k,p,ser,q,state] of r.rows){
 results[k]='Unavailable';
 if(ser!=='EQ'||state!=='Match'||!prices[k]?.some(row=>days[row[0]]===r.date))continue;
 let v=measure(k,r.date,r.date,filters,logic);
 if(v.unavailable)continue;
 results[k]=v.list.length?'Met':'Did not meet';
 available++;if(v.list.length)matches++
 }
 let note=r.date+' · '+filters.map(formatRule).join(logic==='all'?' AND ':' OR ')+'. '+matches+' of '+available+' eligible securities met the conditions. '+(r.rows.length-available)+' unavailable.';
 screened={date:r.date,results,note};indexShow();return note
}
$('screen').onclick=()=>{try{screenList()}catch(e){$('scanreport').textContent=e.message}};
function indexShow(){
 if(historyView())return;
 let r=records[+$('month').value],q=$('find').value.trim().toUpperCase(),rows=r.rows.filter(x=>x[0].includes(q));
 $('pdf').href=r.source;$('pdf').textContent='Official archive ↗';$('fingerprint').textContent=r.pdf+'   SHA-256  '+r.sha256;
 $('checks').textContent=rows.length+' of '+r.rows.length+' securities shown. '+r.rows.filter(x=>x[4]==='Match').length+' report closes agree with exchange records.';
 let cached=screened?.date===r.date?screened:null;
 $('scanreport').textContent=cached?cached.note:'Use the signal filters on the price tab, then check this report date. Only securities with enough contiguous EQ data can be evaluated.';
 table('rows',['Symbol','Signal check','Report close','Series','Exchange close','Status','Daily report'],rows.map(([k,p,ser,val,status])=>[k,cached?cached.results[k]:'—',money(p.toFixed(2)),ser,val?money(val):'—',status,link('NSE ↗',refs[days.indexOf(r.date)][0])]))
}
$('find').oninput=indexShow;$('month').onchange=indexShow;
$('indexcsv').onclick=()=>{if(exportHistory())return;let r=records[+$('month').value];csv('Nifty200-'+r.date,[['date','symbol','report_close','series','exchange_close','status','archive','file','sha256'],...r.rows.map(v=>[r.date,...v,r.source,r.pdf,r.sha256])])};
function rulesChanged(){$('empty').hidden=!!$('filters').childElementCount;$('join').hidden=$('filters').childElementCount<2}
function addRule(t='sma',op='gt',n=types[t][1],v=types[t][3]){
 let box=element('div',undefined,'rule');$('filters').append(box);
 function populate(){
 let type=element('select');type.ariaLabel='Indicator';Object.keys(types).forEach(k=>type.add(new Option(types[k][0],k)));type.value=t;
 let remove=button('×',()=>{box.remove();rulesChanged();refresh()},'text');remove.ariaLabel='Remove filter';
 let head=element('div',undefined,'flex');type.style.flex=1;head.append(type,remove);
 let input=element('div',undefined,'two');
 function num(label,x,cls){let l=element('label',label),b=element('input');b.type='number';b.step='any';b.required=true;b.value=x;b.className=cls;l.append(b);input.append(l)}
 if(t!=='macd')num(t==='pair'?'Fast period':'Sessions',n,'n');
 let rel=element('select');rel.ariaLabel='Comparison';Object.entries(relation).forEach(([k,text])=>rel.add(new Option(text,k)));rel.value=op;
 let ll=element('label','Condition');ll.append(rel);input.append(ll);
 if(scalar(t)||t==='pair')num(t==='pair'?'Slow period':t==='roc'?'Change (%)':t==='vol'?'Multiple':'Threshold',v,'v');
 box.replaceChildren(head,input,element('small',types[t][2]));
 type.onchange=()=>{t=type.value;n=types[t][1];v=types[t][3];op=rel.value;populate()};
 box.read=()=>{for(let b of box.querySelectorAll('input'))if(!b.checkValidity())throw Error('Enter each filter value.');return {t,op:rel.value,n:+(box.querySelector('.n')?.value||0),v:+(box.querySelector('.v')?.value||0)}}
 }
 populate();rulesChanged()
}
function clearRules(){screened=null;$('filters').replaceChildren();$('join').value='all';rulesChanged()}
$('add').onclick=()=>{addRule();pending()};
function pending(){screened=null;$('msg').textContent='Check history to apply your edits.'}
document.querySelector('aside').oninput=pending;
$('reset').onclick=()=>{clearRules();choose('TCS');refresh()};
function measure(k,from,to,filters,logic){
 let tape=prices[k],a=tape.filter(x=>days[x[0]]<=to),entries=[],breaks=0,gaps=0;
 let start=0;
 for(let i=1;i<=a.length;i++){
 let pre=a[i-1],x=a[i];
 if(x&&x[0]===pre[0]+1&&(!x[3]||!pre[3]||x[3]===pre[3])&&Math.abs(+x[1]/+pre[1]-1)<=.25)continue;
 if(days[pre[0]]>=from){
 let part=a.slice(start,i),rules=filters.map(r=>evaluate(part.map(v=>[v[0],Number(v[1]),v[2]]),r));
 part.forEach(([j,p,vol,isin],l)=>{
 if(days[j]<from)return;
 let valid=rules.every(o=>o.first>=0&&l>=o.first&&Number.isFinite(o.a[l]-o.b[l])&&(!['up','down'].includes(o.r.op)||Number.isFinite(o.a[l-1]-o.b[l-1])));
 let match=valid&&rules[logic==='all'?'every':'some'](o=>o.flag[l]);
 entries.push({j,p,vol,isin,match,valid,restart:l===0,vals:rules.map(o=>[o.a[l],o.b[l]])})
 })
 }
 if(x&&days[x[0]]>=from&&days[pre[0]]>=from){breaks++;gaps+=x[0]-pre[0]-1}
 start=i
 }
 if(!entries.length)throw Error('There are no recorded EQ closes for this period.');
 return {k,entries,filters,logic,breaks,gaps,list:entries.filter(x=>x.match).reverse(),unavailable:entries.filter(x=>!x.valid).length}
}
function refresh(){screened=null;
 try{
 let from=$('start').value,to=$('end').value;
 if(!from||!to||from>to||!$('start').checkValidity()||!$('end').checkValidity())throw Error('Choose an ordered range within this symbol’s coverage.');
 let filters=Array.from($('filters').children,b=>b.read());
 let v=measure(selected,from,to,filters,$('join').value);
 $('msg').textContent='';view=v;document.querySelector('main').hidden=false;
 let {k,entries:a,list,breaks,gaps}=v,last=a.at(-1),counts=filters.length;
 $('title').textContent=k;$('range').textContent=days[a[0].j]+'  –  '+days[last.j]+'     ·     NSE EQ';
 let stats=[['Last close',money(last.p),days[last.j]],['Last volume',f(last.vol),'Shares traded'],['Recorded sessions',f(a.length),gaps+' internal missing EQ dates'],counts?['Matched sessions',f(list.length),v.unavailable+' unavailable']:['Highest close',money(a.reduce((p,y)=>+p>+y.p?p:y.p,a[0].p)),'In selected dates']];
 $('stats').replaceChildren(...stats.map(([name,note,hint])=>{let b=element('div',undefined,'panel');b.append(element('small',name),element('b',note),element('small',hint));return b}));
 let notes=[];if(breaks)notes.push(breaks+' breaks in the selected series. Lines and indicators restart after a missing EQ date, ISIN change or price move above 25%.');
 if(counts&&v.unavailable)notes.push('Sessions with insufficient history are excluded from signal counts.');
 if(from!==days[a[0].j]||to!==days[last.j])notes.push('The dates above show the first and last available observations within your requested range.');
 $('notice').textContent=notes.join(' ');$('notice').hidden=!notes.length;
 $('legend').hidden=!counts;$('logtitle').textContent=counts?'Matching sessions':'Session records';
 $('slider').max=a.length-1;$('slider').value=a.length-1;
 $('count').textContent=counts?filters.map(formatRule).join(v.logic==='all'?' AND ':' OR '):f(list.length)+' rows';
 table('log',['Date','Close (₹)','Volume',...filters.map(r=>types[r.t][0]+' · values'),'File'],[]);
 cursor=0;more();plot();return true
 }catch(e){view=null;document.querySelector('main').hidden=true;$('msg').textContent=e.message;return false}
}
$('run').onclick=refresh;
const valText=x=>Number.isFinite(x)?x.toFixed(4):'—';
function more(){
 let {entries,list}=view,body=$('log').tBodies[0];
 for(let x of list.slice(cursor,cursor+60)){
 line(body,[button(days[x.j],()=>{inspect(entries.indexOf(x));$('plot').scrollIntoView({block:'center'})},'text'),x.p,f(x.vol),...x.vals.map(v=>v.map(valText).join(' vs ')),link('NSE ↗',refs[x.j][0])]);
 }
 cursor+=60;$('more').hidden=cursor>=list.length;if(!list.length)line(body,['No matching sessions'])
}
$('more').onclick=more;
function csv(filename,rows){
 const esc=x=>'"'+String(x??'').replaceAll('"','""')+'"';
 let a=element('a');a.download=filename+'.csv';a.href=URL.createObjectURL(new Blob([rows.map(r=>r.map(esc).join(',')).join('\r\n')],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('export').onclick=()=>{let {k,list,filters}=view;csv(k+'-EQ',[['session','symbol','close_INR','volume','ISIN',...filters.flatMap(r=>[formatRule(r)+' value','reference']),'source','sha256'],...list.map(x=>[days[x.j],k,x.p,x.vol,x.isin,...x.vals.flat(),...refs[x.j]])])};

let inspect=()=>{};
function plot(){
 if(!view||$('prices').hidden)return;
 let a=view.entries,g=$('plot'),width=Math.max(280,g.clientWidth),height=267,left=68,right=width-12;
 let ys=a.map(x=>+x.p),lo=Math.min(...ys),hi=Math.max(...ys),span=hi-lo||1;
 let X=i=>left+(right-left)*(a.length===1?.5:i/(a.length-1)),Y=v=>height-36-((v-lo)/span)*(height-60);
 let s='';let lab=(x,y,t,anchor='end')=>'<text fill="#5b7185" font-size="11" text-anchor="'+anchor+'" x="'+x+'" y="'+y+'">'+t+'</text>';
 let inc=hi===lo?1:4;
 for(let j=0;j<=inc;j++){let v=lo+(hi-lo)*j/inc,y=Y(v);if(hi===lo&&j)continue;s+='<path stroke="#e6ebf0" d="M'+left+' '+y+' H'+right+'"/>'+lab(left-7,y+4,v.toFixed(2))}
 let ticks=Math.min(width<500?2:5,a.length-1);
 for(let j=0;j<=ticks;j++){
 let i=Math.round(j*(a.length-1)/(ticks||1));s+=lab(X(i),height-8,days[a[i].j].slice(a.length>120?0:5,a.length>120?7:10),!j?'start':j===ticks?'end':'middle')
 }
 let path='',dots='';
 a.forEach((v,i)=>{let x=X(i).toFixed(2),y=Y(+v.p).toFixed(2);path+=(v.restart||i===0?'M':'L')+x+' '+y;if((view.filters.length&&v.match)||a.length===1||v.restart)dots+='<circle cx="'+x+'" cy="'+y+'" fill="'+(view.filters.length&&v.match?'#c2751b':'#0a6c62')+'" r="3"/>'});
 g.setAttribute('viewBox','0 0 '+width+' '+height);
 g.innerHTML=s+'<path d="'+path+'" fill="none" stroke-linejoin="round" stroke="#0a6c62" stroke-width="1.9"/>'+dots+'<g id="point"></g>';
 inspect=i=>{
 let v=a[i],date=days[v.j],x=X(i);$('slider').value=i;
 $('point').innerHTML='<path d="M'+x+' 10 V'+(height-31)+'" stroke="#4c8295" stroke-dasharray="3 3"/><circle cx="'+x+'" cy="'+Y(v.p)+'" r="5" stroke="white" stroke-width="2" fill="#13293e"/>';
 let text=date+' · '+money(v.p)+' · '+f(v.vol)+' shares';$('readout').textContent=text;
 $('report').href=refs[v.j][0];$('digest').textContent='NSE CSV SHA-256  '+refs[v.j][1];$('advanced').textContent=(v.isin||'No ISIN in report')+'  '+view.filters.map((r,i)=>formatRule(r)+'  '+v.vals[i].map(valText).join(' vs ')).join('   ');
 $('tooltip').textContent=date+'\n'+money(v.p);$('tooltip').style.left=(x>width/2?x-114:x+9)+'px'
 };
 inspect(+$('slider').value);g.onpointermove=e=>{let x=e.clientX-g.getBoundingClientRect().left;inspect(Math.max(0,Math.min(a.length-1,Math.round((x-left)/(right-left)*(a.length-1)))));$('tooltip').hidden=false};g.onpointerleave=()=>$('tooltip').hidden=true
}
$('slider').oninput=e=>inspect(+e.target.value);
window.onresize=plot;
$('period').textContent='Archive through '+maxDate;
$('sources').onclick=()=>$('audit').showModal();
let matches=records.flatMap(r=>r.rows).filter(r=>r[4]==='Match');
for(let text of [
 days.length+' dated NSE daily reports from '+days[0]+' to '+maxDate+'. The quote selector includes '+keys.length+' symbols from the historical reports and the December 2026 list. Symbols are separate histories. Renamed companies are never silently joined.',
 'Quotes are original positive-volume EQ closes in rupees. Gaps are left blank. Archived sessions may be missing. Source checks compare file dates, series, price and volume fields. A SHA-256 digest identifies the source CSV.',
 'The index archive has '+records.length+' reports. '+f(matches.filter(r=>r[2]==='EQ').length)+' EQ and '+f(matches.filter(r=>r[2]==='BE').length)+' BE closing prices match the constituent documents. BE matches appear only in the dated lists.',
 'The later archive includes '+hist.lists.length+' captured files through '+latest.date+' and '+Object.keys(hist.sources).length+' supporting notices. File capture dates do not certify a particular market close. A report confirms membership only on its stated date. There is no verified daily roster for the full period since 2013. Older vendor data is excluded.',
 'Signal filters use the original closes, including prior available sessions for warm-up. A symbol can be absent or suspended. Results describe price conditions only. No trades, account returns or recommendations are generated.',
 'Inder runs locally through the launcher. The language model identifies question topics. Answers use the recorded tables and indicator definitions. Chat history lasts only for this page.'
])$('auditbody').append(element('p',text));
$('exportSources').onclick=()=>csv('NSE-daily-sources',[['date','archive','csv_sha256'],...refs.map((r,i)=>[days[i],...r])])
const answers={
 help:'I can look up an EQ quote, find dates matching a filter, or check membership on a published date. Include a symbol and a date in YYYY-MM-DD format. Follow up with another symbol or date.',
 account:'There are no verified broker transactions or account balances in this archive. Market closes alone cannot establish account performance or executed trades.',
 unsupported:'I can check recorded prices and past conditions. I cannot establish future returns, execution prices or suitable trade sizes from these records.',
 gap:'A missing observation can mean there was no session, no archived report or no positive-volume EQ quote. I leave it missing and restart the indicator history at detected gaps.',
 kelly:'Kelly uses an estimated return advantage and risk to size a position. Neither is an executed allocation. This archive reports only observed data and historical indicator values.',
 drawdown:'Drawdown measures a fall from an earlier peak. An account drawdown requires the actual account history, which is unavailable here.',
 rsi:'RSI compares smoothed gains with smoothed losses. This filter starts with the mean gains and losses over the selected period and then applies Wilder smoothing.',
 sma:'A simple moving average gives equal weight to each close in its window. The filter compares the recorded close with this mean.',
 ema:'The exponential moving average weights recent closes more heavily. The first complete window supplies the initial simple mean.',
 macd:'MACD compares fast and slow exponential averages. Here the MACD line uses 12 and 26 sessions and its signal uses 9 sessions.',
 bands:'Bollinger bands place a boundary two population standard deviations above or below the rolling mean close.',
 roc:'Rate of change compares a close with the close a chosen number of sessions earlier. It measures a price change, independent of any trading activity.'
};
function say(role,content){
 let d=element('div',(role==='user'?'You   ':'Inder   ')+content,role==='user'?'you':'bot');$('chat').append(d);$('chat').scrollTop=$('chat').scrollHeight;chatlog.push({role,content});chatlog=chatlog.slice(-8)
}
let focus='TCS',asof=null,previous='price',busy=false;
function summary(){return view?view.k+' · '+days[view.entries[0].j]+' through '+days[view.entries.at(-1).j]+'. '+(view.filters.length?f(view.list.length)+' recorded matches from '+f(view.entries.length-view.unavailable)+' eligible sessions. '+view.filters.map(formatRule).join(view.logic==='all'?' AND ':' OR '):f(view.entries.length)+' recorded EQ sessions.'):'Select a valid range first.'}
function parseRules(q){
 let out=[];
 const direction=s=>s.includes('cross')?(s.includes('below')?'down':'up'):/below|less|under|</.test(s)?'lt':'gt';
 for(let m of q.matchAll(/\b(rsi|roc|relative volume)\s*\(?(\d+)?\)?\s*(?:is |was )?(cross(?:es|ed)? (?:above|below)|above|below|over|under|less than|greater than|[<>])\s*(-?\d+\.?\d*)/g)){
 let t=m[1]==='relative volume'?'vol':m[1];out.push([t,direction(m[3]),+(m[2]||types[t][1]),+m[4]])}
 for(let m of q.matchAll(/(cross(?:es|ed)? (?:above|below)|above|below|[<>])\s*(?:the )?(?:(\d+)[- ]*(?:day)?\s*(sma|ema)|(sma|ema)\s*\(?(\d+))/g))out.push([m[3]||m[4],direction(m[1]),+(m[2]||m[5])]);
 if(/macd (?:crosses |is )?(above|below)/.test(q))out.push(['macd',direction(q.match(/macd (?:crosses |is )?(above|below)/)[0]),0]);
 return out
}
function respond(text,intent){
 let q=text.toLowerCase(),date=q.match(/\b\d{4}-\d\d-\d\d\b/)?.[0],year=q.match(/(?:since|from|in) (20\d\d)\b/)?.[1];
 if(!date&&/(?:\d\d?[/.-]\d\d?[/.-]\d{2,4}|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d|\d{4}-\d{1,2}\b|\byesterday\b|\btoday\b)/i.test(q))return 'Please provide a specific date in YYYY-MM-DD format.';
 let terms=text.toUpperCase().split(/[^A-Z0-9&.-]+/).map(w=>w.replace(/\.$/,''));
 const indexQuery=/nifty\s*200|constituent|member|roster/.test(q)||previous==='index';
 let hits=terms.filter(w=>(Object.hasOwn(prices,w)||(indexQuery&&memberCodes.has(w)))&&!(w==='IT'&&text.includes('it')));
 if(hits.length>1)return 'Please ask about one exchange symbol at a time.';
 let k=hits[0]||focus;
 if(!hits.length&&(/\b(?:price|volume|quote|close) (?:for|of) (?!it\b|this\b|the\b)[a-z&-]{2,}/.test(q)||/^[a-z&-]{2,} (?:close|price|quote|volume)\b/.test(q)&&!/^(the|latest|prior|previous|last|show|closing|its|what|same|my|daily|recorded|and) /.test(q)))return 'Please check the exchange symbol in the selector.';
 if(!hits.length&&/\b[A-Z]{2,}[A-Z0-9&-]*\b/.test(text.replace(/\b(?:NSE|NIFTY|EQ|SMA|RSI|EMA|MACD|ROC|BE|INR|WHAT|WHEN|DID|WAS|SHOW|THE|CLOSE|OF|ON|FOR|AND|OR|VOLUME|PRICE|IS|AT|TO|ME|LATEST|TODAY)\b/g,'')))return 'I could not match the symbol. Please check the exchange ticker in the stock selector.';
 if(/\b(profit|earned|pnl|p&l|capital|trade returns?|positions?|broker|portfolio|invested|wealth|backtest|buy|sell|balance)\b/.test(q))return answers.account;
 if(/predict|forecast|tomorrow|recommend|should i|will it/.test(q))return answers.unsupported;
 if(/nifty\s*200|constituent|member|roster/.test(q)||(!hits.length&&!date&&!/price|volume|close|indicator|explain|rsi|sma|ema/.test(q)&&['index','member'].includes(intent))||(previous==='index'&&(date||hits.length)&&!/(price|close|volume|rsi|sma|ema|macd|roc|chart|above|below)/.test(q))){
 let answer=lookUpHistory(q,date,year,hits.length?k:null);if(answer)return answer;
 $('recordtype').value='files';tab(true);previous='index';let target=date||(!year?currentFile().date:null);
 let r=records.find(r=>r.date===target);
 if(!r){tab(false);previous='price';return 'No confirmed list for that exact date. Choose a report or a captured file from Nifty 200 records. Daily membership since 2013 is unavailable.'}
 $('month').value=records.indexOf(r);$('find').value=hits.length?k:'';indexShow();
 let signals=parseRules(q);
 if(signals.length){clearRules();signals.forEach(a=>addRule(...a));$('join').value=q.includes(' or ')?'any':'all';try{return screenList()}catch(e){return e.message}}
 if(hits.length){focus=k;let row=r.rows.find(x=>x[0]===k);return row?k+' appears in the '+r.date+' report. Published close ₹'+row[1].toFixed(2)+' ('+row[2]+').':k+' does not appear under that symbol on '+r.date+'.'}
 return 'I opened the '+r.date+' report with '+r.rows.length+' listed securities. Membership on other dates cannot be inferred from this report.'
 }
 if(!Object.hasOwn(prices,k))return "This symbol has no EQ quote history in the saved price archive.";
 if(/how many|summary|summari[sz]e|my results/.test(q)&&!parseRules(q).length)return summary();
 if(/what (is|does)|explain|define|meaning|how does/.test(q)){let name=q.match(/\b(rsi|sma|ema|macd|roc|kelly|drawdown|bands)\b/)?.[1];if(name)return answers[name]}
 let rules=parseRules(q);
 if(!rules.length&&/instead|change|make|now|switch/.test(q)&&view?.filters.length){
 let threshold=q.match(/(?:below|above|to|instead of)\s*(\d+\.?\d*)/);
 if(threshold&&view.filters.length===1&&scalar(view.filters[0].t)){let r=view.filters[0];rules=[[r.t,q.includes('below')?'lt':q.includes('above')?'gt':r.op,r.n,+threshold[1]]]}
 }
 if(rules.length){
 if(/sell|stop|except|unless|not |<=|>=|holding| and .* or | or .* and /.test(q))return 'Please use the filters to specify each condition exactly.';
 let from=date||(year?year+'-01-01':k===view?.k?days[view.entries[0].j]:null);
 let end=q.match(/(?:until|through|to) (\d{4}-\d\d-\d\d)/)?.[1];
 if(!end&&year&&q.includes('in '+year)&&!date)end=year+'-12-31';
 tab(false);choose(k);clearRules();rules.forEach(a=>addRule(...a));$('join').value=q.includes(' or ')?'any':'all';if(from)$('start').value=from;if(end)$('end').value=end;
 if(!refresh())return $('msg').textContent;
 focus=k;previous='scan';return summary()+' Only the filters shown were applied.'
 }
 let query=q.match(/\b(rsi|ema|sma|roc|macd)\b\s*(?:\(?(\d{1,3})\b)?/);
 if(query&&!year&&(date||hits.length||/latest|value|reading/.test(q))){
 let t=query[1],n=Number(query[2]||types[t][1]),d=date||(/latest/.test(q)?null:asof)||days[prices[k].at(-1)[0]];
 if(!days.includes(d)||!prices[k].some(x=>days[x[0]]===d))return 'No archived EQ observation on '+d+' for '+k+'.';
 let a=measure(k,d,d,[{t,n,op:'gt',v:0}],'all').entries[0];
 if(!a.valid)return 'Insufficient comparable history.';
 focus=k;asof=d;previous='price';
 return k+' · '+d+' · '+types[t][0]+(n?' ('+n+')':'')+' · '+(t==='macd'?valText(a.vals[0][0])+' vs '+valText(a.vals[0][1]):valText(a.vals[0][['sma','ema'].includes(t)?1:0]))+'. Calculated from NSE EQ closes.'
 }
 if(/\b(ema|sma|rsi|macd|roc|kelly|drawdown|bands)\b/.test(q))return answers[q.match(/\b(ema|sma|rsi|macd|roc|kelly|drawdown|bands)\b/)[1]];
 if(/source|verify|archive|download|where.*from/.test(q)||intent==='source'){$('sources').click();return 'Open the NSE report beside the date on the chart. The sources panel also exports daily file links and checksums.'}
 if(/previous|prior session|day before/.test(q)){
 let idx=prices[k].findLastIndex(x=>days[x[0]]<(asof||days[prices[k].at(-1)[0]]));
 if(idx<0)return 'No earlier quote available.';date=days[prices[k][idx][0]]
 }
 if(!hits.length&&/\b(for|of|about)\s+[A-Z][A-Z&-]{1,}/.test(text)&&!date)return 'I could not match that ticker. Open the stock selector to check available symbols.';
 if(!date&&!hits.length&&!/(close|price|volume|latest|quote|chart)/.test(q)&&Object.hasOwn(answers,intent))return answers[intent];
 if(!hits.length&&!date&&!/(close|price|volume|latest|quote|chart|same)/.test(q)&&!['price','volume','chart'].includes(intent))return answers.help;
 if(!hits.length&&!date&&!/previous|latest|same|close|volume|price|chart/.test(q))return answers.help;
 if(!date&&year)return 'Please specify an exact session as YYYY-MM-DD or set the date range in the sidebar.';
 if(!date&&!/latest|last close/.test(q)&&asof)date=asof;
 let series=prices[k],n=date?series.findIndex(x=>days[x[0]]===date):series.length-1;
 if(n<0)return 'No archived EQ quote for '+k+' on '+date+'. I have left the value blank.';
 let [i,p,v]=series[n];tab(false);choose(k);asof=days[i];clearRules();$('start').value=days[series[Math.max(0,n-251)][0]];$('end').value=asof;refresh();
 return k+' · '+asof+' · NSE EQ close ₹'+p+' · '+f(v)+' shares traded. The source link is below the chart.'
}
async function state(){
 if(location.protocol==='file:'){$('state').textContent='Offline search · Start Inder.cmd for AI';return}
 try{let r=await (await fetch('/state')).json();$('state').textContent=r.status;ai=r.ready;if(!ai&&r.status.startsWith('Starting'))setTimeout(state,2000)}catch{$('state').textContent='Offline search'}
}
$('ask').onsubmit=async e=>{
 e.preventDefault();let q=$('question').value.trim();if(!q||busy)return;
 busy=true;$('send').disabled=true;$('send').textContent='Reading…';$('question').value='';say('user',q);
 let topic='help';
 try{
 if(ai&&!/(\d{4}-\d\d-\d\d|\bnifty\s*200|\b(?:rsi|sma|ema|macd|roc|kelly)\b|\b(?:below|above|change to)\b)/i.test(q)){
 let r=await fetch('/chat',{method:'POST',headers:{'Content-Type':'application/json','X-Session':'__SESSION__'},body:JSON.stringify({history:chatlog,context:summary()})});
 if(r.ok)topic=(await r.json()).text;else $('state').textContent='Offline search'
 }
 say('assistant',respond(q,topic))
 }catch{say('assistant','I could not verify that request. Try the date selector or a specific exchange symbol.')}
 finally{busy=false;$('send').disabled=false;$('send').textContent='Send ↑'}
};
$('clear').onclick=()=>{if(!busy){chatlog=[];focus=selected;asof=null;previous='price';$('chat').replaceChildren()}};
for(let s of ['Latest TCS close','Explain RSI','Nifty 200 on '+latest.date])$('ideas').append(button(s,()=>{$('question').value=s;$('ask').requestSubmit()},'chip'));
choose('TCS');refresh();indexShow();state();

