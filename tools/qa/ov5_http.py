"""Serve exactly the built artifact on loopback; admit bursty ESM imports."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import sys


class Server(ThreadingHTTPServer):
    request_queue_size = 128


if __name__ == '__main__':
    Server(('127.0.0.1', int(sys.argv[1])),
           partial(SimpleHTTPRequestHandler, directory=sys.argv[2])).serve_forever()
