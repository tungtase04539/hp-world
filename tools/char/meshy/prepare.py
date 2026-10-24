"""Extract original concept views, CPU segmentation, neutral 1024-square inputs.

No invented views or pose changes. Source relaxed arms require API pose_mode.
Resolution normalization preserves source detail; it does not add detail.
"""
from pathlib import Path
import json
import cv2
import numpy as np
from PIL import Image

ROOT = Path('C:/Users/Admin/hp-world-work')
SOURCE = next((ROOT/'char/concept').glob('*sunburst*.png'))
OUT = ROOT/'meshy/input'
BOXES = {'male': [(3,12,254,706),(255,12,444,706),(445,12,584,706),(583,12,802,706)],
         'female': [(812,40,1026,706),(1028,40,1193,706),(1194,40,1341,706),(1342,40,1535,706)]}
FACES = {'male': (10,719,175,979), 'female': (795,719,950,979)}

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    source = Image.open(SOURCE).convert('RGB')
    manifest = {'source': str(SOURCE), 'source_size': source.size, 'body_boxes': BOXES,
                'face_boxes': FACES, 'canvas': 1024, 'body_height_fraction': .90,
                'pose': 'original relaxed stance; use API A-pose option for rigging', 'files': {}}
    for sex, boxes in BOXES.items():
        paths = []
        for view, box in zip(('front','q34','side','back'), boxes):
            crop = source.crop(box)
            rgb = np.array(crop); hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
            mask = np.full(rgb.shape[:2], cv2.GC_PR_FGD, np.uint8)
            mask[(hsv[:,:,1] > 65) | (hsv[:,:,2] < 90)] = cv2.GC_FGD
            mask[:3,:] = mask[-3:,:] = mask[:,:3] = mask[:,-3:] = cv2.GC_BGD
            cv2.grabCut(rgb, mask, None, np.zeros((1,65)), np.zeros((1,65)), 6, cv2.GC_INIT_WITH_MASK)
            alpha = np.where((mask == 1) | (mask == 3), 255, 0).astype(np.uint8)
            count, labels, stats, _ = cv2.connectedComponentsWithStats(alpha)
            if count > 1:
                alpha = np.where(labels == 1 + np.argmax(stats[1:,4]), 255, 0).astype(np.uint8)
            rgba = Image.fromarray(np.dstack((rgb, alpha)))
            bbox = rgba.getbbox()
            if not bbox: raise RuntimeError(f'Empty segmentation: {sex}/{view}')
            rgba = rgba.crop(bbox)
            reference = Image.new('RGB',rgba.size,(235,235,235))
            reference.paste(rgba,(0,0),rgba)
            reference.save(OUT/f'{sex}_{view}_cropped.png')
            rgba.thumbnail((922,922), Image.Resampling.LANCZOS)
            scale = 922 / max(rgba.size)
            rgba = rgba.resize(tuple(round(x*scale) for x in rgba.size), Image.Resampling.LANCZOS)
            canvas = Image.new('RGB',(1024,1024),(235,235,235))
            canvas.paste(rgba,((1024-rgba.width)//2,(1024-rgba.height)//2),rgba)
            path = OUT/f'{sex}_{view}.png'; canvas.save(path); paths.append(str(path))
        face = source.crop(FACES[sex]); face.save(OUT/f'{sex}_face.png')
        manifest['files'][sex] = paths
    (OUT/'manifest.json').write_text(json.dumps(manifest,indent=2), encoding='utf-8')
    print(json.dumps(manifest['files'],indent=2))

if __name__ == '__main__': main()
