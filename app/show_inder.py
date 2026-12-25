"""Run a visible guided session in a fresh Chrome profile. Closing it stops this server."""
import inder as app
import threading,subprocess,sys,os
from pathlib import Path
os.environ["NODE_PATH"]=str(Path.home()/".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/node_modules")
port=app.local_port()
app.host=f'127.0.0.1:{port}'
app.base='http://'+app.host
server=app.ThreadingHTTPServer(('127.0.0.1',port),app.Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
threading.Thread(target=app.boot,daemon=True).start()
print(app.base,flush=True)
try:
 subprocess.run(['node','show-inder.cjs',app.base,*sys.argv[1:]],check=True)
finally:
 server.shutdown()
 server.server_close()
 if app.proc and app.proc.poll() is None:
  app.proc.terminate()
  app.proc.wait(timeout=15)

