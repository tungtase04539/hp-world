"""Apply exported patches to real disposable trees; also runnable on the input exporter."""
import gzip
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

TOOL_ROOT = Path(__file__).resolve().parents[1] / 'cd10'
EXPORTER = Path(os.environ.get('CD11_EXPORT_SCRIPT', TOOL_ROOT / 'export_sources.py'))


def hashes(root):
    return {str(p.relative_to(root)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in (root / 'js').rglob('*.js')}


class ExportSourceTests(unittest.TestCase):
    def test_portable_patch_and_counterfactual_basis(self):
        with tempfile.TemporaryDirectory(prefix='cd11 export ') as temporary:
            root = Path(temporary)
            sources, output = root / 'sources', root / 'out'
            base = sources / 'base-repro'
            (base / 'js').mkdir(parents=True)
            (base / 'js/a.js').write_text('export const a=1;\n')
            (base / 'js/removed.js').write_text('export const removed=true;\n')
            candidate = sources / 'candidate'
            shutil.copytree(base, candidate)
            # A path in source text must survive header normalization unchanged.
            (candidate / 'js/a.js').write_text(f'export const a=2; // {base}/js/a.js\n')
            (candidate / 'js/removed.js').unlink()
            (candidate / 'js/added.js').write_text('export const added=true;\n')
            ablation = sources / 'candidate-no-reuse'
            shutil.copytree(candidate, ablation)
            (ablation / 'js/a.js').write_text(f'export const a=3; // {base}/js/a.js\n')
            for tree in (base, candidate, ablation):
                manifest = {'label': tree.name, 'files': hashes(tree)}
                if tree == ablation:
                    manifest.update(source=candidate.name, counterfactual='no-reuse')
                (tree / 'manifest.json').write_text(json.dumps(manifest))
                (output / tree.name).mkdir(parents=True)
                (output / tree.name / 'source-manifest.json').write_text(json.dumps(manifest))
            # Supply only paths/hash/write helpers, never import or mutate the observer.
            runner = '''import hashlib,json,pathlib,runpy,sys,types
module=types.ModuleType('common')
module.Path=pathlib.Path
module.SOURCES=pathlib.Path(sys.argv[1]);module.OUT=pathlib.Path(sys.argv[2])
module.digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def save(path,data):
 path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(data))
module.save=save;sys.modules['common']=module
sys.path.insert(0,sys.argv[4]);runpy.run_path(sys.argv[3])
'''
            result = subprocess.run(['python3', '-c', runner, str(sources), str(output),
                                     str(EXPORTER), str(TOOL_ROOT)], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            for origin, target in ((base, candidate), (candidate, ablation)):
                patch = gzip.decompress((output / target.name / 'source.patch.gz').read_bytes())
                applied = root / ('apply-' + target.name)
                shutil.copytree(origin, applied)
                result = subprocess.run(['git', 'apply', '-'], cwd=applied, input=patch, capture_output=True)
                self.assertEqual(result.returncode, 0, result.stderr.decode())
                self.assertEqual(hashes(applied), hashes(target))
                self.assertEqual(json.loads((target / 'manifest.json').read_text()),
                                 json.loads((output / target.name / 'source-manifest.json').read_text()))


if __name__ == '__main__':
    unittest.main()
