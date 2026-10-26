"""MECH8 functional evidence: pinned baseline JS/CSS, local release asset fallback."""
from fixfeet_server import Handler, QAServer, ROOT
import subprocess
import sys
from urllib.parse import urlsplit

BASE = {'js/map2/index.js', 'js/map2/render.js', 'js/phone/apps.js', 'css/phone.css'}
class MechHandler(Handler):
    def do_GET(self):
        rel = urlsplit(self.path).path.lstrip('/')
        if len(sys.argv) > 2 and sys.argv[2] == 'before' and rel in BASE:
            data = subprocess.check_output(['git', 'show', 'f26607594dd42d828d37c89b6b93fa3a7d8ff921:' + rel], cwd=ROOT)
            self.send_response(200)
            self.send_header('Content-Type', ('text/css' if rel.endswith('.css') else 'text/javascript') + '; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        return super().do_GET()

if __name__ == '__main__':
    QAServer(('127.0.0.1', int(sys.argv[1])), MechHandler).serve_forever()
