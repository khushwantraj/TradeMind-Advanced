import subprocess,threading,sys
import inder as i
port=i.local_port()
i.host=f'127.0.0.1:{port}'
i.base='http://'+i.host
server=i.ThreadingHTTPServer(('127.0.0.1',port),i.Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 i.boot()
 print(i.state,flush=True)
 assert i.ready.is_set()
 subprocess.run(['node','browser-test.cjs',i.base],check=True,timeout=420)
finally:
 server.shutdown()
 server.server_close()
 if i.proc and i.proc.poll() is None:
  i.proc.terminate();i.proc.wait(timeout=12)

