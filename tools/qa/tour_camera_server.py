"""Public-solo fixture: same site-mode replacement as the release builder."""
from fixfeet_server import Handler, QAServer

class SoloHandler(Handler):
    def do_GET(self):
        if self.path.split('?')[0] == '/js/site_mode.js':
            data = b'export const PUBLIC_SOLO_SITE = true;\n'
            self.send_response(200)
            self.send_header('Content-Type', 'text/javascript')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            super().do_GET()

QAServer(('127.0.0.1', 11023), SoloHandler).serve_forever()
