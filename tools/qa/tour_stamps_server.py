from fixfeet_server import Handler, QAServer
import sys
class TourHandler(Handler):
 def do_GET(self):
  if self.path.split('?')[0]=='/js/site_mode.js' and sys.argv[2:] == ['solo']:
   data=b'export const PUBLIC_SOLO_SITE = true;'
   self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
  super().do_GET()
QAServer(('127.0.0.1',int(sys.argv[1])),TourHandler).serve_forever()
