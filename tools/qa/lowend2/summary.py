"""Three independent cold boots per profile and arm. Run with the cold receipt directory."""
import csv
import gzip
import json
import math
import statistics
import sys
from collections import Counter
from pathlib import Path

root = Path(sys.argv[1])
median = statistics.median
base = '3f6909f79177fe60a8767b702d5e5c948a03a9cd'
components = {'base': [], 'a1': ['js/lm/place_signs.js'], 'a2': ['js/lm/centralstrip.js'],
              'a3': ['js/road_clearance.js', 'js/terrain.js'], 'default': []}


def pacing(intervals):
    frames = sorted(intervals)
    assert frames and frames[0] >= 0
    return {'frames': len(frames), 'fps50': 1000/median(frames),
            'fps5': 1000/frames[math.ceil(.95*len(frames))-1],
            'over50': sum(t > 50 for t in frames), 'over100': sum(t > 100 for t in frames),
            'worstMs': frames[-1]}


def stacks(file):
    with gzip.open(file) as stream:
        profile = json.load(stream)
    parents = {c: n['id'] for n in profile['nodes'] for c in n.get('children', [])}
    nodes = {n['id']: n['callFrame'] for n in profile['nodes']}
    tags = {}
    for node in nodes:
        groups = set()
        item = node
        while item is not None:
            call = nodes[item]
            url, name = call['url'], call['functionName']
            if url.endswith('/lm/centralstrip.js'):
                groups.add('strip')
            if url.endswith('/road_clearance.js'):
                groups.add('clearance')
            if url.endswith('/terrain.js'):
                groups.add('terrain')
                if name == 'indexedWaterSD':
                    groups.add('water')
            if url.endswith('/lm/place_signs.js') and name == 'groundAt':
                groups.add('signs')
            item = parents.get(item)
        tags[node] = groups
    stamp = profile['startTime']
    stamps = []
    for node, delta in zip(profile['samples'], profile['timeDeltas']):
        stamp += delta
        stamps.append((min(profile['endTime'], max(profile['startTime'], stamp)), node))
    previous = profile['startTime']
    costs = Counter()
    for stamp, node in sorted(stamps):
        for group in tags[node]:
            costs[group] += (stamp-previous)/1000
        previous = stamp
    return costs


def write(name, rows):
    with (root/name).open('w', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)


runs, medians = [], []
for profile in ['phone4','phone6']:
    for arm, overlay in components.items():
        cells = []
        for run in ['1','2','3']:
            directory = root/arm/profile/run
            d = json.loads((directory/'run.json').read_text())
            assert d['complete'] and not d['pageErrors'] and not d['httpErrors']
            assert d['boot']['tier'] == 1 and 'Metal' in d['boot']['gpu'] and len(d['playEnd']['signs']) == 29
            assert 'smooth=' not in d['url'] and d['overlay'] == overlay
            assert (d['build'] == base) == (arm != 'default')
            assert d['setup']['event']['active'] and d['routes']['night']['mounted'] == 'motorbike'
            rows = [r for part in d['routes'].values() for r in part['rows']]
            assert len(rows) == 288
            route = pacing([r[0] for r in rows])
            session = pacing([r[1] for r in d['continuousFrames']])
            boot = stacks(directory/'boot.cpuprofile.gz')
            play = stacks(directory/'play.cpuprofile.gz')
            values = {'readyS': d['boot']['ready']/1000, 'walkS': d['first']['move']/1000,
                      **route, **{'continuous_'+k:v for k,v in session.items()},
                      'bootStripMs':boot['strip'], 'bootClearanceMs':boot['clearance'],
                      'bootTerrainMs':boot['terrain'], 'bootIndexedWaterMs':boot['water'],
                      'playSignGroundMs':play['signs']}
            cells.append(values)
            runs.append({'arm':arm,'profile':profile,'run':run,'tier':d['boot']['tier'],
                         'gpu':d['boot']['gpu'],'build':d['build'],'overlayBuild':d.get('overlayBuild',''), **values})
        medians.append({'profile':profile, 'arm':arm, 'tier':d['boot']['tier'], 'gpu':d['boot']['gpu'],
                        **{k:round(median(row[k] for row in cells),3) for k in cells[0]}})
write('runs.csv', runs)
write('medians.csv', medians)
