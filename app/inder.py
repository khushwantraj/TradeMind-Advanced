"""Local TradeMind server. No model tools or remote inference."""
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
import os,sys,json,secrets,socket,subprocess,threading,time,webbrowser,urllib.request as u,urllib.error,hashlib
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
token=secrets.token_urlsafe(32)
api=secrets.token_urlsafe(32)
lock=threading.Lock();ready=threading.Event();state='Starting local AI'
proc=None
def local_port():
 with socket.socket() as sock:
  sock.bind(('127.0.0.1',0));return sock.getsockname()[1]
model_url='http://127.0.0.1:'+str(local_port())
def request(path,payload=None):
 req=u.Request(model_url+path,data=json.dumps(payload).encode() if payload else None,headers={'Authorization':'Bearer '+api,'Content-Type':'application/json'})
 with u.urlopen(req,timeout=160 if payload else 2) as f:return json.load(f)
def boot():
 global proc,state
 try:
  model=Path('InderAI/qwen.gguf')
  if not model.exists():raise RuntimeError('Model file is missing')
  if hashlib.file_digest(model.open('rb'),'sha256').hexdigest()!='6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e':raise RuntimeError('Model checksum failed')
  args=['InderAI/bin/llama-server.exe','-m',str(model),'--offline','--no-webui','--host','127.0.0.1','--port',model_url.split(':')[-1],'--api-key',api,'-t','4','-c','4096','-np','1','--no-warmup']
  proc=subprocess.Popen(args,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
  for _ in range(100):
   if proc.poll()!=None:raise RuntimeError('Model runtime stopped')
   try:
    if request('/health').get('status')=='ok':state='Local AI ready';ready.set();return
   except Exception:pass
   time.sleep(.5)
  raise RuntimeError('Model startup timed out')
 except Exception as e:state='AI unavailable. '+str(e)[:90]
def lookup(body):
 messages=[]
 for msg in body['history'][-8:]:
  if msg.get('role') in ['user','assistant'] and isinstance(msg.get('content'),str):
   messages.append({'role':msg['role'],'content':msg['content'][:460]})
 if not messages or messages[-1]['role']!='user':raise ValueError()
 ctx=str(body.get('context',''))[:800]
 guide="""You are Inder, the intent router of a factual stock research app. Read the conversation and return only ONE action for the LAST question. No claims or numbers. Choose price for the recorded closing price or a quote, volume for shares traded, chart for the price chart, index for the documented Nifty 200 member lists, member for checking a ticker in a report, scan for conditions on historical prices, summary for describing the current research results, source for data provenance, gap for missing records, account for portfolio performance or money earned, unsupported for predictions and trade advice, help for general help. For a request to define an indicator, output its acronym rsi, sma, ema, macd, bands, roc, kelly or drawdown. Never answer directly. App state: """+ctx
 actions='price volume chart index member scan summary source gap account unsupported help rsi sma ema macd bands roc kelly drawdown'.split()
 grammar='root ::= '+' | '.join(json.dumps(t) for t in actions)
 payload={'messages':[{'role':'system','content':guide}]+messages,'temperature':0,'max_tokens':12,'grammar':grammar}
 with lock:
  answer=request('/v1/chat/completions',payload)['choices'][0]['message']['content'].strip()
  return answer if answer in actions else 'help'
from conversation import reply
from draft import draft
from translate import translate
def answer(body):
 if body.get('translate') is True:return translate(body,request,lock)
 if body.get('draft') is True:return draft(body,request,lock)
 return reply(body,request,lock) if body.get("lab") is True else lookup(body)
class Handler(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def send(self,status,x,kind='application/json; charset=utf-8'):
  if not isinstance(x,bytes):x=json.dumps(x).encode()
  self.send_response(status);self.send_header('Content-Type',kind);self.send_header('Content-Length',str(len(x)));self.send_header('Cache-Control','no-store');self.send_header('X-Frame-Options','DENY');self.send_header('X-Content-Type-Options','nosniff')
  self.send_header('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src data:; frame-ancestors 'none'; base-uri 'none'")
  self.end_headers();self.wfile.write(x)
 def do_GET(self):
  if self.headers.get('Host')!=host:return self.send(403,{})
  if self.path=='/':
   self.send(200,Path('TradeMind.html').read_bytes().replace(b'__SESSION__',token.encode()),'text/html; charset=utf-8')
  elif self.path=='/Broader/Comparison.html':
   self.send(200,Path('Broader/Comparison.html').read_bytes(),'text/html; charset=utf-8')
  elif self.path=='/Portfolio/Results/TradeMind-portfolio.html':
   self.send(200,Path('Portfolio/Results/TradeMind-portfolio.html').read_bytes(),'text/html; charset=utf-8')
  elif self.path=='/records/TradeMind.html':
   self.send(200,Path('records/TradeMind.html').read_bytes().replace(b'__SESSION__',token.encode()),'text/html; charset=utf-8')
  elif self.path=='/data/actions.csv':
   self.send(200,Path('data/actions.csv').read_bytes(),'text/csv; charset=utf-8')
  elif self.path=='/state' :self.send(200,dict(status=state,ready=ready.is_set()))
  else:self.send(404,{})
 def do_POST(self):
  if self.path!='/chat' or self.headers.get('Host')!=host or self.headers.get('Origin')!=base or self.headers.get('X-Session')!=token:return self.send(403,{})
  if not ready.is_set():return self.send(503,dict(error=state))
  try:
   length=int(self.headers['Content-Length'])
   if not 0<length<30000:raise ValueError()
   body=json.loads(self.rfile.read(length));answer_text=answer(body)
   self.send(200,dict(text=answer_text))
  except Exception as e:self.send(500,dict(error='Unable to answer locally. Please shorten the message and try again.'))
if __name__=='__main__':
 port=int(os.environ.get('INDERNUM','8765'))
 host=f'127.0.0.1:{port}';base='http://'+host
 try:server=ThreadingHTTPServer(('127.0.0.1',port),Handler)
 except OSError:
  port=local_port();host=f'127.0.0.1:{port}';base='http://'+host
  server=ThreadingHTTPServer(('127.0.0.1',port),Handler)
 threading.Thread(target=boot,daemon=True).start()
 print(base,flush=True)
 if '--open' in sys.argv:webbrowser.open(base)
 try:server.serve_forever()
 except KeyboardInterrupt:pass
 finally:
  server.server_close()
  if proc and proc.poll() is None:
   proc.terminate()
   proc.wait(timeout=15)

