"""QA-only server; hydrate pinned horizon bytes in memory, never change assets."""
import re
import subprocess
from urllib.parse import urlsplit
from fixfeet_server import Handler, QAServer, ROOT

sha = re.search(r"ASSETS_SHA\s*=\s*['\"]([0-9a-f]+)", (ROOT / 'js/assets.js').read_text(encoding='utf-8')).group(1)

class TalentBHandler(Handler):
    def do_GET(self):
        rel = urlsplit(self.path).path.lstrip('/')
        if rel in ('assets/horizon/land.png', 'assets_lite/horizon/land.png'):
            data = subprocess.check_output(['git', 'show', sha + ':' + rel], cwd=ROOT)
            self.send_response(200)
            self.send_header('Content-Type', 'image/png')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

if __name__ == '__main__':
    QAServer(('127.0.0.1', 10430), TalentBHandler).serve_forever()
