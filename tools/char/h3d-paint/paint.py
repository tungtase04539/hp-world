"""FP16 CUDA worker; always launch via guard.py."""
import gc
import json
import os
import re
from pathlib import Path
import signal
import sys
import time
import traceback
from guard import ROOT, check
os.environ['HF_HOME'] = str(ROOT/'hf')
os.environ['HF_HUB_OFFLINE'] = '1'
os.environ['TRANSFORMERS_OFFLINE'] = '1'
sys.path.insert(0, str(ROOT/'repo'))
started = time.perf_counter()
report = dict(status='loading', started_at_epoch=time.time(), characters=[], offload='none',
              loading='meta + per-tensor FP16 CUDA; bin mmap weights_only',
              delight='separate stage; fully released before Paint')
report_path = ROOT/'paint-results.json'
def save():
    report['total_seconds'] = time.perf_counter()-started
    report_path.write_text(json.dumps(report, indent=2), encoding='utf-8')
def interrupted(*_):
    raise RuntimeError('RESOURCE_STOP requested by external supervisor')
signal.signal(signal.SIGBREAK, interrupted)
save()
try:
    check('torch import')
    import torch
    import trimesh
    from PIL import Image, ImageOps
    from accelerate import init_empty_weights
    from accelerate.utils import set_module_tensor_to_device
    from diffusers import (DiffusionPipeline, UNet2DConditionModel, AutoencoderKL,
                           StableDiffusionInstructPix2PixPipeline, EulerAncestralDiscreteScheduler, LCMScheduler)
    from diffusers.utils.dynamic_modules_utils import get_class_from_dynamic_module
    from transformers import CLIPTextConfig, CLIPTextModel, CLIPTokenizer, CLIPImageProcessor
    from safetensors import safe_open
    from hy3dgen.texgen.pipelines import Hunyuan3DPaintPipeline, Hunyuan3DTexGenConfig
    from hy3dgen.texgen.utils.dehighlight_utils import Light_Shadow_Remover
    from hy3dgen.texgen.utils.multiview_utils import Multiview_Diffusion_Net
    from hy3dgen.texgen.hunyuanpaint.pipeline import HunyuanPaintPipeline
except Exception as exc:
    report.update(status='resource_stop' if 'RESOURCE_STOP' in str(exc) else 'import_failed', error=repr(exc))
    save()
    traceback.print_exc()
    raise SystemExit(1)
checkpoint = ROOT/'hf'/'paint-checkpoint'
folder = checkpoint/'hunyuan3d-paint-v2-0-turbo'
def release():
    gc.collect()
    torch.cuda.empty_cache()
def load_tensorwise(model, path):
    """Strict keys/shapes, no initialized CPU weights or copied full state dict."""
    check('weights '+str(path))
    expected = model.state_dict()
    if path.suffix == '.safetensors':
        with safe_open(str(path), framework='pt', device='cpu') as weights:
            extras = set(weights.keys())-set(expected)
            if extras and path.parent.name == 'unet':
                # Checkpoint carries dormant IP-adapter parameters absent from shipped
                # wrapper. Preserve every tensor, but never enable that unused branch.
                for key in sorted(extras):
                    assert re.fullmatch(r'unet\.(?:.*\.attn2\.to_[kv]_ip\.weight|image_proj_model\.(?:norm|proj)\.(?:weight|bias))', key), key
                    parts = key.split('.')
                    module = model
                    for part in parts[:-1]:
                        if not hasattr(module, part):
                            module.add_module(part, torch.nn.Module())
                        module = getattr(module, part)
                    module.register_parameter(parts[-1], torch.nn.Parameter(
                        torch.empty(weights.get_slice(key).get_shape(), device='meta', dtype=torch.float16)))
                report['dormant_ip_adapter_keys'] = sorted(extras)
                expected = model.state_dict()
            assert set(weights.keys()) == set(expected), ('Checkpoint key mismatch',
                sorted(set(expected)-set(weights.keys()))[:15], sorted(set(weights.keys())-set(expected))[:15])
            for key in weights.keys():
                value = weights.get_tensor(key)
                assert value.shape == expected[key].shape, key
                set_module_tensor_to_device(model, key, 'cuda', value=value, dtype=torch.float16)
                del value
    else:
        weights = torch.load(path, mmap=True, weights_only=True, map_location='cpu')
        if isinstance(model, AutoencoderKL):
            # Diffusers' own legacy attention-key migration; tensors stay mmap-backed.
            model._convert_deprecated_attention_blocks(weights)
        # Older Transformers saved this deterministic buffer as persistent.
        position_key = 'text_model.embeddings.position_ids'
        if set(weights)-set(expected) == {position_key}:
            assert torch.equal(weights[position_key], model.text_model.embeddings.position_ids)
            model.text_model.embeddings.register_buffer('position_ids', weights[position_key], persistent=True)
            expected = model.state_dict()
        assert set(weights) == set(expected), ('Checkpoint key mismatch',
            sorted(set(expected)-set(weights)), sorted(set(weights)-set(expected)))
        for key, value in weights.items():
            assert value.shape == expected[key].shape, key
            set_module_tensor_to_device(model, key, 'cuda', value=value, dtype=torch.float16)
        del value, weights
    assert not any(p.is_meta for p in model.parameters())
    model.to(device='cuda', dtype=torch.float16).eval().requires_grad_(False)
    release()
    return model
class CudaPaintPipeline(Hunyuan3DPaintPipeline):
    def load_models(self):
        check('Paint UNet meta construction')
        cls = get_class_from_dynamic_module(str(folder/'unet'), 'modules.py', 'UNet2p5DConditionModel')
        with init_empty_weights():
            unet = cls(UNet2DConditionModel.from_config(UNet2DConditionModel.load_config(folder/'unet')))
        unet = load_tensorwise(unet, folder/'unet'/'diffusion_pytorch_model.safetensors')
        check('Paint text encoder meta construction')
        with init_empty_weights():
            text = CLIPTextModel(CLIPTextConfig.from_pretrained(folder/'text_encoder', local_files_only=True))
        text = load_tensorwise(text, folder/'text_encoder'/'pytorch_model.bin')
        check('Paint VAE meta construction')
        with init_empty_weights():
            vae = AutoencoderKL.from_config(AutoencoderKL.load_config(folder/'vae'))
        vae = load_tensorwise(vae, folder/'vae'/'diffusion_pytorch_model.bin')
        check('Paint pipeline assembly')
        # Assemble explicitly: this upstream wrapper is nn.Module, which Diffusers'
        # from_pretrained component validator cannot recognize as a ModelMixin.
        from diffusers import DDIMScheduler
        pipeline = HunyuanPaintPipeline(
            unet=unet, text_encoder=text, vae=vae,
            tokenizer=CLIPTokenizer.from_pretrained(folder/'tokenizer', local_files_only=True),
            feature_extractor=CLIPImageProcessor.from_pretrained(folder/'feature_extractor', local_files_only=True),
            scheduler=DDIMScheduler.from_pretrained(folder/'scheduler', local_files_only=True))
        pipeline.scheduler = LCMScheduler.from_config(pipeline.scheduler.config, timestep_spacing='trailing')
        pipeline.set_turbo(True)
        pipeline.enable_vae_slicing()
        pipeline.enable_vae_tiling()
        pipeline.set_progress_bar_config(disable=False)
        model = Multiview_Diffusion_Net.__new__(Multiview_Diffusion_Net)
        model.device, model.view_size, model.pipeline = 'cuda', 512, pipeline
        self.models['multiview_model'] = model
        self.models['delight_model'] = lambda image: image  # Already processed in separate stage.
try:
    torch.cuda.reset_peak_memory_stats()
    check('delight')
    tick = time.perf_counter()
    delight_folder = checkpoint/'hunyuan3d-delight-v2-0'
    components = {}
    for name, cls in [('unet', UNet2DConditionModel), ('text_encoder', CLIPTextModel), ('vae', AutoencoderKL)]:
        check('delight '+name)
        components[name] = cls.from_pretrained(
            delight_folder/name, torch_dtype=torch.float16, low_cpu_mem_usage=True,
            use_safetensors=True, local_files_only=True).to('cuda')
    delight = Light_Shadow_Remover.__new__(Light_Shadow_Remover)
    delight.device, delight.cfg_image, delight.cfg_text = 'cuda', 1.5, 1.0
    delight.pipeline = StableDiffusionInstructPix2PixPipeline.from_pretrained(
        delight_folder, **components, torch_dtype=torch.float16, low_cpu_mem_usage=True,
        local_files_only=True, safety_checker=None)
    delight.pipeline.scheduler = EulerAncestralDiscreteScheduler.from_config(delight.pipeline.scheduler.config)
    delight.pipeline.enable_vae_slicing()
    refs = {}
    for cid in ('N1_Nam', 'N1_Nu'):
        check('delight inference '+cid)
        source = Image.open(ROOT/'input'/f'{cid}_front.png').convert('RGB')
        # Delight unconditionally resizes to 512x512. Preserve portrait proportions
        # first, with the same 20% border used by upstream recenter_image for RGBA.
        content = ImageOps.contain(source, (366, 366), Image.Resampling.LANCZOS)
        square = Image.new('RGB', (512, 512), source.getpixel((0, 0)))
        square.paste(content, ((512-content.width)//2, (512-content.height)//2))
        refs[cid] = delight(square)
        refs[cid].save(ROOT/'out'/f'{cid}_delight.png')
    del delight, components
    release()
    report['delight_seconds'] = time.perf_counter()-tick
    check('after delight release')
    config = Hunyuan3DTexGenConfig(str(delight_folder), str(folder), 'hunyuan3d-paint-v2-0-turbo')
    pipe = CudaPaintPipeline(config)
    report['load_seconds'] = time.perf_counter()-started
    save()
    for cid in ('N1_Nam', 'N1_Nu'):
        check('Paint inference '+cid)
        mesh = trimesh.load(ROOT/'out'/f'{cid}.glb', force='mesh', process=False)
        mesh.visual = trimesh.visual.TextureVisuals()
        print('PAINT_START', cid, len(mesh.faces), flush=True)
        tick = time.perf_counter()
        painted = pipe(mesh, refs[cid])
        torch.cuda.synchronize()
        check('Paint export '+cid)
        painted.export(ROOT/'out'/f'{cid}_paint_surface.glb')
        painted.visual.material.image.save(ROOT/'out'/f'{cid}_paint_2048.png')
        entry = dict(id=cid, seconds=time.perf_counter()-tick, triangles=len(painted.faces))
        report['characters'].append(entry)
        save()
        print('PAINT_DONE', json.dumps(entry), flush=True)
        del painted, mesh
        release()
    report['status'] = 'painted'
except Exception as exc:
    report['status'] = ('oom' if isinstance(exc, torch.cuda.OutOfMemoryError) else
                        'resource_stop' if 'RESOURCE_STOP' in str(exc) else 'failed')
    report['error'] = str(exc)
    traceback.print_exc()
finally:
    from guard import snapshot
    report['final_resources'] = snapshot(os.getpid())
    report['peak_allocated_mib'] = torch.cuda.max_memory_allocated()/1024**2
    report['peak_reserved_mib'] = torch.cuda.max_memory_reserved()/1024**2
    save()
    print('PAINT_RESULT', json.dumps(report), flush=True)
if report['status'] != 'painted':
    raise SystemExit(1)
