"""Download only pinned official Paint turbo + delight, with a disk reserve."""
import os
import json
import shutil
import urllib.request
from pathlib import Path

ROOT = Path('C:/Users/Admin/hp-world-work/char/h3d')
os.environ['HF_HOME'] = str(ROOT / 'hf')
os.environ['HF_HUB_DISABLE_XET'] = '1'
from huggingface_hub import hf_hub_download

REV = '9cd649ba6913f7a852e3286bad86bfa9a2d83dcf'
with urllib.request.urlopen(f'https://huggingface.co/api/models/tencent/Hunyuan3D-2/revision/{REV}?blobs=true', timeout=60) as r:
    meta = json.load(r)
assert meta['sha'] == REV
files = [f for f in meta['siblings'] if f['rfilename'].startswith((
    'hunyuan3d-paint-v2-0-turbo/', 'hunyuan3d-delight-v2-0/'))
    and f['rfilename'] != 'hunyuan3d-paint-v2-0-turbo/unet/diffusion_pytorch_model.bin']
dest = ROOT / 'hf' / 'paint-checkpoint'
def complete(f):
    path = dest / f['rfilename']
    return path.is_file() and path.stat().st_size == f['size']
remaining = sum(f['size'] for f in files if not complete(f))
if shutil.disk_usage(ROOT).free - remaining < 41 * 1024**3:
    raise SystemExit('STOP: checkpoint plus 1 GiB headroom would breach 40 GiB floor')
for f in files:
    if shutil.disk_usage(ROOT).free - f['size'] < 40 * 1024**3 and not complete(f):
        raise SystemExit('STOP: disk floor')
    print('DOWNLOAD', f['rfilename'], f['size'], flush=True)
    hf_hub_download('tencent/Hunyuan3D-2', f['rfilename'], revision=REV, local_dir=dest)
print('CHECKPOINT_READY', dest, flush=True)
