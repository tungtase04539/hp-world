"""CPU preservation checks and linear-skinning Wave deformation measurements."""
import json
import sys
from pathlib import Path
# The sibling CLI inspect.py must not shadow Python's inspect during NumPy imports.
_search = sys.path[:]
sys.path[:] = [p for p in sys.path if Path(p).resolve() != Path(__file__).parent.resolve()]
import inspect
sys.path[:] = _search
import numpy as np
from polish_common import GLB

ROOT = Path('C:/Users/Admin/hp-world-work/meshy')


def dense(g):
    j, w = g.attr('JOINTS_0'), g.attr('WEIGHTS_0')
    d = np.zeros((len(j), len(g.g['skins'][0]['joints'])))
    for k in range(4):
        np.add.at(d, (np.arange(len(j)), j[:, k]), w[:, k])
    return d


def slerp(a, b, t):
    a, b = np.array(a, float), np.array(b, float)
    a /= np.linalg.norm(a)
    b /= np.linalg.norm(b)
    dot = float(a @ b)
    if dot < 0:
        b, dot = -b, -dot
    dot = np.clip(dot, -1, 1)
    if dot > .9995:
        q = a*(1-t)+b*t
        return q/np.linalg.norm(q)
    angle = np.arccos(dot)
    return (np.sin((1-t)*angle)*a+np.sin(t*angle)*b)/np.sin(angle)


def trs(t, q, s):
    x, y, z, w = np.array(q)/np.linalg.norm(q)
    m = np.eye(4)
    m[:3, :3] = np.array([
        [1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
        [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
        [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]) @ np.diag(s)
    m[:3, 3] = t
    return m


def world_matrices(g, animation=None, seconds=43/30):
    nodes = g.g['nodes']
    values = {}
    if animation is not None:
        for ch in animation['channels']:
            sampler = animation['samplers'][ch['sampler']]
            times = g.array(sampler['input']).ravel()
            output = g.array(sampler['output'])
            mode = sampler.get('interpolation', 'LINEAR')
            assert mode in ['LINEAR', 'STEP'], f'Unsupported sampler {mode}'
            i = int(np.clip(np.searchsorted(times, seconds, side='right')-1, 0, len(times)-1))
            nxt = min(i+1, len(times)-1)
            blend = 0 if nxt == i else float(np.clip((seconds-times[i])/(times[nxt]-times[i]), 0, 1))
            path = ch['target']['path']
            if mode == 'STEP':
                value = output[i]
            elif path == 'rotation':
                value = slerp(output[i], output[nxt], blend)
            else:
                value = output[i]*(1-blend)+output[nxt]*blend
            values[(ch['target']['node'], path)] = value
    local = []
    for i, node in enumerate(nodes):
        if 'matrix' in node:
            assert not any(k[0] == i for k in values), 'Animated matrix node'
            local.append(np.array(node['matrix']).reshape(4, 4).T)
        else:
            local.append(trs(values.get((i, 'translation'), node.get('translation', [0, 0, 0])),
                             values.get((i, 'rotation'), node.get('rotation', [0, 0, 0, 1])),
                             values.get((i, 'scale'), node.get('scale', [1, 1, 1]))))
    parents = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}
    cache = {}
    def resolve(i):
        if i not in cache:
            cache[i] = resolve(parents[i]) @ local[i] if i in parents else local[i]
        return cache[i]
    return [resolve(i) for i in range(len(nodes))]


def deform(g, wave=False, clip=None, seconds=43/30):
    skin = g.g['skins'][0]
    animation = next(a for a in g.g['animations'] if a['name'] == (clip or 'Wave')) if wave or clip else None
    worlds = world_matrices(g, animation, seconds)
    ibm = g.array(skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
    matrices = np.array([worlds[n] @ ibm[i] for i, n in enumerate(skin['joints'])])
    p = np.column_stack((g.attr('POSITION'), np.ones(len(g.attr('POSITION')))))
    j, w = g.attr('JOINTS_0'), g.attr('WEIGHTS_0')
    out = np.zeros((len(p), 4))
    for k in range(4):
        out += np.einsum('nij,nj->ni', matrices[j[:, k]], p)*w[:, k, None]
    return out[:, :3]


def stretch(g, edges, clip='Wave', seconds=43/30):
    base, posed = deform(g), deform(g, clip=clip, seconds=seconds)
    original = np.linalg.norm(base[edges[:, 0]]-base[edges[:, 1]], axis=1)
    moved = np.linalg.norm(posed[edges[:, 0]]-posed[edges[:, 1]], axis=1)
    ratios = moved[original > 1e-7]/original[original > 1e-7]
    return {'edges': len(ratios), 'median': float(np.median(ratios)),
            'p95': float(np.percentile(ratios, 95)), 'max': float(ratios.max())}


def preserved_original_clips(original, current):
    old, new = GLB(original), GLB(current)
    for clip in old.g['animations']:
        after = next(a for a in new.g['animations'] if a['name'] == clip['name'])
        assert len(clip['channels']) == len(after['channels'])
        for ch in clip['channels']:
            name = old.g['nodes'][ch['target']['node']]['name']
            path = ch['target']['path']
            other = next(c for c in after['channels'] if new.g['nodes'][c['target']['node']]['name'] == name and c['target']['path'] == path)
            for key in ['input', 'output']:
                assert np.array_equal(old.array(clip['samplers'][ch['sampler']][key]), new.array(after['samplers'][other['sampler']][key])), 'Pre-polish clip changed'
    return [a['name'] for a in old.g['animations']]


def validate(before, after, triangles, size):
    b, a = GLB(before), GLB(after)
    tri = b.array(b.p['indices']).reshape(-1, 3)
    assert len(tri) == triangles
    assert np.array_equal(tri, a.array(a.p['indices']).reshape(-1, 3)), 'Triangle indices changed'
    assert np.array_equal(b.attr('TEXCOORD_0'), a.attr('TEXCOORD_0')), 'UV changed'
    assert b.g['nodes'] == a.g['nodes'], 'Node hierarchy/rest transform changed'
    assert b.g['skins'] == a.g['skins'], 'Skin descriptors changed'
    assert len(a.g['skins'][0]['joints']) == 24
    ibm = b.g['skins'][0]['inverseBindMatrices']
    assert np.array_equal(b.array(ibm), a.array(ibm)), 'Inverse bind matrices changed'
    assert b.g['animations'] == a.g['animations'], 'Animation descriptors changed'
    clips = [anim['name'] for anim in a.g['animations']]
    assert len(clips) == len(set(clips)) == 10
    for clip in a.g['animations']:
        if clip['name'] in ['Walk', 'Run', 'WalkHappy']:
            for channel in clip['channels']:
                if channel['target']['path']=='translation' and a.g['nodes'][channel['target']['node']]['name']=='Hips':
                    values=a.array(clip['samplers'][channel['sampler']]['output'])
                    # Blender sampling retains sub-micrometre roundoff (Armature scale .01).
                    assert np.ptp(values[:,[0,2]],axis=0).max()<1e-5, 'Locomotion root drift'
    for anim in b.g['animations']:
        for sampler in anim['samplers']:
            for key in ['input', 'output']:
                assert np.array_equal(b.array(sampler[key]), a.array(sampler[key])), 'Animation samples changed'
    assert b.g['materials'] == a.g['materials'], 'Original material descriptors changed'
    for key in ['textures', 'samplers']:
        assert b.g.get(key) == a.g.get(key), f'{key} descriptors changed'
    assert len(a.g['images']) == 3
    for i, image in enumerate(a.g['images']):
        assert image['mimeType'] == 'image/png'
        assert a.image(i).size == (size, size)
    bv = b.g['bufferViews'][b.g['images'][2]['bufferView']]
    av = a.g['bufferViews'][a.g['images'][2]['bufferView']]
    assert b.b[bv.get('byteOffset', 0):bv.get('byteOffset', 0)+bv['byteLength']] == a.b[av.get('byteOffset', 0):av.get('byteOffset', 0)+av['byteLength']], 'Metallic/roughness image changed'
    p, q = b.attr('POSITION'), a.attr('POSITION')
    displacement = np.linalg.norm(q-p, axis=1)
    assert np.isfinite(q).all() and displacement.max() < .015
    j, w = a.attr('JOINTS_0'), a.attr('WEIGHTS_0')
    assert w.shape[1] == 4 and j.shape == w.shape
    assert np.isfinite(w).all() and np.all(w >= 0) and np.all(j < 24)
    assert np.allclose(w.sum(1), 1, atol=2e-6), 'Non-normalized weights'
    original_dense, edited_dense = dense(b), dense(a)
    changed = np.max(np.abs(original_dense-edited_dense), axis=1) > 1e-7
    _, inverse = np.unique(np.round(p, 6), axis=0, return_inverse=True)
    seam_groups = np.unique(inverse[changed])
    for group in seam_groups:
        rows = edited_dense[inverse == group]
        assert np.max(np.abs(rows-rows[0])) < 2e-6, 'Edited seam weights differ'
    names = [a.g['nodes'][i]['name'] for i in a.g['skins'][0]['joints']]
    hand = sum(original_dense[:, names.index(name)] for name in ['LeftHand', 'RightHand']) > .45
    hand_tri = tri[np.any(hand[tri], axis=1)]
    old_cross = np.cross(p[hand_tri[:, 1]]-p[hand_tri[:, 0]], p[hand_tri[:, 2]]-p[hand_tri[:, 0]])
    new_cross = np.cross(q[hand_tri[:, 1]]-q[hand_tri[:, 0]], q[hand_tri[:, 2]]-q[hand_tri[:, 0]])
    valid = np.linalg.norm(old_cross, axis=1) > 1e-12
    inverted = int(np.sum(np.sum(old_cross[valid]*new_cross[valid], axis=1) <= 0))
    assert inverted == 0, 'Hand triangle inversion/collapse'
    h = p[:, 1].max()
    axilla = (np.abs(p[:, 0]) > .09*h)&(np.abs(p[:, 0]) < .28*h)&(p[:, 1] > .61*h)&(p[:, 1] < .84*h)
    edges = np.unique(np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), axis=1), axis=0)
    edges = edges[np.all(axilla[edges], axis=1)]
    motions = {}
    for clip in ['Wave', 'Phone', 'Run']:
        animation = next(x for x in a.g['animations'] if x['name'] == clip)
        duration = max(float(a.array(sampler['input']).max()) for sampler in animation['samplers'])
        samples = []
        for fraction in [.15, .5, .85]:
            old, new = stretch(b, edges, clip, duration*fraction), stretch(a, edges, clip, duration*fraction)
            assert new['p95'] < old['p95']*1.02, f'Large axilla regression in {clip}'
            samples.append({'seconds': duration*fraction, 'before_p95': old['p95'], 'after_p95': new['p95']})
        motions[clip] = samples
    return {'motion_regression_samples': motions, 'triangles': len(tri), 'bones': 24, 'clips': clips, 'png_dimensions': [size, size],
            'locomotion_in_place': True, 'max_position_change_m': float(displacement.max()), 'edited_weight_vertices': int(changed.sum()),
            'edited_seam_groups': len(seam_groups), 'hand_triangles': len(hand_tri), 'hand_inversions': inverted,
            'wave43': {'blender_frame': 43, 'seconds': 43/30, 'metric': 'posed edge length / rest edge length, local axilla',
                       'before': stretch(b, edges), 'after': stretch(a, edges)}, 'passed': True}


def main():
    report = {}
    for tier, count, size in [('full', 29900, 2048), ('lite', 14900, 1024)]:
        for sex in ['Nam', 'Nu']:
            current = ROOT/'web'/tier/f'N1_{sex}.glb'
            before = current.with_name(f'N1_{sex}_polish_input.glb')
            report[f'{sex}_{tier}'] = validate(before, current, count, size)
            report[f'{sex}_{tier}']['original_clips_byte_identical'] = preserved_original_clips(current.with_name(f'N1_{sex}_v3.glb'), current)
            (ROOT/'polish_validation.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
            print(json.dumps({f'{sex}_{tier}': report[f'{sex}_{tier}']}), flush=True)


if __name__ == '__main__':
    main()
