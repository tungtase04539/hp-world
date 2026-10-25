"""Local QA only: existing release fallback plus immutable pinned horizon texture."""
import re
import subprocess
import sys
from urllib.parse import urlsplit
from http.server import ThreadingHTTPServer
from fixfeet_server import Handler as Base, ROOT

SHA = re.search(r"ASSETS_SHA\s*=\s*['\"]([a-f0-9]+)", (ROOT / 'js/assets.js').read_text(encoding='utf-8')).group(1)
class Handler(Base):
    def do_GET(self):
        rel = urlsplit(self.path).path.lstrip('/')
        if rel.startswith(('assets/horizon/', 'assets_lite/horizon/')) and '..' not in rel and not (ROOT / rel).exists():
            try:
                data = subprocess.check_output(['git', 'show', f'{SHA}:{rel}'], cwd=ROOT)
            except subprocess.CalledProcessError:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header('Content-Type', 'image/png' if rel.endswith('.png') else 'application/octet-stream')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()
if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1])), Handler).serve_forever()
