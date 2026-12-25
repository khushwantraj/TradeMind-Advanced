const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('path');
(async()=>{
const b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
 const p=await b.newPage({viewport:{width:1280,height:950}});let errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(require('url').pathToFileURL(path.resolve('Results/TradeMind walk-forward.html')).href);
 p.setDefaultTimeout(4000);
 assert.equal(await p.locator('#returns tbody tr').count(),5);
 assert((await p.innerText('#cards')).includes('0 / 5'));
 await p.screenshot({path:'Results/Overview.png'});
 for(const k of ['Pullback','Breakout','Trend','MACD','Reversion']){
  await p.click('[data-key="'+k+'"]');
  assert.equal(await p.locator('#plot polyline').count(),3);
  await p.fill('#time','0');assert((await p.innerText('#date')).startsWith('2020'));
  for(const slip of ['0','10','5']){
   await p.selectOption('#cost',slip);assert.equal(await p.locator('#chart').isVisible(),slip==='5');
   assert.equal(await p.locator('#annual tbody tr').count(),6);
   assert.equal(await p.locator('#metrics tbody tr').count(),11);
   assert.doesNotMatch((await p.locator('table,#cards,#insight,#legend').allInnerTexts()).join(' '),/undefined|NaN|Infinity/);
  }
 }
 await p.selectOption('#window','recent');
 assert.equal(await p.locator('#annual tbody tr').count(),1);
 assert(await p.isDisabled('#cost'));
 await p.setViewportSize({width:390,height:850});
 if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))console.log(await p.evaluate(()=>[...document.querySelectorAll('body *')].filter(x=>!x.closest('.scroll')&&x.getBoundingClientRect().right>innerWidth).map(x=>[x.tagName,x.id,x.offsetWidth,x.getBoundingClientRect().right]).slice(0,12)));
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);console.log('Report browser checks passed')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
