"""Serve the phone harness at the game root so legacy asset URLs resolve normally."""
from http.server import ThreadingHTTPServer
from urllib.parse import urlsplit
import sys
from fixfeet_server import Handler


class HomeHandler(Handler):
    def do_GET(self):
        if urlsplit(self.path).path == '/home-review.html':
            self.path = '/tools/qa/home.html'
        super().do_GET()


if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1])), HomeHandler).serve_forever()
