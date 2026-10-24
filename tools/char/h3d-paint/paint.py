"""Paint existing reduced geometry. Stop on OOM; never substitute projection."""
import os
import sys
import time
import json
import shutil
import traceback
import threading
from pathlib import Path

ROOT = Path('C:/Users/Admin/hp-world-work/char/h3d')
sys.path.insert(0, str(ROOT / 'repo'))
os.environ['HF_HOME'] = str(ROOT / 'hf')
os.environ['HF_HUB_OFFLINE'] = '1'
os.environ['PYTHONDONTWRITEBYTECODE'] = '1'
import torch
import trimesh
from hy3dgen.texgen.pipelines import Hunyuan3DPaintPipeline, Hunyuan3DTexGenConfig
from hy3dgen.texgen.utils.dehighlight_utils import Light_Shadow_Remover
from hy3dgen.texgen.utils.multiview_utils import Multiview_Diffusion_Net
from diffusers import DiffusionPipeline, UNet2DConditionModel, LCMScheduler
from diffusers.utils.dynamic_modules_utils import get_class_from_dynamic_module
from safetensors.torch import load_file

class SafetensorsPaintPipeline(Hunyuan3DPaintPipeline):
    """Use the supplied FP16 safetensors with the checkpoint's exact UNet class.

    Upstream's custom from_pretrained hardcodes a separate 6.82 GiB FP32 .bin.
    Passing a strictly loaded UNet is a normal Diffusers component override.
    """
    def load_models(self):
        self.models['delight_model'] = Light_Shadow_Remover(self.config)
        folder = Path(self.config.multiview_ckpt_path)
        cls = get_class_from_dynamic_module(str(folder / 'unet'), 'modules.py', 'UNet2p5DConditionModel')
        unet_config = json.loads((folder / 'unet' / 'config.json').read_text())
        unet = cls(UNet2DConditionModel.from_config(unet_config))
        unet.load_state_dict(load_file(str(folder / 'unet' / 'diffusion_pytorch_model.safetensors')), strict=True)
        unet.to(dtype=torch.float16)
        model = Multiview_Diffusion_Net.__new__(Multiview_Diffusion_Net)
        model.device = self.config.device
        model.view_size = 512
        model.pipeline = DiffusionPipeline.from_pretrained(
            str(folder), custom_pipeline=str(ROOT / 'repo' / 'hy3dgen' / 'texgen' / 'hunyuanpaint'),
            unet=unet, torch_dtype=torch.float16, local_files_only=True)
        model.pipeline.scheduler = LCMScheduler.from_config(model.pipeline.scheduler.config, timestep_spacing='trailing')
        model.pipeline.set_turbo(True)
        model.pipeline.set_progress_bar_config(disable=False)
        self.models['multiview_model'] = model

report = {'status': 'loading', 'started_at_epoch': time.time(), 'offload': 'model CPU offload, attention slicing, VAE slicing/tiling', 'characters': []}
report_path = ROOT / 'paint-results.json'
start = time.perf_counter()
report_path.write_text(json.dumps(report,indent=2),encoding='utf-8')
torch.cuda.reset_peak_memory_stats()
def disk_watchdog():
    while True:
        if shutil.disk_usage(ROOT).free < 40 * 1024**3:
            report.update(status='disk_stop',error='STOP: C: below 40 GiB',total_seconds=time.perf_counter()-start)
            report_path.write_text(json.dumps(report,indent=2),encoding='utf-8')
            print('STOP: disk below 40 GiB',flush=True)
            os._exit(2)
        time.sleep(2)
threading.Thread(target=disk_watchdog,daemon=True).start()
try:
    if shutil.disk_usage(ROOT).free < 40 * 1024**3:
        raise RuntimeError('STOP: disk below 40 GiB')
    checkpoint = ROOT / 'hf' / 'paint-checkpoint'
    config = Hunyuan3DTexGenConfig(str(checkpoint / 'hunyuan3d-delight-v2-0'), str(checkpoint / 'hunyuan3d-paint-v2-0-turbo'), 'hunyuan3d-paint-v2-0-turbo')
    config.device = 'cpu'  # Upstream constructors otherwise move both models to CUDA before offload.
    pipe = SafetensorsPaintPipeline(config)
    for model in pipe.models.values():
        model.device = 'cuda'
        model.pipeline.enable_model_cpu_offload()
        model.pipeline.enable_attention_slicing('auto')
        model.pipeline.enable_vae_slicing()
        model.pipeline.enable_vae_tiling()
        # The custom Paint wrapper is a plain nn.Module; Diffusers does not recurse into it.
        wrapper = model.pipeline.unet
        if hasattr(wrapper, 'unet_dual'):
            wrapper.unet.set_attention_slice('auto')
            wrapper.unet_dual.set_attention_slice('auto')
    report['load_seconds'] = time.perf_counter() - start
    for cid in ('N1_Nam', 'N1_Nu'):
        if shutil.disk_usage(ROOT).free < 40 * 1024**3:
            raise RuntimeError('STOP: disk below 40 GiB')
        mesh = trimesh.load(ROOT / 'out' / f'{cid}.glb', force='mesh', process=False)
        mesh.visual = trimesh.visual.TextureVisuals()
        print('PAINT_START', cid, len(mesh.faces), flush=True)
        tick = time.perf_counter()
        painted = pipe(mesh, str(ROOT / 'input' / f'{cid}_front.png'))
        torch.cuda.synchronize()
        if shutil.disk_usage(ROOT).free < 40 * 1024**3:
            raise RuntimeError('STOP: disk below 40 GiB')
        painted.export(ROOT / 'out' / f'{cid}_paint_surface.glb')
        painted.visual.material.image.save(ROOT / 'out' / f'{cid}_paint_2048.png')
        entry = {'id': cid, 'seconds': time.perf_counter() - tick, 'triangles': len(painted.faces)}
        report['characters'].append(entry)
        print('PAINT_DONE', json.dumps(entry), flush=True)
    report['status'] = 'painted'
except Exception as exc:
    report['status'] = 'oom' if isinstance(exc, torch.cuda.OutOfMemoryError) else 'failed'
    report['error'] = str(exc)
    traceback.print_exc()
finally:
    report['total_seconds'] = time.perf_counter() - start
    report['peak_allocated_mib'] = torch.cuda.max_memory_allocated() / 1024**2
    report['peak_reserved_mib'] = torch.cuda.max_memory_reserved() / 1024**2
    report['free_bytes'] = shutil.disk_usage(ROOT).free
    report_path.write_text(json.dumps(report, indent=2), encoding='utf-8')
    print('PAINT_RESULT', json.dumps(report), flush=True)
if report['status'] != 'painted':
    raise SystemExit(1)
