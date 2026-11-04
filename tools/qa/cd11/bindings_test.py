"""Standard-library self-tests for stale source and counterfactual rejection."""
import tempfile,unittest,json,hashlib,subprocess,sys
from pathlib import Path
from bindings import source_matches,counterfactual_matches

class BindingsTest(unittest.TestCase):
    def test_finalizer_help_uses_cd11_entrypoint(self):
        script=Path(__file__).with_name('conclude.py')
        result=subprocess.run([sys.executable,str(script),'--help'],capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stderr)
        self.assertIn('Finalize only a fully measured selection',result.stdout)
        self.assertNotIn('--draft',result.stdout)
    def test_source_files_must_match_manifest_and_content(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);(root/'js').mkdir();p=root/'js/traffic.js';p.write_text('original\n')
            files={'js/traffic.js':hashlib.sha256(p.read_bytes()).hexdigest()}
            (root/'manifest.json').write_text(json.dumps({'files':files}))
            self.assertTrue(source_matches(root,files))
            p.write_text('stale\n');self.assertFalse(source_matches(root,files))
            p.write_text('original\n');(root/'js/extra.js').write_text('extra')
            self.assertFalse(source_matches(root,files))
    def test_counterfactual_allows_only_declared_substitution(self):
        with tempfile.TemporaryDirectory() as tmp:
            roots=[Path(tmp)/name for name in ['final','counterfactual']]
            for root in roots:
                (root/'js').mkdir(parents=True);(root/'js/traffic.js').write_text('before; stable;\n')
            def seal(root):
                files={str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/'js').glob('*.js')}
                (root/'manifest.json').write_text(json.dumps({'files':files}))
            final,counterfactual=roots;seal(final)
            (counterfactual/'js/traffic.js').write_text('after; stable;\n');seal(counterfactual)
            self.assertTrue(counterfactual_matches(counterfactual,final,'before','after'))
            (counterfactual/'js/traffic.js').write_text('after; changed;\n');seal(counterfactual)
            self.assertFalse(counterfactual_matches(counterfactual,final,'before','after'))
            self.assertFalse(counterfactual_matches(counterfactual,final,'missing','after'))

if __name__=='__main__':unittest.main()
