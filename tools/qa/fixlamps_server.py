"""QA original scene before batching, with source locations; assets use local release fallback."""
import sys
import os
import subprocess
from pathlib import Path
from fixfeet_server import Handler, ROOT
from http.server import ThreadingHTTPServer
BASELINE_REV=os.environ.get('FIXLAMPS_BASELINE','4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481')

class AuditHandler(Handler):
    def do_GET(self):
        rel=self.path.split('?')[0].lstrip('/')
        if rel=='assets/lechan.glb' and (ROOT/rel).is_file():
            blob=(ROOT/rel).read_bytes();self.send_response(200);self.send_header('Content-Type','model/gltf-binary');self.send_header('Content-Length',str(len(blob)));self.end_headers();self.wfile.write(blob);return
        if rel.startswith(('assets/horizon/','assets_lite/horizon/')):
            p=Path('C:/Users/Admin/hp-world-work/rel/dist-merge')/rel
            if p.is_file():
                blob=p.read_bytes();self.send_response(200);self.send_header('Content-Type','image/png');self.send_header('Content-Length',str(len(blob)));self.end_headers();self.wfile.write(blob);return
        baseline=len(sys.argv)>2 and sys.argv[2]=='baseline'
        changed={'js/world.js','js/props.js','js/streetlife.js','js/clearance.js','js/trees.js','js/parcels.js'}
        if rel in ('js/world.js','js/trees.js') or (baseline and rel in changed):
            data = subprocess.check_output(['git','show',BASELINE_REV+':'+rel],cwd=ROOT).decode('utf-8') if baseline else (ROOT / rel).read_text(encoding='utf-8')
        else:
            super().do_GET();return
        if rel == 'js/world.js':
            data = "import {auditScene} from '/tools/qa/fixlamps_scene.js';\n" + data
            data = data.replace('  const colliders = [];', '''  const originalAdd = scene.add;
  scene.add = function(...objects) {
    const origin = (new Error().stack || '').split('\\n').slice(2,5).join(' | ');
    for (const object of objects) object.userData.placementSource ||= origin;
    return originalAdd.apply(this, objects);
  };
  const colliders = [];''',1)
            data = data.replace('  return world;','  world.placementAudit = auditScene(scene, world, THREE, LAND_H);\n  scene.add = originalAdd;\n  return world;')
        if rel=='js/trees.js':
            origin=" o={...o,placementSource:(new Error().stack||'').split('\\n').slice(2,5).join(' | ')};"
            for signature in ('export function plant(kind, x, z, o = {}) {','export function plantLocal(parent, lx, lz, kind, o = {}) {'):
                data=data.replace(signature,signature+origin)
            data=data.replace('src: o.src || 0,','placementSource: o.placementSource, src: o.src || 0,')
        encoded=data.encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type','text/javascript; charset=utf-8')
        self.send_header('Content-Length',str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1])),AuditHandler).serve_forever()
