from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
ROOT=Path('C:/Users/Admin/hp-world-work/imga')
class Handler(SimpleHTTPRequestHandler):
 def translate_path(self,path):
  if path.startswith('/__imga/modules/'):
   return str(ROOT/'modules'/Path(path.split('?')[0]).name)
  return super().translate_path(path)
ThreadingHTTPServer(('127.0.0.1',9801),Handler).serve_forever()
