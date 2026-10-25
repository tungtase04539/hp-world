"""Serve this worktree with immutable storage assets, including new HLOD PNGs."""
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import re
import subprocess
import sys
from fixfeet_server import Handler, ROOT, QAServer

SHA = re.search(r"ASSETS_SHA\s*=\s*['\"]([a-f0-9]+)", (ROOT / 'js/assets.js').read_text(encoding='utf-8')).group(1)

class PinnedHandler(Handler):
    def do_GET(self):
        if urlsplit(self.path).path == '/home-review.html':
            self.path = '/tools/qa/home.html'
        rel = urlsplit(self.path).path.lstrip('/')
        if re.fullmatch(r'assets(?:_lite)?/horizon/(?:(?:land|classes)\.png|(?:core|-?\d+_-?\d+)\.bin\.gz)', rel) and not (ROOT / rel).is_file():
            data = subprocess.check_output(['git', 'show', SHA + ':' + rel], cwd=ROOT)
            self.send_response(200)
            self.send_header('Content-Type', 'image/png' if rel.endswith('.png') else 'application/octet-stream')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

if __name__ == '__main__':
    QAServer(('127.0.0.1', int(sys.argv[1])), PinnedHandler).serve_forever()
