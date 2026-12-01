"""Read official HF metadata only; never download weights during preflight."""
import json
import shutil
import urllib.request
from pathlib import Path

ROOT = Path('C:/Users/Admin/hp-world-work/char/h3d')
REVISION = '9cd649ba6913f7a852e3286bad86bfa9a2d83dcf'
URL = f'https://huggingface.co/api/models/tencent/Hunyuan3D-2/revision/{REVISION}?blobs=true'
with urllib.request.urlopen(URL, timeout=60) as response:
    metadata = json.load(response)
assert metadata['sha'] == REVISION
files = [f for f in metadata['siblings'] if f['rfilename'].startswith((
    'hunyuan3d-paint-v2-0-turbo/', 'hunyuan3d-delight-v2-0/'))
    and f['rfilename'] != 'hunyuan3d-paint-v2-0-turbo/unet/diffusion_pytorch_model.bin']
# Turbo text_encoder and VAE have only .bin weights; retain those.
needed = sum(f['size'] for f in files)
free = shutil.disk_usage(ROOT).free
floor = 40 * 1024**3  # conservative interpretation: 40 GiB
result = dict(repo='tencent/Hunyuan3D-2', revision=REVISION,
              free_bytes=free, required_download_bytes=needed,
              projected_free_bytes=free-needed, floor_bytes=floor,
              disk_ok=free-needed >= floor,
              files=[{'path': f['rfilename'], 'bytes': f['size']} for f in files])
out = ROOT / 'paint-preflight.json'
out.write_text(json.dumps(result, indent=2), encoding='utf-8')
print(json.dumps({k: v for k, v in result.items() if k != 'files'}, indent=2))
if not result['disk_ok']:
    raise SystemExit('STOP: complete official checkpoints would leave less than 40 GiB; no weights downloaded')
