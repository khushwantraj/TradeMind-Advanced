from pathlib import Path
import os
os.chdir(Path(__file__).parent)
t=Path('../Timing/run.cjs').read_text()
t=t[:t.index('  const index=')]+"""  const members=Object.keys(t.CoreEqual)
  const above=members.filter(k=>{
   let scale=1,total=0
   for(let z=j;z>j-200;z--){
    const p=panel[k].get(z)
    assert(p>0&&scale>0,k+' '+days[z])
    total+=p/scale
    scale*=actions[k]?.[days[z]]?.[0]??1
   }
   return panel[k].get(j)>total/200
  }).length
  const breadth=above/members.length,state=Math.sign(breadth-.5)
  const changes=days.slice(j-62,j+1).map((d,z)=>tri[d][1]/tri[days[j-63+z]][1]-1)
  const mean=sum(changes)/63,vol=Math.sqrt(252*sum(changes.map(x=>(x-mean)**2))/62)
  assert(vol>0)
  const risk=Math.min(1,.15/vol)
  const last=decisions.at(-1)
  if(last){
   const change=x=>x[i].equity/(last.offset<0?1e6:x[last.offset].equity)-1
   last.mom=change(m);last.fac=change(f)
  }
  const similar=decisions.filter(x=>x.state===state)
  const score=a=>(1+sum(a.map(x=>x.mom===x.fac?.5:+(x.mom>x.fac))))/(2+a.length)
  const pooled=score(decisions),conditional=score(similar)
  decisions.push({basket,slip,signal,date,offset:i,above,count:members.length,breadth,state,vol,risk,pooled,conditional,similar:similar.length,mom:null,fac:null})
  for(const [rule,w] of Object.entries({Momentum:1,Four:0,Fixed:.5,Breadth:(1+state)/2,Confidence:pooled,Conditional:conditional}))
"""+t[t.index("   for(const s of"):]
t=t.replace("'Leader','Trend','Tilt'","'Fixed','Breadth','Confidence','Conditional'").replace('const results=',"const panel=Object.fromEntries(Object.entries(prices).map(([k,p])=>[k,new Map(p.map(([i,v])=>[i,+v]))]));const results=")
Path('run.cjs').write_text(t)

