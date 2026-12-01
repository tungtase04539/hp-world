"""CPU-only source-pixel face registration into one coherent 4096px body view.

No inference or invented detail. Body/close-up landmarks are the retained hybrid.py
calibration; original crop boxes must match h3d/input/crops.json exactly. Pixels
outside the feathered face region remain identical to the upscaled body reference.
"""
import sys
# Sibling inspect.py is a GLB CLI and must not shadow the stdlib used by NumPy.
_script_dir = sys.path.pop(0)
import inspect
sys.path.insert(0, _script_dir)
from pathlib import Path
import json
import cv2
import numpy as np
from PIL import Image
from scipy.spatial import Delaunay, ConvexHull
from prepare import BOXES, SOURCE, OUT, ROOT

LANDMARKS = {
 'male': ([[122,64],[149,64],[135,78],[135,88],[135,101],[106,68],[162,68],[135,42],[118,124],[153,124]],
          [[76,817],[121,817],[99,843],[99,865],[99,897],[47,830],[148,830],[99,777],[69,944],[132,944]]),
 'female': ([[103,72],[130,72],[117,86],[117,96],[117,108],[96,80],[138,80],[117,54],[104,133],[132,133],[100,95],[134,95]],
            [[842,826],[885,820],[864,850],[867,866],[866,899],[825,839],[908,834],[863,781],[838,952],[897,952],[835,874],[902,870]])
}

def enhance(sex, sheet):
    cid = 'N1_Nam' if sex == 'male' else 'N1_Nu'
    crops = json.loads((ROOT/'char/h3d/input/crops.json').read_text(encoding='utf-8'))
    assert list(BOXES[sex][0]) == crops['boxes'][cid][0], 'Landmark crop calibration changed'
    rgba = Image.open(ROOT/f'char/h3d/input/{cid}_front.png').convert('RGBA')
    original = np.array(Image.open(SOURCE).convert('RGB').crop(BOXES[sex][0]))
    raw = np.array(rgba)
    assert raw.shape[:2] == original.shape[:2]
    assert np.array_equal(raw[:,:,:3], original), 'Retained segmentation must contain original concept pixels'
    bbox = rgba.getbbox()
    assert bbox
    cropped = rgba.crop(bbox)
    scale = 3686 / max(cropped.size)
    size = tuple(round(v*scale) for v in cropped.size)
    resized = cropped.resize(size, Image.Resampling.LANCZOS)
    base = Image.new('RGB',(4096,4096),(235,235,235))
    offset = ((4096-size[0])//2,(4096-size[1])//2)
    base.paste(resized,offset,resized)
    canvas = np.array(base)
    before = canvas.copy()
    body, close = [np.array(v,dtype='f8') for v in LANDMARKS[sex]]
    sx, sy = size[0]/cropped.width, size[1]/cropped.height
    # Query only the small registered face rectangle; all geometry remains frontal.
    lo = np.floor((body.min(0)-bbox[:2])*[sx,sy]+offset).astype(int)
    hi = np.ceil((body.max(0)-bbox[:2])*[sx,sy]+offset).astype(int)
    yy,xx = np.mgrid[lo[1]:hi[1]+1,lo[0]:hi[0]+1]
    query = np.column_stack(((xx.ravel()-offset[0])/sx+bbox[0],(yy.ravel()-offset[1])/sy+bbox[1]))
    tess = Delaunay(body)
    simplex = tess.find_simplex(query)
    inside = simplex >= 0
    points = query[inside]
    transform = tess.transform[simplex[inside]]
    bary = np.einsum('nij,nj->ni',transform[:,:2],points-transform[:,2])
    bary = np.column_stack((bary,1-bary.sum(1)))
    coords = np.einsum('ni,nij->nj',bary,close[tess.simplices[simplex[inside]]])
    # OpenCV remap maps are packed rows to respect its signed-16-bit dimension limit.
    samples=[]
    for start in range(0,len(coords),16000):
        c=coords[start:start+16000].astype('f4')
        samples.append(cv2.remap(sheet,c[:,0][None],c[:,1][None],cv2.INTER_CUBIC)[0])
    face=np.concatenate(samples).astype('f4')
    center=body[:2].mean(0)
    ellipse=((points[:,0]-center[0])/(29 if sex=='male' else 24))**2+((points[:,1]-(center[1]+13))/49)**2
    alpha=np.clip((1-ellipse)/.3,0,1)
    hull=ConvexHull(body)
    signed=points@hull.equations[:,:2].T+hull.equations[:,2]
    alpha*=np.clip(-signed.max(1)/5,0,1)
    # Warm facial skin only, plus interior eye/nose/mouth features; exclude hair/background.
    warm=np.clip((face[:,0]-face[:,2]-8)/14,0,1)
    feature=np.zeros(len(points))
    for index,rx,ry in [(0,7,4),(1,7,4),(2,7,7),(3,9,4)]:
        q=body[index]
        feature=np.maximum(feature,np.clip((1-((points[:,0]-q[0])/rx)**2-((points[:,1]-q[1])/ry)**2)/.3,0,1))
    alpha*=np.maximum(warm,feature)
    # Close-up female hair hangs across the neck: keep the original jaw silhouette
    # and all neck pixels instead of importing that incompatible loose strand.
    alpha*=np.clip((body[4,1]+3-points[:,1])/9,0,1)
    if sex=='female':
        # Visual review rejected this calibration: incompatible smile corners and
        # loose hair produce double lip corners / cheek seams. Preserve source.
        alpha[:]=0
    selected_y, selected_x=yy.ravel()[inside],xx.ravel()[inside]
    original_face=canvas[selected_y,selected_x].astype('f4')
    linear=lambda c: np.where(c/255 <= .04045,c/255/12.92,((c/255+.055)/1.055)**2.4)
    mixed=linear(original_face)*(1-alpha[:,None])+linear(face)*alpha[:,None]
    mixed=np.where(mixed<=.0031308,mixed*12.92,1.055*np.maximum(mixed,0)**(1/2.4)-.055)*255
    # Direct assignment only for alpha>0 guarantees byte preservation elsewhere.
    changed=alpha>0
    canvas[selected_y[changed],selected_x[changed]]=np.clip(np.rint(mixed[changed]),0,255).astype('u1')
    support=np.zeros((4096,4096),bool)
    support[selected_y[changed],selected_x[changed]]=True
    assert np.array_equal(canvas[~support],before[~support])
    output=OUT/f'{sex}_front_detail.png'
    Image.fromarray(canvas).save(output)
    facebox=(int(lo[0]),int(lo[1]),int(hi[0])+1,int(hi[1])+1)
    Image.fromarray(np.concatenate((before[facebox[1]:facebox[3],facebox[0]:facebox[2]],canvas[facebox[1]:facebox[3],facebox[0]:facebox[2]]),axis=1)).save(OUT/f'{sex}_detail_review.png')
    return dict(sex=sex,file=str(output),size=[4096,4096],source=str(SOURCE),source_body_box=BOXES[sex][0],source_face_landmarks=close.tolist(),body_landmarks=body.tolist(),face_support_pixels=int(support.sum()),outside_face_byte_identical=True,enhanced=sex=='male',note=('Only original source pixels warped; resolution enlargement adds no invented detail. Left review original, right registered close-up.' if sex=='male' else 'Enhancement skipped after visual review: existing landmarks cannot reconcile close-up smile corners and loose hair with body view. 4K original body reference retained unchanged.'))

if __name__=='__main__':
    sheet=np.array(Image.open(SOURCE).convert('RGB'))
    report=[enhance(sex,sheet) for sex in ('male','female')]
    (OUT/'enhanced_reference.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report,indent=2))
