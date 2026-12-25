const fs=require('fs');const read=file=>fs.readFileSync(file,'utf8');
const output=read('template.html').replace('__HISTORY__',()=>read('history200.json')).replace('__INDICATORS__',()=>read('indicators.js')).replace('__UI__',()=>read('records.js').replace('__HISTORY_JS__',()=>read('history.js'))).replace('__DATA__',()=>read('market.json'));
if(/function (simulate|portfolio)\(|Kelly fraction|ending capital|__DATA__/.test(output))throw Error("Build failed");
fs.writeFileSync('TradeMind.html',output)
