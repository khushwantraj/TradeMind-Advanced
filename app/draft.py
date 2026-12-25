import re,json
def draft(body, request, lock):
 """Local constrained decoding. The model can select rules, never prices or P&L."""
 choices=body['choices']
 if not isinstance(choices,list) or not 1<=len(choices)<=60 or not all(re.fullmatch('[a-zA-Z0-9_]{1,36}',x) for x in choices):raise ValueError()
 grammar='root ::= entry " " filter " " exit\nentry ::= '+ ' | '.join(json.dumps(k) for k in choices)
 grammar+='\nfilter ::= "none" | entry\nexit ::= "time" | entry'
 history=[m['content'][:230] for m in body['history'][-5:] if m['role']=='user']
 msg=[{'role':'system','content':"""Design a draft long-only strategy. Choose three tokens in order: a buy trigger, a simultaneous entry filter (none unless needed), and a sell trigger (time for the default hold). Never repeat a rule. For buying dips use rsiBelow30. In an uptrend require aboveSMA200. For a breakout use abovePriorHigh20. For a trend crossover use fastCrossUp and fastCrossDown. For mean reversion consider belowLowerBand and aboveSMA20. Allowed rules: """+', '.join(choices)}, {'role':'user','content':'Most recent request last. '+ ' / '.join(history)}]
 with lock:
  r=request('/v1/chat/completions',{'messages':msg,'temperature':0,'grammar':grammar,'max_tokens':55})
 result=r['choices'][0]['message']['content'].strip().split()
 if len(result)!=3 or result[0] not in choices or result[1] not in choices+['none'] or result[2] not in choices+['time']:raise ValueError()
 return result
