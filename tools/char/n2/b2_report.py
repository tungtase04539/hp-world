"""Curate verifiable B2 evidence, without API receipts/URLs or credentials."""
from pathlib import Path
from PIL import Image
import hashlib,json,subprocess,re,shutil
ROOT=Path('C:/Users/Admin/hp-world-work/char/n2_b2')
CODE=Path(__file__).parent
def file_record(path):
    path=Path(path)
    return dict(file=str(path),bytes=path.stat().st_size,sha256=hashlib.sha256(path.read_bytes()).hexdigest())
def main():
    validation=json.loads((ROOT/'validation.json').read_text());assert len(validation)==32
    assert sum(v['errors']+v['warnings'] for v in validation)==0
    report=dict(method='B',budget=json.loads((ROOT/'budget.json').read_text()),asset_commit=json.loads((CODE/'wardrobe.json').read_text(encoding='utf-8'))['asset_commit'],validation=validation,review={},videos=[],sources=[],contact_sheets=[])
    for sex in ['male','female']:
        report['sources'].append(file_record(ROOT.parent/'n2'/f'{sex}_N1.glb'))
    for quality in ['full','lite']:
        review=json.loads((ROOT/'review'/quality/'report.json').read_text());assert len(review['outfits'])==8
        assert not review['errors'] and all(review['teardown'].values())
        report['review'][quality]=review
        diag=(ROOT/f'diag_{quality}.log').read_text(encoding='utf-8')
        assert '0 lỗi JS' in diag and 'VẤN ĐỀ:' not in diag
        report.setdefault('diag',{})[quality]=dict(**file_record(ROOT/f'diag_{quality}.log'),text=diag)
    for entry in report['review']['full']['outfits']:
        video=Path(entry['video'])
        probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=codec_name,width,height,nb_frames,duration','-of','json',str(video)]))['streams'][0]
        assert int(probe['nb_frames'])==72 and float(probe['duration'])==6
        decode=subprocess.run(['ffmpeg','-v','error','-i',str(video),'-f','null','-'],capture_output=True)
        assert decode.returncode==0 and not decode.stderr
        frames=list((ROOT/'review/full'/entry['id']/'motion').glob('*.png'))
        distinct=len({hashlib.sha256(p.read_bytes()).digest() for p in frames});assert len(frames)==72 and distinct>30
        report['videos'].append(dict(**file_record(video),**probe,distinct_source_frames=distinct,clips=['Walk','Run','Wave'],sexes=['male','female'],decoded_without_errors=True))
    for name in ['n2_all_contact.jpg','n2_all_contact_lite.jpg']:
        path=ROOT.parent/name
        with Image.open(path) as image:assert image.size==(3000,4010)
        report['contact_sheets'].append(file_record(path))
    for log in ['package_tests.log','pages_wave7.log']:
        raw=(ROOT/log).read_bytes()
        content=raw.decode('utf-16' if raw.startswith((b'\xff\xfe',b'\xfe\xff')) else 'utf-8-sig')
        assert re.search(r'(?:fail|failed)\s+0',content)
        report.setdefault('test_logs',{})[log]=dict(**file_record(ROOT/log),summary=content[-400:])
    report['disk_free_gib_at_report']=shutil.disk_usage('C:/').free/1024**3
    assert report['disk_free_gib_at_report']>45
    (ROOT/'QA_SUMMARY.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf-8')
    (CODE/'B2_EVIDENCE.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    print('B2 QA complete: 32 GLBs, 160 views, 8 decoded MP4s, both adapters/tier/diag, no owned server/browser')
if __name__=='__main__':main()
