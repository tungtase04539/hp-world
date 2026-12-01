"""Independently reconcile the final report's main tables with streamed raw data."""
import argparse, collections, gzip, json
from pathlib import Path
import ijson
from traffic_cd8_run import OUT, ROOT, EVIDENCE, dump
from traffic_cd5_report import metrics, SAFETY


def raw_harness(path):
    values={};episodes=0
    with gzip.open(path,'rb') as f:
        for prefix,event,value in ijson.parse(f,use_float=True):
            if prefix=='cells.item.episodes.item.max' and event=='number':episodes+=value>120
            if prefix in ['cells.item.maxStationaryAnywhere','cells.item.maxCycleSeconds','cells.item.recovered'] and event=='number':
                values[prefix.rsplit('.',1)[1]]=value
    return {'max':values['maxStationaryAnywhere'],'episodes':episodes,'cycles':values['maxCycleSeconds'],'recovered':values['recovered']}


def table_rows(report,title):
    section=report.split('## '+title+'\n',1)[1].split('\n## ',1)[0]
    return [line for line in section.splitlines() if line.startswith('| ')][2:]


def main(report_path=None):
    with gzip.open(OUT/'REPORT_ANALYSIS.json.gz','rt',encoding='utf-8') as f:data=json.load(f)
    source=data['source'];checks=collections.Counter()
    for row in data['harness']:
        for version in ['live','CD5','CD8']:
            tier,index=row['tier'],row['bubble']
            path=(OUT/source/f'harness/t{tier}-b{index}.json.gz' if version=='CD8' else
                  EVIDENCE/f'cd6/seeded-harness/{version.lower()}-blob-t{tier}-b{index}.json.gz')
            actual=raw_harness(path)
            for metric,value in actual.items():
                assert abs(value-row['values'][version][metric])<1e-7,(path,metric,value,row['values'][version][metric])
                checks['harnessScalars']+=1
    rows={(r['tier'],r['seed'],r['area'],r['minutes']):r for r in data['final']['headline']}
    for path in (OUT/source).glob('matrix-*/*.json.gz'):
        if '.diag.' in path.name:continue
        tier,seed=map(lambda s:int(s[1:]),path.name.split('.')[0].split('-'))
        minutes=int(path.parent.name.split('-')[1])
        with gzip.open(path,'rb') as f:
            for area,result in enumerate(ijson.items(f,'results.item',use_float=True)):
                row=rows[tier,seed,area,minutes]
                assert metrics(result)==row['D'],path
                assert all(result['globalMetrics'].get(k,0)==row['safety'][k] for k in SAFETY),path
                checks['headlineCells']+=1
    classes=collections.Counter()
    with gzip.open(OUT/source/'locks/episodes.jsonl.gz','rt',encoding='utf-8') as f:
        for line in f:classes[json.loads(line)['classification']]+=1
    assert dict(classes)==data['classification']['counts']
    checks['classifiedEpisodes']=sum(classes.values())
    report=(report_path or ROOT/'docs/TRAFFIC-CD8_REPORT.md').read_text(encoding='utf-8')
    if report_path is None:assert report==(ROOT.parent/'traffic/TRAFFIC-CD8_REPORT.md').read_text(encoding='utf-8')
    for title,expected in [('Player-visible summary',len(data['playerVisible'])),
        ('Live / CD5 / CD8 wide-bubble harness',len(data['harness'])),
        ('Headline locks, recoveries and safety',len(rows)),
        ('Held-on-green: unchanged D4 and like-for-like decomposition',len(data['d4'])),
        ('Appendix: all worsening observations in piece A/B',len(data['pieceWorsenings']))]:
        assert len(table_rows(report,title))==expected,title
        checks['renderedTableRows']+=expected
    failed=[name for name,g in data['gates'].items() if not g['pass']]
    assert report.rstrip().endswith('STATUS: '+('NO-GO: '+'; '.join(failed) if failed else 'GO'))
    result={'source':source,'passed':True,'checks':dict(checks),'reportCopiesMatch':True if report_path is None else None}
    dump(OUT/('REPORT_AUDIT_DRAFT.json' if report_path else 'REPORT_AUDIT.json'),result);print(json.dumps(result))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--report',type=Path)
    main(parser.parse_args().report)
