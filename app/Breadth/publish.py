import os
from pathlib import Path
os.chdir(Path(__file__).parent)
t=Path('../Timing/report.py').read_text()
t=t[:t.index("names=")]+"""names={'Momentum':'Momentum','Four':'Four factors','Fixed':'Fixed 50/50','Breadth':'Breadth switch','Confidence':'Confidence','Conditional':'Confidence by breadth'}
"""+t[t.index("out=['''"):]
t=t[:t.index('<h1>')]+"""<h1>Did breadth, volatility or confidence help?</h1>
<p>On 76 stocks at 5 bps per side, four factors with Kelly led in 2020–25. Breadth switching with Kelly led in 2026 through 17 December. No variant here beat all three benchmarks in both windows on that basket at that cost.</p>
<p><b>Breadth</b> selects momentum if more than half of eligible basket stocks closed above their adjusted 200-session average. Otherwise it selects four factors, with a 50/50 split on ties.</p>
<p><b>Confidence</b> weights momentum by how frequently it beat four factors in completed months, starting with one prior win per side. Confidence by breadth uses only previous months starting in the same breadth category. Both use continuous equal-sized reference accounts.</p>
<p><b>Volatility cap</b> scales both sizing methods by 15% divided by the last 63 sessions’ annualized Nifty 200 TRI volatility, capped at 100%. The remainder stays in cash. The last row combines all three rules.</p>
<p>Each period starts with ₹10 lakh. Monthly signals at the previous close execute at the next close. Green cumulative returns beat all three benchmarks before rounding. Drawdown is the largest decline from a previous peak. Costs include estimated delivery charges and slippage.</p>
"""+t[t.index('<p>Both periods'):]
Path('report.py').write_text(t.replace('Timing study','Breadth study').replace('Half exposure below average','With volatility cap').replace('==720','==864'))

