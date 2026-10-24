"""Local-only review server; map approved assets outside code worktree."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import unquote,urlsplit
import sys
WORKTREE=Path(__file__).resolve().parents[3]
ROOT=Path('C:/Users/Admin/hp-world-work/char/n2_b2')
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw): super().__init__(*a,directory=str(WORKTREE),**kw)
    def log_message(self,*args): pass
    def translate_path(self,path):
        url=unquote(urlsplit(path).path)
        if url.startswith('/n2-b2/'):
            target=(ROOT/url[len('/n2-b2/'):]).resolve()
            return str(target if target.is_relative_to(ROOT) else ROOT/'INVALID')
        if url.startswith(('/assets/','/assets_lite/')) and url.endswith('.glb'):
            base=ROOT/'game-baseline';target=(base/url.lstrip('/')).resolve()
            return str(target if target.is_relative_to(base) else base/'INVALID')
        return super().translate_path(path)
    def end_headers(self):
        self.send_header('Cache-Control','no-store');super().end_headers()
port=int(sys.argv[1]) if len(sys.argv)>1 else 9580
assert 9580<=port<=9599
server=ThreadingHTTPServer(('127.0.0.1',port),Handler)
print(f'READY {port}',flush=True)
server.serve_forever()
