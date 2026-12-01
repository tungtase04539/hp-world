"""Serve Meshy tiers without copying GLBs into the worktree."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import unquote, urlsplit, parse_qs
from pathlib import Path
import sys
ROOT = Path('C:/Users/Admin/hp-world-work/meshy')
WORKTREE = Path(__file__).resolve().parents[3]
VARIANT = 'meshy'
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
                return str(ROOT/'web'/('lite' if lite else 'full')/name)
            return str(ROOT/'NO_SUCH_ASSET')
        return super().translate_path(path)
port = int(sys.argv[1])
assert 9560 <= port <= 9579
for selected in range(port,9580):
    try:
        server = ThreadingHTTPServer(('127.0.0.1',selected),Handler)
        break
    except OSError:
        continue
else:
    raise SystemExit('No available preview port in 9560-9579')
print(f'READY {selected}',flush=True)
server.serve_forever()
