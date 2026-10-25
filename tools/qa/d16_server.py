"""Local QA only: overlay HEAD modules for a fair D16 baseline, reuse identical local assets."""
import http.server
import io
import subprocess
import sys
from pathlib import Path

port = int(sys.argv[1])
baseline = '--baseline' in sys.argv
original = {}
if baseline:
    for name in ['js/main.js', 'js/mapdata.js', 'js/world.js', 'js/roadnet.js', 'js/roadgraph.js', 'js/traffic.js']:
        original['/' + name] = subprocess.check_output(['git', 'show', '04077109f1f14805dff167d5a62f2b530663839a:' + name])

class Handler(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        path = self.path.split('?')[0]
        if path in original:
            data = original[path]
            self.send_response(200)
            self.send_header('Content-Type', 'text/javascript')
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            return io.BytesIO(data)
        return super().send_head()

class Server(http.server.ThreadingHTTPServer):
    # A busy Windows host can otherwise refuse bursts of ES-module requests (default backlog is only 5).
    request_queue_size = 128
    daemon_threads = True

Server(('127.0.0.1', port), Handler).serve_forever()
