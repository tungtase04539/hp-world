"""Bind auxiliary measurements to the exact selected runtime and declared runs."""
from shared import *
import hashlib,subprocess

def source_matches(root, files):
    root=Path(root)
    manifest=root/'manifest.json'
    return bool(manifest.exists() and read(manifest).get('files')==files and files=={
        str(p.relative_to(root)):digest(p) for p in (root/'js').rglob('*.js')})

def counterfactual_matches(root, final, old, new):
    root=Path(root);final=Path(final)
    if not (root/'manifest.json').exists() or not (final/'manifest.json').exists():return False
    files=dict(read(final/'manifest.json')['files']);code=(final/'js/traffic.js').read_text()
    if code.count(old)!=1:return False
    files['js/traffic.js']=hashlib.sha256(code.replace(old,new).encode()).hexdigest()
    return source_matches(root,files)

def inspect(label):
    source=SOURCES/label;manifest=OUT/label/'source-manifest.json'
    files=read(manifest)['files'] if manifest.exists() else {}
    checks={'sealedSource':bool(files) and source_matches(source,files)};inputs={};details={}
    def recorded(path):
        path=Path(path)
        if path.exists():inputs[str(path)]=digest(path);return read(path)
        return None
    protocol=recorded(OUT/label/'perf/protocol.json')
    pairs=recorded(OUT/label/'perf/pairs.json.gz')
    complete=recorded(OUT/label/'perf/complete.json')
    checks['performanceSource']=bool(protocol and source_matches(protocol['after'],files) and
        Path(protocol['before'])==SOURCES/'cd9-rebuilt' and
        source_matches(protocol['before'],read(SOURCES/'cd9-rebuilt/manifest.json')['files']))
    checks['performanceStateHashes']=bool(pairs and all(a['stateEqual'] for r in pairs for a in r['areas']))
    checks['declaredPerformancePairs']=bool(protocol and pairs and complete and protocol['frames']==48000 and protocol['warmupFrames']==600 and
        set(protocol['tiers'])=={1,2} and all(protocol['pairs'][str(t)]>=4 and
        sorted(r['pair'] for r in pairs if r['tier']==t)==list(range(protocol['pairs'][str(t)])) for t in [1,2]) and
        complete['pairs']==len(pairs))
    intervals=[]
    for path in OUT.rglob('*.run.json'):
        r=read(path)
        if r.get('started') is not None and r.get('ended') is not None:intervals.append((str(path),r['started'],r['ended']))
    overlaps=[]
    for path in (OUT/label/'perf').glob('*.run.json'):
        r=recorded(path)
        overlaps.extend({'timing':str(path),'other':name} for name,start,end in intervals if start<r['end'] and end>r['start'])
    raw_source_ok=bool(complete)
    if protocol and pairs:
        for row in pairs:
            for version in ['before','after']:
                raw=recorded(OUT/label/f'perf/t{row["tier"]}-p{row["pair"]}-{version}.json.gz')
                raw_source_ok=raw_source_ok and bool(raw and raw['root']==protocol[version] and raw['tier']==row['tier'] and
                    raw['seed']==1 and raw['frames']==48000 and raw['warmupFrames']==600)
    checks['performanceSource']=checks['performanceSource'] and raw_source_ok
    quiet=recorded(OUT/label/'perf/quiet-start.json')
    checks['quietPerformance']=bool(complete and quiet and quiet['locks']==5 and not quiet['activeSimulations'] and not overlaps)
    details['timingOverlaps']=overlaps
    motion=recorded(OUT/'analysis/cd11-motion.json.gz')
    checks['motionSource']=bool(motion and sorted(r['seed'] for r in motion)==[1,2,3] and all(
        r['afterLabel']==label and r['beforeLabel']==label+'-unfiltered' and
        all(Path(p).exists() and digest(p)==h for p,h in r['inputs'].items()) and
        read(OUT/f'motion/{label}-t3-s{r["seed"]}.json.gz')['root']==str(source) for r in motion))
    checks['motionCounterfactual']=counterfactual_matches(SOURCES/(label+'-unfiltered'),source,
        "const pose=a.type==='walk'?a:advanceTrafficPose(a,dt);",'const pose=a;')
    boot=recorded(OUT/'analysis/boot.json.gz')
    checks['bootSource']=bool(boot and source_matches(boot['protocol']['after'],files) and
        counterfactual_matches(boot['protocol']['before'],source,'const reuse=prepared?.roads===roads&&prepared.radius===PLAY_R;',
                              'const reuse=false; // Isolated CD11 boot counterfactual.'))
    checks['bootEquivalence']=bool(boot and len(boot['runs'])==20 and all(r[-2]==5 and r[-1] for r in boot['rows']))
    bridge=recorded(OUT/label/'bridge-geometry.json.gz')
    checks['bridgeGeometry']=bool(bridge and bridge['root']==str(source) and bridge['worldWired'] and bridge['controlsEqual'] and
        bridge['beforeHashes']['roadBatches']==bridge['afterHashes']['roadBatches'] and
        bridge['beforeHashes']['signalLines']==bridge['afterHashes']['signalLines'] and
        bridge['signalCounts'][0]==bridge['signalCounts'][1] and all(p['y'] is not None and abs(p['y']-r['after']['y'])<.15 for r in bridge['changed'] for p in r['samples']))
    bridge_motion=[recorded(OUT/label/f'bridge-motion-s{s}.json.gz') for s in [1,2,3]]
    checks['bridgeBodyClearance']=all(r and r['root']==str(source) and all(p['overlaps']==0 for p in r['motion']['probes'] if p['name']=='final') for r in bridge_motion)
    if not (source/'js/bridge_pavement.js').exists():
        del checks['bridgeGeometry'];del checks['bridgeBodyClearance']
        details['bridgeRepair']='Reverted; earlier body/support observations remain in the report and are not final acceptance.'
    changed=subprocess.check_output(['git','diff','--name-only',BASE],cwd=ROOT,text=True).splitlines()
    protected=[p for p in changed if p=='js/mapdata.js' or p in ['AGENTS.md','CLAUDE.md','.npmrc','.gitattributes','.gitmodules'] or
        any(x.lower()=='node_modules' or x.lower().startswith('.git') for x in Path(p).parts) or
        p.split('/')[0] in ['.claude','.codex','.vscode'] or p.lower().endswith('.glb') or (ROOT/p).is_symlink()]
    added=subprocess.check_output(['git','diff','--name-only','--diff-filter=A',BASE],cwd=ROOT,text=True).splitlines()
    protected.extend(p for p in added if p.split('/')[0] in ['assets','assets_lite'])
    checks['protectedFiles']=not protected;details['protectedFiles']=protected
    for path in [manifest,OUT/'tests'/f'{label}-all.json',OUT/'tests'/f'{label}-strict.json',OUT/'tests'/f'{BASE_TESTS}.json',OUT/'cd11-review.json']:
        recorded(path)
    return checks,details,inputs
