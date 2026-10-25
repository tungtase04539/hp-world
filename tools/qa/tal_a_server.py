"""A QA: existing release fallback plus exact pinned horizon blobs (no asset writes)."""
from urllib.parse import urlsplit
import subprocess
from fixfeet_server import Handler, QAServer, ROOT

class TalentAHandler(Handler):
    def do_GET(self):
        rel = urlsplit(self.path).path.lstrip('/')
        if rel in ('assets/horizon/land.png', 'assets_lite/horizon/land.png'):
            data = subprocess.check_output(['git', 'show', '6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae:' + rel], cwd=ROOT)
            self.send_response(200)
            self.send_header('Content-Type', 'image/png')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

if __name__ == '__main__':
    QAServer(('127.0.0.1', 10420), TalentAHandler).serve_forever()
