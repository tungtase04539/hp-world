# Local-only QA overlay: built solo payload + HEAD online mode/policy modules.
# This is NOT a releaseable online build and never changes dist files.
import http.server,sys,subprocess
class Handler(http.server.SimpleHTTPRequestHandler):
 def do_GET(self):
  name=self.path.split('?')[0]
  if name in ['/js/site_mode.js','/js/demo_content_online.js']:
   data=subprocess.check_output(['git','show','efb633de4e7e4df3cd3efeebdf63db8a42b2b205:'+name[1:]])
   self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
  else: super().do_GET()
from functools import partial
http.server.ThreadingHTTPServer(('127.0.0.1',10620),partial(Handler,directory=sys.argv[1])).serve_forever()
