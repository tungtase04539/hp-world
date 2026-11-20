"""Summarise completed, movement-validated captures. Usage: python3 summary.py EVIDENCE_ROOT"""
import csv
import gzip
import json
import math
import statistics
import sys
from bisect import bisect_right
from collections import Counter, defaultdict
from pathlib import Path

root = Path(sys.argv[1])
MIB = 1024**2
median = statistics.median


def cpu_profile(path, navigation_start):
    with gzip.open(path) as stream:
        raw = json.load(stream)
    nodes = {n['id']: n for n in raw['nodes']}
    parents = {c: n['id'] for n in raw['nodes'] for c in n.get('children', ())}
    labels = {}
    for node in nodes:
        chain = []
        parent = node
        while parent in nodes:
            frame = nodes[parent]['callFrame']
            chain.append((frame['functionName'], frame['url']))
            parent = parents.get(parent)
        tags = set()
        for name, url in chain:
            if name == '(garbage collector)':
                tags.add('GC')
            if name in {'onFirstUse', 'compileAsync', 'getProgramInfoLog', 'getShaderInfoLog',
                        'linkProgram', 'compileShader'}:
                tags.add('shader')
            if '/js/lm/place_signs.js' in url and name == 'groundAt':
                tags.add('sign ground ray')
            if '/js/lm/centralstrip.js' in url:
                tags.add('central strip')
            if '/js/road_clearance.js' in url:
                tags.add('road clearance')
            if '/js/terrain.js' in url:
                tags.add('terrain')
            if '/js/ui/' in url or '/js/hud' in url:
                tags.add('HUD')
            if '/js/npc4.js' in url or '/js/traffic.js' in url:
                tags.add('background actors')
            if '/js/lm/' in url and '/place_signs' not in url:
                tags.add('landmarks')
            if 'GLTFLoader' in url or 'meshopt_decoder' in url:
                tags.add('GLB parse')
            if '/js/horizon_city' in url or '/js/assets.js' in url:
                tags.add('streaming')
            if '/js/audio' in url or '/js/sfx' in url:
                tags.add('audio')
            if name in {'projectObject', 'renderObject', 'WebGLRenderer.renderBufferDirect'}:
                tags.add('Three draw')
        labels[node] = sorted(tags)
    # V8 occasionally supplies negative deltas. Reconstruct and sort its timestamps.
    stamp = raw['startTime']
    samples = []
    for node, delta in zip(raw.get('samples', ()), raw.get('timeDeltas', ())):
        stamp += delta
        samples.append((max(raw['startTime'], min(stamp, raw['endTime'])), node))
    samples.sort(key=lambda sample: sample[0])
    previous = raw['startTime']
    result = []
    for stamp, node in samples:
        result.append(((previous/1e6-navigation_start)*1000, (stamp-previous)/1000, labels[node]))
        previous = stamp
    return result


def evidence(file):
    d = json.loads(file.read_text())
    if not d.get('complete') or not d.get('first', {}).get('move'):
        return
    tags = {}
    stalls = []
    navigation = d['stages']['ready']['NavigationStart']
    for phase in ('boot', 'play'):
        tagged = cpu_profile(file.with_name(phase+'.cpuprofile.gz'), navigation)
        inclusive = Counter()
        begin = max(0, (d['stages']['world']['Timestamp']-navigation)*1000) if phase=='play' else 0
        stop = ((d['stages']['night']['Timestamp']-navigation)*1000
                if phase=='play' else d['first']['firstInteractive'])
        for at, dt, kinds in tagged:
            dt = max(0, min(at+dt,stop)-max(at,begin))
            for group in kinds:
                inclusive[group] += dt
        tags[phase] = dict(inclusive.most_common())
        if phase == 'play':
            sample_ends = [at + dt for at, dt, _ in tagged]
            for name, part in d['routes'].items():
                start = part['start']
                for row in part['rows']:
                    end = start + row[0]
                    if row[0] > 100:
                        cost = Counter()
                        index = bisect_right(sample_ends, start)
                        while index < len(tagged):
                            at, dt, kinds = tagged[index]
                            if at >= end:
                                break
                            overlap = min(at+dt,end)-max(at,start)
                            for group in kinds:
                                cost[group] += overlap
                            index += 1
                        stalls.append({'route':name, 'ms':round(end-start,1), 'from':round(start,1),
                                       'sampledMs':{k:round(v,1) for k,v in cost.most_common(5)}})
                    start=end
    return d,tags,sorted(stalls,key=lambda x:-x['ms'])[:12]


def pacing(rows):
    frames = sorted(r[0] for r in rows)
    return {'fps50':1000/median(frames), 'fps5':1000/frames[math.ceil(.95*len(frames))-1],
            'over50':sum(t>50 for t in frames),'over100':sum(t>100 for t in frames),'frames':len(frames),
            'worstMs':frames[-1],'calls':median(r[1] for r in rows),'triangles':median(r[2] for r in rows),
            'textureCount':max(r[3] for r in rows),'geometryCount':max(r[4] for r in rows),
            'texMiB':max(r[5] for r in rows)/MIB,'geoMiB':max(r[6] for r in rows)/MIB,
            'heapMiB':max(r[7] for r in rows)/MIB,'renderDPR':median(r[8] for r in rows)}


def write_csv(name, rows):
    if rows:
        with (root/name).open('w', newline='') as stream:
            writer=csv.DictWriter(stream,fieldnames=list(rows[0]))
            writer.writeheader()
            writer.writerows(rows)


runs, routes, stalls, costs = [], [], [], []
for file in sorted(root.glob('*/*/*/run.json')):
    result = evidence(file)
    if not result:
        continue
    d,tags,hitches=result
    identity={k:d[k] for k in ['variant','profile','run']}
    identity.update(tier=d['boot']['tier'],gpu=d['boot']['gpu'])
    rows=[row for part in d['routes'].values() for row in part['rows']]
    boot=d['boot']; window=d['stages']['night']; start=d['stages']['world']
    run={**identity, **pacing(rows), 'readyMs':boot['ready'],'worldMs':d['first']['firstInteractive'],
         'inputMs':d['first']['move'],'inputLatencyMs':d['first']['inputLatency'],
         'netWorldMiB':d['netAtWorld']/MIB,'netMiB':sum(v['bytes'] for v in d['netFiles'].values())/MIB,
         'bootScriptMs':1000*d['stages']['ready']['ScriptDuration'],
         'bootStyleLayoutMs':1000*(d['stages']['ready']['LayoutDuration']+d['stages']['ready']['RecalcStyleDuration']),
         'bootGCMs':tags['boot'].get('GC',0),'playGCMs':tags['play'].get('GC',0),
         'playDrawMs':tags['play'].get('Three draw',0),
         'playShaderMs':tags['play'].get('shader',0),
         'bootTaskMs':1000*d['stages']['ready']['TaskDuration'],
         'playTaskMs':1000*(window['TaskDuration']-start['TaskDuration']),
         'scriptMs':1000*(window['ScriptDuration']-start['ScriptDuration']),
         'styleLayoutMs':1000*sum(window[i]-start[i] for i in ('LayoutDuration','RecalcStyleDuration')),
         'pageErrors':len(d['pageErrors']),'httpErrors':len(d['httpErrors'])}
    run['heapMiB']=max(run['heapMiB'],d['playEnd']['heap']/MIB)
    runs.append(run)
    for name,part in d['routes'].items():
        routes.append({**identity,'route':name,**pacing(part['rows'])})
    for phase,groups in tags.items():
        for group,ms in groups.items():
            costs.append({**identity,'phase':phase,'stack':group,'inclusiveMs':round(ms,1)})
    stalls.extend({**identity,**h} for h in hitches)

write_csv('runs.csv',runs)
write_csv('routes.csv',routes)
write_csv('sampled-stacks.csv',costs)
(root/'long-frames.json').write_text(json.dumps(stalls,indent=1)+'\n')
for data,grouping,name in ((runs,['variant','profile','tier','gpu'],'medians.csv'),
                           (routes,['variant','profile','tier','gpu','route'],'route-medians.csv')):
    groups=defaultdict(list)
    for row in data:
        groups[tuple(row[key] for key in grouping)].append(row)
    aggregated=[]
    for keys,values in groups.items():
        entry=dict(zip(grouping,keys))
        entry['n']=len(values)
        for key,value in values[0].items():
            if key not in grouping and isinstance(value,(int,float)):
                entry[key]=round(median(row[key] for row in values),3)
        aggregated.append(entry)
    write_csv(name,aggregated)
print('Completed cold runs:',len(runs))
