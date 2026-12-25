"""Inder uses the on-device model for open questions. It cannot place trades or supply prices."""
import re
def check_explanation(text):
 # Averaging prices does not measure where their variability was lowest.
 if re.search(r'(?i)most stable|least volatile|most stability|lowest volatility',text) and re.search(r'(?i)moving average|\bsma\b|\bema\b',text):
  return 'A moving average combines recent prices to smooth daily fluctuations. A simple moving average gives each closing price in its window the same weight. It shows the average price level. To measure how variable returns were, you would need a separate volatility calculation.'
 return text
def reply(body,request,lock):
 history=[]
 for msg in body.get('history',[])[-6:]:
  if msg.get('role') in ('assistant','user') and isinstance(msg.get('content'),str):
   history.append({'role':msg['role'],'content':msg['content'][:360]})
 if not history or history[-1]['role']!='user':raise ValueError()
 state=str(body.get('context',''))[:1500]
 system="""You are Inder, a conversational quantitative research tutor inside TradeMind Kelly. Answer the latest question directly in plain, concise English. Use earlier turns for references. No markdown tables, generic disclaimers or long introductions. Explain tradeoffs and the reasoning. Only use the supplied application facts for market or performance claims. Do not invent numbers, prices, causes, data, settings or results. Never treat a backtest as actual trades or a forecast. No personalized buy or sell advice. If a fact is unavailable, say how the user can check it. You cannot run or change anything yourself. For edits suggest concise command wording. Supported entries include RSI, price against SMA/EMA, two SMA crossover, relative volume, ROC, MACD vs signal, Bollinger bands, prior high or low. Daily Nifty 200 membership is incomplete. No index simulation. Long only, signals at close, orders at the following close. Price returns exclude dividends. Signal Kelly learns from closed net equal-weight trades under the same rules after 20 trades on five exit dates. Daily returns estimate correlation. The optional original model estimates from daily stock returns. A nonpositive estimated edge can keep cash idle. Explain this to a beginner. Keep to about four sentences. Do not use digits unless copying a complete figure from the facts.
Current application facts:
"""+state
 def generate(messages,n):
  with lock:
   r=request('/v1/chat/completions',{'messages':messages,'temperature':0.15,'max_tokens':n,'repeat_penalty':1.07})
  s=r['choices'][0]['message']['content'].strip()
  return re.sub(r'<think>.*?</think>','',s,flags=re.S).strip()
 msg=[{'role':'system','content':system+' Answer in two short sentences. Avoid technical terms. Do not quote any figures unless asked.'}]+history
 text=generate(msg,128)
 def numbers(s):return set(re.findall(r'(?<![\w])[-+]?\d[\d,]*(?:\.\d+)?%?',s.replace(',','')))
 if numbers(text)-numbers(state):
  text=generate([{'role':'system','content':system+'\nUse words only. Do not include any digits or calculated amounts.'}]+history,100)
 if not text or numbers(text)-numbers(state) or re.search(r'(?i)guarantee|will (earn|profit|make|protect|prevent|limit)|can only lose|only (?:lose|risk)|at most .*loss|risk.free|half (?:your|the) (?:account|capital|balance|money)|maximum (?:possible )?loss|never (?:lose|risk)|cannot lose|can.t lose|I (?:ran|applied|changed|executed|updated|tested|backtested)',text):
  return 'I cannot verify those figures from the current run. Ask for a summary, compare the sizing methods, or choose a specific trade in Trades.'
 return check_explanation(text)

