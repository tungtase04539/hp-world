"""Prepare local head repairs in the coordinate system of the original B takes."""
import json
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image

cv.setNumThreads(2)
cv.ocl.setUseOpenCL(False)
ROOT = Path('E/repair')
ACTOR = ROOT / 'actor'
PATCH = ROOT / 'patch'


def read(name):
    return np.array(Image.open(ACTOR / (name + '.png')).convert('RGBA'))


def write(name, rgba, edges, skin):
    Image.fromarray(rgba).save(PATCH / (name + '.png'))
    # Two channels in one texture. R changes the contour, G restores skin in
    # the close shop shot only. Black pixels never reach the delivery matte.
    mask = np.stack((edges, skin, np.zeros_like(skin)), axis=2)
    Image.fromarray(mask.astype('uint8')).save(PATCH / (name + '-mask.png'))


def dilate(mask, n):
    return cv.dilate(mask, cv.getStructuringElement(cv.MORPH_ELLIPSE, (2*n+1, 2*n+1)))


def largest(mask):
    n, labels, stats, _ = cv.connectedComponentsWithStats(mask.astype('uint8'))
    if n < 2:
        raise ValueError('Missing cap')
    index = 1 + np.argmax(stats[1:, cv.CC_STAT_AREA])
    return (labels == index).astype('uint8'), stats[index, :4]


def walking(name):
    old = read(name)
    raw = read(name + '-rgb')[:, :, :3]
    alpha = old[:, :, 3]
    rows, cols = np.indices(alpha.shape)
    r, g, b = raw.astype('float32').transpose(2, 0, 1)
    red = (r > 1.55*g + 6) & (r > 1.45*b + 5) & (r > 37)
    vicinity = dilate((alpha > 28).astype('uint8'), 15)
    cap, (x, y, w, h) = largest(red & (vicinity > 0) & (rows < .26*len(alpha)))
    # The original instance matte sometimes attached the tree above the cap,
    # or the white shop window to the brim. Segment against the native B RGB.
    grab = np.full(alpha.shape, cv.GC_BGD, 'uint8')
    possible = dilate((alpha > 10).astype('uint8'), 2) | dilate(cap, 2)
    grab[possible > 0] = cv.GC_PR_BGD
    grab[alpha > 95] = cv.GC_PR_FGD
    grab[cv.erode((alpha > 235).astype('uint8'), np.ones((5, 5), 'uint8')) > 0] = cv.GC_FGD
    head = (rows <= y + 1.15*w) & (cols >= x - .23*w) & (cols <= x + w + .22*w)
    white = (np.minimum(np.minimum(r, g), b) > 104) & (b > r*.69)
    green = (g > r*.91 + 3) & (g > b*1.14)
    grab[head & (white | green)] = cv.GC_BGD
    # Above the hairline only the red hat can belong to the performer.
    grab[(rows < y + h*.76) & (dilate(cap, 2) == 0)] = cv.GC_BGD
    grab[cap > 0] = cv.GC_FGD
    grab[rows > y + 1.48*w] = cv.GC_BGD
    cv.setRNGSeed(241)
    cv.grabCut(raw, grab, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv.GC_INIT_WITH_MASK)
    solid, _ = largest((grab & 1) > 0)
    contours, _ = cv.findContours(solid, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)
    cv.drawContours(solid, contours, -1, 1, cv.FILLED)
    clean = cv.GaussianBlur(solid.astype('float32'), (3, 3), .60)
    # Extend solid foreground colours into the antialiased contour before
    # filtering. A white source window must not enter the new mip levels.
    core = cv.erode(solid, np.ones((3, 3), 'uint8'))
    _, labels = cv.distanceTransformWithLabels(1-core, cv.DIST_L2, 5, labelType=cv.DIST_LABEL_PIXEL)
    palette = np.zeros((labels.max()+1, 3), 'uint8')
    palette[labels[core > 0]] = raw[core > 0]
    fixed_rgb = raw.copy()
    fixed_rgb[core == 0] = palette[labels[core == 0]]
    area = np.clip((y+1.08*w-rows)/(w*.11), 0, 1)
    collar = np.clip((cols-x+.09*w)/(.15*w), 0, 1)
    area *= 1-np.clip((rows-y-.72*w)/(.16*w), 0, 1)*(1-collar)
    # Include detached source scenery above the hat, at any horizontal position.
    new_alpha = (1-area)*alpha + area*clean*255
    fixed = old.copy()
    fixed[:, :, 3] = np.uint8(np.rint(new_alpha))
    # The approved interior stays in its source colour and pose.
    edge = (cv.absdiff(alpha, fixed[:, :, 3]) > 3) | ((solid > 0) & (core == 0) & (area > 0))
    # Limit the operation to actual spill from the B backdrop. Clean phases
    # stay on their original compressed frames even inside a repaired GOP.
    spill = (alpha>25) & (clean<.76) & (white | green) & (area>0)
    edge = dilate(edge.astype('uint8'), 2) * dilate(spill.astype('uint8'), 5)
    edge[area == 0] = 0
    fixed[:, :, :3] = np.where(edge[:, :, None] > 0, fixed_rgb, old[:, :, :3])
    # Use native skin reflectance to identify the ear, both cheeks and jaw.
    # Hair, glasses, shirt and any adjacent facade have independent colour.
    skin = (r > 1.13*g+4) & (g > b+3) & (r > 42) & (cap == 0)
    skin &= (rows > y+h*.70) & (rows < y+1.17*w) & (solid > 0)
    # Bring the B shop exposure to the hue of the lamp-lit 16b cheek, keeping
    # photographic luminance, eye rims and the shading under the brim.
    lum = raw @ np.array([.2126, .7152, .0722], dtype='float32')
    tone = np.clip((lum*1.14+3)[:, :, None] * [1.299, .922, .594], 0, 255)
    weight = cv.GaussianBlur(skin.astype('float32'), (3, 3), .65) * clean
    close = fixed.copy()
    close[:, :, :3] = np.uint8(np.rint(fixed[:, :, :3]*(1-weight[:, :, None]) + tone*weight[:, :, None]))
    write(name, fixed, 255*edge, 255*weight)
    Image.fromarray(close).save(PATCH / (name + '-close.png'))


def portrait():
    row = json.loads((ACTOR / 'portrait.png.json').read_text())['crop']
    out = np.zeros((1000, 1080, 4), 'uint8')
    src = read('portrait')
    top = row['top']
    out[top:] = src[:1000-top]
    poly = np.array([(200,0),(1050,0),(1050,673),(890,700),(815,766),(730,825),
                     (690,893),(478,893),(448,835),(439,765),(432,704),(392,672),(200,670)], 'int32')
    mask = np.zeros(out.shape[:2], 'uint8')
    cv.fillPoly(mask, [poly], 255, lineType=cv.LINE_AA)
    alpha = cv.erode(out[:, :, 3], np.ones((5,5),'uint8')).astype('float32') / 255
    yy = np.arange(len(out))[:, None]
    alpha *= mask/255 * np.clip((888-yy)/64, 0, 1)
    out[:, :, 3] = np.uint8(np.rint(255*alpha))
    return out


def posed_head(photo, shape, side, angle):
    # Rotate the portrait about the vertical neck axis. A curved skull, muzzle
    # and projecting bill give the eyes and nose different parallax on the turn.
    y, x = np.indices(shape, dtype='float32')
    pivot = (81, 78) if side else (208, 157)
    sx, sy, bow = (.103, .098, 8.0) if side else (.195, .192, 4.0)
    a = np.deg2rad(bow)
    dx, dy = x-pivot[0], y-pivot[1]
    projected = (dx*np.cos(a)+dy*np.sin(a))/sx
    py = (-dx*np.sin(a)+dy*np.cos(a))/sy + 807
    yaw = np.deg2rad(angle)
    px = projected + 545
    for _ in range(9):
        roundness = 255*np.exp(-.5*((px-606)/245)**2)
        nose = 93*np.exp(-.5*(((px-718)/78)**2+((py-617)/90)**2))
        bill = 64*np.exp(-.5*(((px-783)/180)**2+((py-211)/132)**2))
        depth = (roundness+nose+bill)*np.clip((910-py)/180, 0, 1)
        px = 545+(projected-depth*np.sin(yaw))/np.cos(yaw)
    # Area filtering precedes minification, in premultiplied alpha.
    rgba = photo.astype('float32')/255
    rgba[:, :, :3] *= rgba[:, :, 3:4]
    rgba = cv.GaussianBlur(rgba, (0,0), .38/sy)
    return cv.remap(rgba, px.astype('float32'), py.astype('float32'), cv.INTER_LINEAR)


def seated(name, photo, angle, output):
    old = read(name)
    side = name == 'side'
    h,w = old.shape[:2]
    y, x = np.indices((h,w))
    seam = ([(0,30),(52,45),(64,50),(72,56),(79,63),(88,71),(96,81),(112,86),(w,70)] if side else
            [(0,108),(150,112),(170,124),(183,136),(192,149),(208,158),(237,165),(249,161),(310,150),(w,136)])
    cut = np.interp(x[0], *np.asarray(seam).T)
    keep = np.clip((y-cut+1.5)/3, 0, 1)
    base_alpha = old[:, :, 3]/255 * keep
    overlay = posed_head(photo, (h,w), side, angle)
    opacity = overlay[:, :, 3]
    alpha = opacity + base_alpha*(1-opacity)
    body = old[:, :, :3] / 255 * (base_alpha*(1-opacity))[:, :, None]
    premult = overlay[:, :, :3]*[.91,.91,.91] + body
    new = np.dstack((np.divide(premult, alpha[:, :, None], out=np.zeros_like(premult),
                               where=alpha[:, :, None]>0), alpha))
    region = ((keep<1) & (old[:, :, 3]>4)) | (opacity>.005)
    write(output, np.uint8(np.rint(np.clip(new, 0, 1)*255)),
          255*dilate(region.astype('uint8'), 2), np.zeros((h,w),'uint8'))


if __name__ == '__main__':
    PATCH.mkdir(parents=True, exist_ok=True)
    for index in range(38):
        walking('walk'+str(index))
    donor = portrait()
    seated('standing', donor, 0, 'standing')
    speech = dict((row[0], row[1]) for row in json.loads(
        (Path.home()/'hp-world-work/promo/hen/ep2/v4/timeline.json').read_text())['vo'])
    start = speech['m17']
    turn = {}
    for f in range(4106,4221):
        t = np.clip((f/30-start)/.40, 0, 1)
        toward_camera = float(20*t*t*(3-2*t))
        name = 'side' + str(min(4124, max(4111, f)))
        if name not in turn:
            seated('side', donor, 20-toward_camera, name)
            turn[name] = toward_camera
    (PATCH/'turn.json').write_text(json.dumps(turn))
