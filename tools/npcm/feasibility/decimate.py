"""Collapse raw and skinned trial meshes, preserving UVs, materials and bone groups.
Run with the packet's Blender CPU command; writes only --out and --fixtures.
"""
from pathlib import Path
import argparse
import sys
import bpy
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_common import (reset, import_glb, mesh_objects, arrays, topology, hausdorff,
                            collapse, normalize_weights, validate_meshes, weld_uv_duplicates, pose, save_scene, export_fixture, dump, load)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--fixtures', type=Path, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    args.out.mkdir(parents=True, exist_ok=True)
    args.fixtures.mkdir(parents=True, exist_ok=True)
    manifest = load(args.input / 'MANIFEST.json')
    rests = load(args.out / 'rests.json')
    all_poses = load(args.out / 'poses.json')
    results = dict(schema='npcm-decimation/1', tool=bpy.app.version_string,
                   remesh={}, skinnedDecimate={str(n): {'bodies': {}} for n in [12000, 6000, 1500]})
    provenance = {}
    for sex in ['M', 'F']:
        subject = 'npc' + sex
        print('RAW_START', subject, flush=True)
        reset()
        raw_objects = import_glb(args.input / 'glb' / (subject + '_gen.glb'))
        raw = arrays(raw_objects)
        raw_topology = topology(*raw)
        uv_before = {o.name: len(o.data.uv_layers) for o in mesh_objects(raw_objects)}
        images_before = sorted((im.name, list(im.size)) for im in bpy.data.images if im.type == 'IMAGE')
        raw_weld = weld_uv_duplicates(raw_objects)
        collapse(raw_objects, 30000)
        local = arrays(raw_objects)
        local_topology = topology(*local)
        assert all(len(o.data.uv_layers) == uv_before[o.name] for o in mesh_objects(raw_objects)), 'UV layer lost'
        assert sorted((im.name, list(im.size)) for im in bpy.data.images if im.type == 'IMAGE') == images_before, 'texture changed'
        local_metric = {**local_topology, 'hausdorff': hausdorff(raw, local),
                        'uvLayersRetained': True, 'texturesRetained': True, 'coincidentWeld': raw_weld}
        save_scene(args.out / (subject + '_local.blend'))
        reset()
        remesh_name = subject + ('_remesh30k.glb' if sex == 'F' else '_remesh.glb')
        remesh_objects = import_glb(args.input / 'glb' / remesh_name)
        remesh = arrays(remesh_objects)
        meshy_metric = {**topology(*remesh), 'hausdorff': hausdorff(raw, remesh)}
        results['remesh'][subject] = dict(raw=raw_topology, local=local_metric, meshy=meshy_metric,
                                         deciding=(sex == 'F'), meshyTargetTris=30000 if sex == 'F' else 100000,
                                         units='original GLB world metres; no alignment or rescaling')
        dump(args.out / 'decimation.json', results)
        del raw, local, remesh
        for level in [12000, 6000, 1500]:
            print('SKIN_START', subject, level, flush=True)
            reset()
            objects = import_glb(args.input / 'glb' / (subject + '_rigged.glb'))
            meshes = mesh_objects(objects)
            rigs = [o for o in objects if o.type == 'ARMATURE']
            joint_names = sorted(rests[subject]['joints'])
            assert len(rigs) == 1 and sorted(b.name for b in rigs[0].data.bones) == joint_names
            walk = next(p for p in all_poses if p['source'] == subject and p['clip'] == 'Walk')
            states = [('rest', None), ('walk25', walk['samples'][1]['source']), ('walk75', walk['samples'][3]['source'])]
            original = {}
            for name, frame in states:
                pose(objects, frame, rests[subject])
                original[name] = arrays(meshes, evaluated=True)
            pose(objects, None, rests[subject])
            uv_count = [len(o.data.uv_layers) for o in meshes]
            weld = weld_uv_duplicates(meshes, split_nonmanifold=True)
            tris = collapse(meshes, level)
            mesh_validation = validate_meshes(meshes)
            tris = len(arrays(meshes)[1])
            assert [len(o.data.uv_layers) for o in meshes] == uv_count
            weights = normalize_weights(meshes, set(joint_names))
            deformation = {}
            pose_errors = {}
            for name, frame in states:
                pose_errors[name] = pose(objects, frame, rests[subject])
                deformation[name] = hausdorff(original[name], arrays(meshes, evaluated=True), seed=471)
            pose(objects, None, rests[subject])
            save_scene(args.out / f'{subject}_{level}.blend')
            item = dict(tris=tris, joints=len(joint_names), **weights, deformationHausdorff=deformation,
                        uvLayersRetained=True, sourceTris=int(len(original['rest'][1])),
                        coincidentWeld=weld,
                        meshValidation=mesh_validation,
                        maxPoseOriginErrorM=max(pose_errors.values()),
                        independentFromSource=True, poseMethod='joint world delta applied to imported rest matrices; includes ancestor scale')
            results['skinnedDecimate'][str(level)]['bodies'][subject] = item
            if level == 1500:
                target = 'trial_' + sex.lower() + '_l1.glb'
                export_fixture(objects, args.fixtures / target)
                provenance[target] = dict(input=subject + '_rigged.glb',
                    inputSha256=manifest['files']['glb/' + subject + '_rigged.glb']['sha256'],
                    transform='position-only weld at 1e-7 local units; split source edges with >2 faces without deleting faces; preserve every corner UV; independent COLLAPSE to <=1500 triangles; validate collapsed mesh before measurements/export; keep 24 joints; largest four bone weights renormalized; no textures, materials or animation',
                    tool='Blender ' + bpy.app.version_string + '; decimate.py')
            dump(args.out / 'decimation.json', results)
            print('SKIN_DONE', subject, level, tris, weights, flush=True)
    dump(args.out / 'provenance-skin.json', provenance)
    print('DECIMATION_DONE', flush=True)


if __name__ == '__main__':
    main()
