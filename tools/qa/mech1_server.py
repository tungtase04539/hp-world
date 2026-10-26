"""Local worktree/assets server with explicit Git baseline for fishing captures."""
import sys
import subprocess
from fixfeet_server import Handler, QAServer, ROOT

class MechHandler(Handler):
    def do_GET(self):
        rel = self.path.split('?')[0].lstrip('/')
        if len(sys.argv) > 2 and sys.argv[2] == 'before' and rel in {'js/life2.js', 'js/shared/life2.js', 'css/life2.css'}:
            data = subprocess.check_output(['git', 'show', '802301bd1db378ae5b4a564195baae1d05db7797:' + rel], cwd=ROOT)
            self.send_response(200)
            self.send_header('Content-Type', 'text/css' if rel.endswith('.css') else 'text/javascript')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

QAServer(('127.0.0.1', int(sys.argv[1])), MechHandler).serve_forever()
