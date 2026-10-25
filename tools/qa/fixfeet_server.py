"""Local QA server: worktree code, release asset fallback, optional HEAD code baseline."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
ASSETS = Path('C:/Users/Admin/hp-world-work/rel/dist-solo')
BASELINE = {'js/main.js', 'js/world.js', 'js/npcs.js', 'js/npc4.js',
            'js/traffic.js', 'js/net/remote_avatars.js'}

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        u = urlsplit(self.path)
        rel = u.path.lstrip('/')
        if '..' in Path(rel).parts:
            self.send_error(403)
            return
        baseline = len(sys.argv) > 2 and sys.argv[2] == 'baseline'
        if baseline and rel in BASELINE:
            data = subprocess.check_output(['git', 'show', 'HEAD:' + rel], cwd=ROOT)
            self.send_response(200)
            self.send_header('Content-Type', 'text/javascript; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        if rel == 'assets/lechan.glb':
            data = b''.join((ASSETS / (rel + '.part' + str(i))).read_bytes() for i in (0, 1))
            self.send_response(200)
            self.send_header('Content-Type', 'model/gltf-binary')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        if not (ROOT / rel).is_file() and (ASSETS / rel).is_file():
            self.directory = str(ASSETS)
        self.path = u.path
        return super().do_GET()

class QAServer(ThreadingHTTPServer):
    # ESM imports arrive in bursts; the default backlog of 5 drops local QA requests.
    request_queue_size = 128

if __name__ == '__main__':
    QAServer(('127.0.0.1', int(sys.argv[1])), Handler).serve_forever()
