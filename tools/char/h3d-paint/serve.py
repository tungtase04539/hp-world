"""Serve Paint tiers without copying GLBs into the worktree."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import unquote, urlsplit, parse_qs
from pathlib import Path
import sys
ROOT = Path('C:/Users/Admin/hp-world-work/char/h3d')
WORKTREE = Path(__file__).resolve().parents[3]
VARIANT = sys.argv[2] if len(sys.argv) > 2 else 'paint'
assert VARIANT in ('paint', 'hybrid')
class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(WORKTREE),**kwargs)
    def translate_path(self,path):
        url = unquote(urlsplit(path).path)
        if url.startswith('/tools/char/out_h3d/'):
            name = url.rsplit('/',1)[-1]
            if name in ('N1_Nam.glb','N1_Nu.glb'):
                lite = parse_qs(urlsplit(path).query).get('tier') == ['lite']
                return str(ROOT/'out'/name.replace('.glb',f'_{VARIANT}_lite.glb' if lite else f'_{VARIANT}.glb'))
            return str(ROOT/'NO_SUCH_ASSET')
        return super().translate_path(path)
port = int(sys.argv[1])
assert 9540 <= port <= 9559
for selected in range(port,9560):
    try:
        server = ThreadingHTTPServer(('127.0.0.1',selected),Handler)
        break
    except OSError:
        continue
else:
    raise SystemExit('No available preview port in 9540-9559')
print(f'READY {selected}',flush=True)
server.serve_forever()
