from pathlib import Path
import json,shutil,re
root=Path(__file__).parent
app=root/'app'
site=root/'site'
out=root/'docs'
out.mkdir(exist_ok=True)
for p in site.iterdir():shutil.copyfile(p,out/p.name)
(out/'.nojekyll').touch()
read=lambda f:(app/f).read_text(encoding='utf8')
t=read('lab.html').replace('TradeMind Kelly','TradeMind Advanced').replace('<span>Kelly</span>','<span>Advanced</span>')
t=t[:t.index('<section class="panel pad" id="modelGuide">')]+t[t.index('<section class="panel settings">'):]
t=re.sub('<a href="records.*?</a>','<a href="index.html">Research ↗</a>',t)
t=re.sub('<a href="Portfolio.*?</a>','<span id="coverage"></span> · <a href="lab.html">Change CSV</a>',t)
t=t.replace('Stocks (NSE)','Stocks (CSV)').replace('__CSS__',read('lab.css')+'''
[hidden]{display:none!important}#welcome{max-width:820px;margin:5vh auto;padding:20px}#welcome article{padding:clamp(17px,5vw,44px);margin-top:24px}#welcome p{font-size:16px;line-height:1.6}#welcome h1{font-size:clamp(25px,5vw,38px);line-height:1.15;margin:21px 0}#source{height:auto;padding:18px 10px;border:2px dashed #8274f9}#notice{color:#ae2345}#welcome label{font-size:16px}#welcome a{color:#3525c8}#draftActions button{margin:0}.brand{flex-shrink:0}@media(max-width:650px){.nav .brand span{display:none}.nav{gap:4px}.nav .brand{font-size:17px}#ask{font-size:12px;padding:6px}}
''')
t=t.replace('<body>','''<body><main id="welcome"><a href="index.html">← TradeMind Advanced</a>
<article class="panel"><small>STRATEGY LAB &nbsp; / &nbsp; PRIVATE FILE IMPORT</small>
<h1>Test a strategy on your own prices</h1>
<p>Choose a daily stock history you have permission to use. Inder can turn a description into rules and compare equal weights with quarter, half and full Kelly. Your file stays in this browser.</p>
<label for="source">Choose historical prices (.csv)</label><input type="file" accept=".csv,text/csv" id="source"><p role="alert" id="notice"></p>
<p><b>Required columns</b> &nbsp; <code>Date,Symbol,Close,Volume</code></p>
<p>Use YYYY-MM-DD, NSE symbols, positive closes in rupees adjusted for splits and bonuses, and positive whole-share volume. Use plain numbers without thousands separators. Include every trading session for each stock. Provide at least 253 sessions for Kelly estimates.</p>
<p>Up to 40 stocks and 25 MB. The lab checks format and shared dates. It cannot verify prices, market holidays, missing dates common to all stocks or corporate actions. Dividends are excluded. Check costs before running.</p>
<p><a href="index.html">Explore the saved comparisons without a file →</a></p></article></main>
<div id="app" hidden>''')
t=t.split('<script type="application/json" id="market">')[0]+'''</div><script id="market" type="application/json"></script><script id="ca" type="application/json">{"actions":{},"meta":{}}</script><script id="frozenStudy" type="application/json">'''+json.dumps(json.loads((site/'research.json').read_text())['frozen'])+'''</script><script src="import.js"></script></body></html>'''
(out/'lab.html').write_text(t,encoding='utf8')
files=['indicators','engine','signal-kelly','adaptive','walk','ui','runs','language','conditions','coach','complex','strategy-draft','chat']
parts={x:read(x+'.js') for x in files}
parts['ui']=parts['ui'].replace("['TCS','INFY']","symbols.slice(0,40)").replace(",'Market','Investing','Models'","").replace("'<a target=\"_blank\" rel=\"noopener\" href=\"'+refs[days.indexOf(d)][0]+'\">'+d+' ↗</a>'","d").replace('raw NSE execution closes. Open a date to inspect the exchange report.','execution closes from the imported history.').replace('trademind-lab-settings-v1','trademind-csv')
parts['runs']=parts['runs'].split("$('methods').onclick")[0].replace("trademind-lab-settings-v1","trademind-csv-v1").replace('localStorage','sessionStorage')+"""
$('methods').onclick=()=>modal('How this test works','<p>Daily closes generate signals for the next close. Trades use whole shares and estimated per-side costs. Choose a maximum hold and optional stops. Trailing stops track the highest close since entry. Equal sizing splits positions across slots. Strategy Kelly learns from completed reference trades and can stay in cash. Check the Kelly tab for weights. Uploaded prices come from you. No broker orders are placed.</p>');
setRules(...presets.custom);chips();render();
"""
parts['chat']=parts['chat'].split('for(const [id,question] of')[0]
parts['chat']=re.sub("const botStatus=.*?function showChat", """const botStatus=()=>{$('status').textContent='Inder · Browser strategy commands · CSV data'};
function showChat""",parts['chat'],flags=re.S)
parts['chat']=parts['chat'].replace(' const modelReply=modelRequest(q);if(modelReply)return modelReply;',""" if(/market regime|market condition|nifty|benchmark|selector|confidence|four.factor|breadth|portfolio allocation|multi.factor|\\btri\\b|dynamic allocation/.test(q))return 'Index series are unavailable in CSV mode. Open Research for saved model comparisons.';""").replace(' const inv=investingRequest(q);if(inv)return inv;','').replace('return portfolioAnswer(/2026|recent/.test(q));',"return 'Open Research for portfolio comparisons.';").replace('from the stock picker','from your file').replace('NSE EQ close','imported close').replace('See Data & verification for the source.','Source is your CSV.').replace('Open Start TradeMind.cmd for free-form questions and follow-ups.', 'Use the example prompts below for browser strategy commands.')
parts['chat']=parts['chat'].replace("if(/benchmark|", "if(/benchmark|")
parts['coach']=parts['coach'].replace('Open Start TradeMind.cmd to have the local model design a strategy.','This website supports rule-based drafts.')
parts['conditions']=parts['conditions'].replace("const levels=days.map", "throw Error('Index data is unavailable in CSV mode.');const levels=days.map")
parts['complex']=parts['complex'].replace("const complexExample='Test TCS and INFY from 2018 to 2025.", "const complexExample='Test '+stocks.join(' and ')+' from '+$('start').value+' to '+$('end').value+'.")
parts['chat']=parts['chat'].replace("b.onclick=()=>{$('prompt').value=suggestion;", "b.onclick=()=>{$('prompt').value=suggestion.replace('TCS and INFY from 2020 to 2024',stocks.join(' and ')+' from '+$('start').value+' to '+$('end').value);")
parts['chat']=parts['chat'].replace("tab='Market';render();return marketReview()", "return 'Open Research for historical index comparisons. CSV tests only have your stock data.'")
parts['chat']=parts['chat'].replace("data=studyContext.levels[date]","data=null")
src='\n'.join(parts.values()).replace('NSE closes','imported closes').replace('the NSE spelling','the exact spelling')
(out/'engine.js').write_text(src,encoding='utf8')

