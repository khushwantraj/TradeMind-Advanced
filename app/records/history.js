const hist=JSON.parse($('history200').textContent),allFiles=records.concat(hist.lists);
const memberCodes=new Set([...hist.lists.flatMap(s=>s.rows.map(r=>r[2])),...hist.changes.map(x=>x.symbol)]);
const currentFile=()=>allFiles[+$('month').value];
const mode=()=>$('recordtype').value;
const latest=hist.lists.at(-1);
const noticeLink=i=>i?link(hist.sources[i].date+' ↗',hist.sources[i].source):'—';
function setupHistory(){
 $('month').replaceChildren(...allFiles.map((r,i)=>new Option(r.date+(r.type?' · file':' · report'),String(i))).reverse());
 $('indexintro').textContent=records.length+' month-end reports through March 2022, followed by '+hist.lists.length+' captured files through '+latest.date+'. Explore the changes announced by NSE Indices separately.';
 $('recordtype').onchange=()=>{$('find').value='';indexShow()};
 $('eventdate').replaceChildren(new Option('All dates',''),...[...new Set(hist.changes.map(x=>x.date))].reverse().map(d=>new Option(d,d)));
 $('eventdate').onchange=indexShow;
}
function historyView(){
 const r=currentFile(),kind=mode(),file=kind==='files',events=kind==='events',search=$('find').value.trim().toUpperCase();
 $('month').parentElement.hidden=!file;
 $('eventdate').parentElement.hidden=!events;
 $('find').parentElement.hidden=kind==='checks';
 $('pdf').hidden=!file;
 $('screen').parentElement.hidden=!file||!!r.type;
 $('indexcsv').textContent=file?'↓ Export file':'↓ Export table';
 $('fingerprint').replaceChildren();
 $('rows').parentElement.scrollTop=0;
 $('rows').parentElement.scrollLeft=0;
 if(file){
  $('indexnote').textContent=r.type?'The date is the UTC file capture. It does not establish a closing price or membership on other dates. DUMMY codes are temporary entries published by the index provider.':'Each report confirms membership only on its published date. No lists are filled in between reports.';
  if(!r.type)return false;
  let rows=r.rows.filter(v=>v[2].includes(search));
  $('pdf').href=r.source;$('pdf').textContent=r.mirror?'NSE Indices ↗':'Archived CSV ↗';
  $('checks').textContent=rows.length+' of '+r.rows.length+' entries shown · '+r.type+' · '+r.stamp.replace('T',' ').replace('Z',' UTC');
  table('rows',['Symbol','Company','Industry','Series','ISIN'],rows.map(([name,sector,k,series,isin])=>[k,name,sector,series,isin]));
  $('fingerprint').textContent='CSV SHA-256  '+r.sha256+'  ';
  if(r.mirror)$('fingerprint').append(link('Matching NSE file ↗',r.mirror));
 }else if(events){
  $('indexnote').textContent='Dates are stated effective dates. Revoked actions are excluded from counts. Spin-off removals may be conditional. A notice alone cannot establish a full list.';
  const entries=shownNotices(),count=op=>entries.filter(x=>!x.amend&&x.action===op).length;
  $('checks').textContent=count('Add')+' announced additions · '+count('Remove')+' announced removals · '+entries.filter(x=>x.amend).length+' revoked actions';
  table('rows',['Effective','Symbol','Action','Details','Published','Correction','Paired code'],entries.map(x=>[x.date,x.symbol,x.amend?'Revoked':x.action,x.amend?x.action+' cancelled':x.kind,noticeLink(x.notice),noticeLink(x.amend),x.paired||'—']));
 }else if(kind==='symbols'){
  $('indexnote').textContent='These changes in NSE trading symbols are used to compare lists. They do not count as additions or removals.';
  let rows=shownSymbols();
  $('checks').textContent=rows.length+' symbol changes shown';
  table('rows',['Effective','Previous symbol','New symbol','Source'],rows.map(r=>[...r,link('NSE ↗',hist.symbolURL)]));
  $('fingerprint').textContent='CSV SHA-256  '+hist.symbolsHash;
 }else{
  $('indexnote').textContent='Starting at each file, apply the announced changes and ticker changes, then compare the resulting symbols to the next file. A match cannot prove daily membership in between.';
  $('checks').textContent='Symbol checks from the final March 2022 report to the latest captured file';
  table('rows',['Start','Next file','Entries','Only in calculation','Only in file','Operation errors'],hist.checks.map((x,i)=>[x.start,x.end,hist.lists[i].rows.length,x.onlyInCalculation.length,x.onlyInFile.length,x.errors.length]));
 }
 return true
}
function shownSymbols(){return hist.renames.filter(r=>r.slice(1).some(k=>k.includes($('find').value.trim().toUpperCase())))}
function shownNotices(){
 let d=$('eventdate').value,q=$('find').value.trim().toUpperCase();
 return hist.changes.filter(x=>(!d||x.date===d)&&x.symbol.includes(q)).sort((a,b)=>b.date.localeCompare(a.date))
}
function exportHistory(){
 const r=currentFile();
 if(mode()==='files'){
  if(!r.type)return false;
  csv('Nifty200-file-'+r.date,[['captured_utc','company','industry','symbol','series','isin','source','sha256'],...r.rows.map(v=>[r.stamp,...v,r.source,r.sha256])])
 }else if(mode()==='events'){
  const info=i=>i?[hist.sources[i].date,hist.sources[i].source,hist.sources[i].sha256]:['','',''];
  csv('Nifty200-notices',[['effective','symbol','proposed_action','status','details','paired_code','published','source','sha256','correction_published','correction_url','correction_sha256'],...shownNotices().map(x=>[x.date,x.symbol,x.action,x.amend?'Revoked':'Announced',x.kind,x.paired,...info(x.notice),...info(x.amend)])])
 }else if(mode()==='symbols')csv('Nifty200-symbols',[['date','previous','new','source','sha256'],...shownSymbols().map(x=>[...x,hist.symbolURL,hist.symbolsHash])]);
 else csv('Nifty200-checks',Array.from($('rows').rows,r=>Array.from(r.cells,c=>c.textContent)));
 return true
}
function lookUpHistory(q,date,year,k){
 if(!date&&previous==='index'&&mode()==='events'&&$('eventdate').value&&k&&!/latest|current/.test(q))date=$('eventdate').value;
 const wantsChanges=/chang|add(?:ed|ition|s)?\b|inclus|remov|exclu|revok|notice|replac|join|drop/.test(q);
 if(!date&&/\b20\d\d\b/.test(q))return 'Choose a full date in YYYY-MM-DD format. One file cannot establish membership for a whole year.';
 let target=date||(/latest|current/.test(q)?latest.date:currentFile().date);
 const snap=hist.lists.find(s=>s.date===target);
 const entries=hist.changes.filter(x=>(!date||x.date===date)&&(!k||x.symbol===k));
 if(wantsChanges||(!snap&&date&&entries.length)){
  if(!entries.length)return 'No matching notice was found in the saved records. That does not establish membership or absence.';
  $('recordtype').value='events';$('eventdate').value=date||'';$('find').value=k||'';tab(true);previous='index';
  const details=entries.length<=5?entries.map(x=>x.date+' '+x.symbol+' · '+x.action+(x.amend?' (revoked)':'')).join(', '):$('checks').textContent;
  return (!snap&&date?'No confirmed full list for this date. ':'')+'NSE notices · '+details+'. See the linked notices for conditions.'
 }
 if(!snap)return null;
 $('recordtype').value='files';$('month').value=allFiles.indexOf(snap);$('find').value=k||'';tab(true);previous='index';
 const row=snap.rows.find(x=>x[2]===k);
 return 'File captured on '+target+' UTC. '+(k?(row?k+' appears as '+row[0]+' ('+row[4]+').':k+' does not appear under that symbol.') : snap.rows.length+' entries.')+' This file has no published closes and cannot establish membership on other dates.'
}

