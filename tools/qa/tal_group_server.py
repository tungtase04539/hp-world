"""GROUP QA only, port10450: reuse existing local asset server, hydrate two pinned blobs read-only."""
from urllib.parse import urlsplit
import os
import re
import subprocess
from fixfeet_server import Handler, QAServer, ROOT

PIN = re.search(r"ASSETS_SHA\s*=\s*['\"]([0-9a-f]{40})['\"]", (ROOT / 'js/assets.js').read_text(encoding='utf-8')).group(1)

class GroupHandler(Handler):
    def do_GET(self):
        rel = urlsplit(self.path).path.lstrip('/')
        if rel in ('assets/horizon/land.png', 'assets_lite/horizon/land.png'):
            data = subprocess.check_output(['git', 'show', f'{PIN}:{rel}'], cwd=ROOT)
            self.send_response(200)
            self.send_header('Content-Type', 'image/png')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

if __name__ == '__main__':
    QAServer(('127.0.0.1', int(os.environ.get('TAL_GROUP_QA_PORT', '10450'))), GroupHandler).serve_forever()
