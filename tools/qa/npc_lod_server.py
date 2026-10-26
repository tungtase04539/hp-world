"""Serve current worktree code with previously staged, pinned local assets."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote
import sys

ROOT = Path(__file__).resolve().parents[2]
ASSETS = Path('C:/Users/Admin/AppData/Local/Temp/npc4prod-pages')


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def translate_path(self, path):
        local = Path(super().translate_path(path))
        rel = unquote(urlsplit(path).path).lstrip('/')
        candidate = (ASSETS / rel).resolve()
        if not local.is_file() and candidate.is_relative_to(ASSETS) and candidate.is_file():
            return str(candidate)
        return str(local)


class Server(ThreadingHTTPServer):
    request_queue_size = 128


if __name__ == '__main__':
    port = int(sys.argv[1])
    if not 12060 <= port <= 12079:
        raise ValueError('NPC-LOD QA requires port 12060-12079')
    Server(('127.0.0.1', port), Handler).serve_forever()
