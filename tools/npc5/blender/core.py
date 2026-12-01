"""NPC5 CPU build/export kernel. Import performs no filesystem or Blender IO.

GLB is assembled from the original rig/clip bytes, never from an armature
round-trip. Blender supplies image decoding, the editable scene, and fixtures.
See docs/v2/NPC5_BUILD.md for the public export_family/part contract.
"""
import argparse
import copy
import hashlib
import importlib
import json
import math
import re
from pathlib import Path
import struct
import sys
import zlib

FAMILIES = ("body", "pilot", "garments", "hair", "overlays", "headwear", "props_a", "props_b")
SEED = 0
COMPONENTS = {5120: ("b", 1), 5121: ("B", 1), 5122: ("h", 2),
              5123: ("H", 2), 5125: ("I", 4), 5126: ("f", 4)}
WIDTHS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def stable_json(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf8")


def rounded(value):
    if isinstance(value, float):
        if not math.isfinite(value):
            raise ValueError("NONFINITE_MANIFEST")
        return round(value, 9) + 0.0
    if isinstance(value, dict):
        return {k: rounded(v) for k, v in value.items()}
    if isinstance(value, (tuple, list)):
        return [rounded(v) for v in value]
    return value


def read_glb(data):
    if len(data) < 28 or struct.unpack_from("<3I", data) != (0x46546C67, 2, len(data)):
        raise ValueError("GLB_HEADER")
    at, document, binary = 12, None, None
    while at < len(data):
        length, kind = struct.unpack_from("<2I", data, at)
        at += 8
        if length % 4 or at + length > len(data):
            raise ValueError("GLB_CHUNK")
        chunk = data[at:at + length]
        if kind == 0x4E4F534A and document is None:
            document = json.loads(chunk)
        elif kind == 0x004E4942 and binary is None:
            binary = chunk
        else:
            raise ValueError("GLB_CHUNK")
        at += length
    if document is None or binary is None or len(document.get("buffers", [])) != 1:
        raise ValueError("GLB_BUFFER")
    if document["buffers"][0].get("uri") or document.get("extensionsRequired"):
        raise ValueError("GLB_COMPRESSED_OR_EXTERNAL_SOURCE")
    return document, binary[:document["buffers"][0]["byteLength"]]


def accessor(document, binary, index):
    import numpy as np
    a = document["accessors"][index]
    v = document["bufferViews"][a["bufferView"]]
    if a.get("sparse") or v.get("extensions") or v["buffer"] != 0:
        raise ValueError("ACCESSOR_LAYOUT")
    dtype = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]]
    size = np.dtype(dtype).itemsize
    width = WIDTHS[a["type"]]
    offset = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    stride = v.get("byteStride", width * size)
    end = offset + max(0, a["count"] - 1) * stride + (width * size if a["count"] else 0)
    if end > v.get("byteOffset", 0) + v["byteLength"] or end > len(binary):
        raise ValueError("ACCESSOR_BOUNDS")
    out = np.ndarray((a["count"], width), dtype, binary, offset=offset,
                     strides=(stride, size)).copy()
    if not np.isfinite(out).all():
        raise ValueError("NONFINITE_ATTRIBUTE")
    if a.get("normalized"):
        maximum = {5120: 127, 5121: 255, 5122: 32767, 5123: 65535}[a["componentType"]]
        out = np.maximum(-1, out.astype(np.float64) / maximum)
    return out


class GLB:
    """Append-only writer. All original accessors, rest and clips retain bytes."""
    def __init__(self, document=None, binary=b""):
        self.document = copy.deepcopy(document) if document else {
            "asset": {"version": "2.0", "generator": "NPC5 CPU kernel v2"},
            "buffers": [{"byteLength": 0}], "bufferViews": [], "accessors": []}
        self.binary = bytearray(binary)

    def view(self, data, target=None):
        while len(self.binary) % 4:
            self.binary.append(0)
        v = {"buffer": 0, "byteOffset": len(self.binary), "byteLength": len(data)}
        if target:
            v["target"] = target
        self.binary.extend(data)
        self.document["bufferViews"].append(v)
        return len(self.document["bufferViews"]) - 1

    def array(self, rows, kind="VEC3", component=5126, bounds=False):
        import numpy as np
        dtype = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[component]
        arr = np.asarray(rows, dtype=dtype).reshape(-1, WIDTHS[kind])
        if not np.isfinite(arr).all():
            raise ValueError("NONFINITE_ATTRIBUTE")
        a = {"bufferView": self.view(arr.tobytes()), "componentType": component,
             "count": len(arr), "type": kind}
        if bounds and len(arr):
            a.update(min=arr.min(axis=0).tolist(), max=arr.max(axis=0).tolist())
        self.document["accessors"].append(a)
        return len(self.document["accessors"]) - 1

    def finish(self):
        self.document["buffers"] = [{"byteLength": len(self.binary)}]
        j = stable_json(self.document)
        j += b" " * (-len(j) % 4)
        b = bytes(self.binary) + b"\0" * (-len(self.binary) % 4)
        return (struct.pack("<5I", 0x46546C67, 2, 28 + len(j) + len(b), len(j), 0x4E4F534A)
                + j + struct.pack("<2I", len(b), 0x004E4942) + b)


def png_bytes(pixels):
    """Deterministic PNG, unfiltered rows, no time/host/colour-profile metadata."""
    import numpy as np
    p = np.asarray(pixels, dtype=np.uint8)
    if p.ndim == 2:
        p = p[:, :, None]
    h, w, channels = p.shape
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
    raw = b"".join(b"\0" + row.tobytes() for row in p)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">2I5B", w, h, 8,
            {1: 0, 2: 4, 3: 2, 4: 6}[channels], 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def write_immutable(root, relative, data):
    if not isinstance(relative, str) or not re.fullmatch(r"[A-Za-z0-9_./-]+", relative):
        raise ValueError("OUTPUT_PATH")
    p = Path(relative)
    if p.is_absolute() or ".." in p.parts or not p.parts:
        raise ValueError("OUTPUT_PATH")
    file = Path(root) / p
    file.parent.mkdir(parents=True, exist_ok=True)
    if file.exists():
        if file.read_bytes() != data:
            raise ValueError("IMMUTABLE_OUTPUT_MISMATCH: " + relative)
    else:
        with file.open("xb") as stream:
            stream.write(data)
    return {"path": p.as_posix(), "bytes": len(data), "sha256": sha(data)}


def socket_anchors(document, sockets):
    """D4 offsets are local-axis metres; inverse world scale, no second rig scale."""
    from mathutils import Matrix, Quaternion, Vector
    parents = {c: i for i, n in enumerate(document["nodes"]) for c in n.get("children", [])}
    cache = {}
    def world(i):
        if i not in cache:
            n = document["nodes"][i]
            if "matrix" in n:
                local = Matrix([n["matrix"][i:i + 4] for i in range(0, 16, 4)]).transposed()
            else:
                x, y, z, w = n.get("rotation", [0, 0, 0, 1])
                local = Matrix.LocRotScale(Vector(n.get("translation", [0, 0, 0])),
                    Quaternion((w, x, y, z)), Vector(n.get("scale", [1, 1, 1])))
            cache[i] = world(parents[i]) @ local if i in parents else local
        return cache[i]
    result = []
    for s in sockets:
        i = next(i for i, n in enumerate(document["nodes"]) if n.get("name") == s["bone"])
        matrix = world(i)
        offset = s.get("offset")
        if offset is None:
            result.append({"id": s["id"], "bone": s["bone"], "local": None,
                           "grip": "setHold", "diameterM": 0.023})
            continue
        # Extract orientation without source scale, then map metre displacement
        # back through the complete inverse linear transform.
        direction = matrix.to_quaternion().to_matrix() @ Vector(offset)
        local = matrix.to_3x3().inverted() @ direction
        result.append({"id": s["id"], "bone": s["bone"], "offsetM": offset,
                       "local": list(local), "worldM": list(matrix.translation + direction)})
    return rounded(result)


def save_blend(glb_path, blend_path, ranges):
    import bpy
    if Path(blend_path).exists():
        raise ValueError("IMMUTABLE_BLEND_EXISTS")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.engine = "CYCLES"
    bpy.context.scene.cycles.device = "CPU"
    bpy.context.scene.cycles.seed = SEED
    bpy.context.scene.render.threads_mode = "FIXED"
    bpy.context.scene.render.threads = 4
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1
    bpy.ops.import_scene.gltf(filepath=str(glb_path), merge_vertices=False)
    for ob in bpy.data.objects:
        if ob.type == "ARMATURE":
            ob.data.pose_position = "REST"
        if ob.type == "MESH" and ob.data.shape_keys:
            for name, interval in ranges.items():
                key = ob.data.shape_keys.key_blocks.get(name)
                if key:
                    key.slider_min, key.slider_max = interval
                    key.value = 0
    bpy.context.scene["npc5Seed"] = SEED
    bpy.context.scene["npc5AuthoritativeRig"] = "GLB original rest/inverse-bind/clip bytes"
    bpy.ops.file.pack_all()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path), check_existing=False, compress=True)


def export_family(family, sources, d4, upstream, out, context=None, builders=None):
    """Export immutable Part records and FAMILY.json; see NPC5_BUILD.md.

    A builder returns {parts, textures, evidence}. The shared kernel owns paths,
    source/tool provenance and deterministic serialization. Other NK1 owners may
    inject builders; this delivery implements body only, with explicit failure
    for an uninstalled family instead of emitting placeholder assets.
    """
    if family not in FAMILIES:
        raise ValueError("UNKNOWN_FAMILY")
    registry = dict(builders or {})
    if family == "body" and family not in registry:
        sys.dont_write_bytecode = True
        module_dir = str(Path(__file__).resolve().parent)
        if module_dir not in sys.path:
            sys.path.insert(0, module_dir)
        registry[family] = importlib.import_module("body").build_body
    if family not in registry:
        raise ValueError("FAMILY_BUILDER_MISSING: " + family)
    root = Path(out)
    root.mkdir(parents=True, exist_ok=True)
    result = registry[family](sources=sources, d4=d4, upstream=upstream, out=root, context=context or {})
    if not result.get("parts"):
        raise ValueError("EMPTY_FAMILY")
    import bpy
    import numpy as np
    record = rounded({"schema": "npc5-family/2", "family": family,
                      "seed": SEED, "toolVersions": {"blender": bpy.app.version_string,
                      "python": sys.version.split()[0], "numpy": np.__version__, "zlib": zlib.ZLIB_VERSION}, **result})
    write_immutable(root, "FAMILY.json", stable_json(record) + b"\n")
    return record


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--family", choices=FAMILIES, required=True)
    parser.add_argument("--sources", required=True)
    parser.add_argument("--d4", required=True)
    parser.add_argument("--upstream")
    parser.add_argument("--out", required=True)
    parser.add_argument("--context", required=True)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    context = json.loads(Path(args.context).read_text(encoding="utf8"))
    export_family(args.family, args.sources, args.d4, args.upstream, args.out, context)
    print("NPC5_EXPORT family=" + args.family + " cpu=4 gpu=0")


if __name__ == "__main__":
    main()
