"""TAL-UI QA: original release fallback plus exact pinned horizon blobs, no asset writes."""
import re
import subprocess
from urllib.parse import urlsplit
from fixfeet_server import Handler, QAServer, ROOT

PIN = re.search(r"export const ASSETS_SHA = '([a-f0-9]{40})'", (ROOT / 'js/assets.js').read_text(encoding='utf-8')).group(1)
CACHE = {}

class TalentHandler(Handler):
    def do_GET(self):
        rel = urlsplit(self.path).path.lstrip('/')
        if rel == 'favicon.ico':
            self.send_response(204)
            self.end_headers()
            return
        if re.fullmatch(r'assets(?:_lite)?/horizon/(?:(?:land|classes)\.png|(?:core|-?\d+_-?\d+)\.bin\.gz)', rel):
            if rel not in CACHE:
                CACHE[rel] = subprocess.check_output(['git', 'show', PIN + ':' + rel], cwd=ROOT)
            data = CACHE[rel]
            self.send_response(200)
            self.send_header('Content-Type', 'image/png' if rel.endswith('.png') else 'application/octet-stream')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

if __name__ == '__main__':
    QAServer(('127.0.0.1', 10410), TalentHandler).serve_forever()
