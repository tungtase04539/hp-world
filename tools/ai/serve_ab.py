"""QA server: worktree code plus existing approved local GLBs (no asset mutation)."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import sys
WORK=Path(__file__).resolve().parents[2]
ASSETS=Path('C:/Users/Admin/hp-world-work/pages/dist')
class Handler(SimpleHTTPRequestHandler):
 def translate_path(self,path):
  local=Path(super().translate_path(path))
  if not local.exists() and path.split('?')[0].endswith(('.glb','.glb.part0','.glb.part1')):
   candidate=ASSETS/path.split('?')[0].lstrip('/')
   if candidate.exists(): return str(candidate)
  return str(local)
 def log_message(self,*args): pass
ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1])),Handler).serve_forever()
