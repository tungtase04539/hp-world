"""Read-only instrumented worktree server; shares fix-lamps provenance and asset fallback."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fixlamps_server import AuditHandler
from fixfeet_server import QAServer
class SweepHandler(AuditHandler):
    def do_GET(self):
        import os, subprocess
        if self.path.split('?')[0] == '/js/traffic.js' and os.environ.get('SWEEP_TRAFFIC_REV'):
            data=subprocess.check_output(['git','show',os.environ['SWEEP_TRAFFIC_REV']+':js/traffic.js'],cwd=Path(__file__).resolve().parents[3])
            self.send_response(200)
            self.send_header('Content-Type','text/javascript; charset=utf-8')
            self.send_header('Content-Length',str(len(data)))
            self.end_headers();self.wfile.write(data);return
        # Extend the existing instrumentation without writing generated/runtime code.
        original=self.wfile
        if self.path.split('?')[0] == '/js/world.js':
            import io
            capture=io.BytesIO()
            self.wfile=capture
            try: super().do_GET()
            finally: self.wfile=original
            raw=capture.getvalue()
            headers,body=raw.split(b'\r\n\r\n',1)
            body=b"import {scanGeometry} from '/tools/qa/sweep/geometry.js';\n"+body
            body=body.replace(b'  return world;',b'  world.sweepGeometry = scanGeometry(scene);\n  return world;')
            import re
            headers=re.sub(rb'Content-Length: \d+',b'Content-Length: '+str(len(body)).encode(),headers)
            original.write(headers+b'\r\n\r\n'+body)
            return
        super().do_GET()
if __name__ == '__main__':
    port=int(sys.argv[1])
    if not 10150 <= port <= 10159: raise ValueError('sweep ports: 10150..10159')
    QAServer(('127.0.0.1',port),SweepHandler).serve_forever()
