"""E15FUFU studio diagnostics and native-pixel crops, using only system libpng.

These are descriptive pixel measurements, not real-GPU ART acceptance gates.
Usage: python3 tools/qa/e15/followup_metrics.py /work/evidence/e15fufu/studio-final
"""
import json
import sys
from pathlib import Path
from images import read_png, raster, crop_pair

folder = Path(sys.argv[1])
inventory = json.loads((folder / 'inventory.json').read_text())
assert inventory['scene'] == 'studio', 'Studio projected masks are required.'
metrics = []
lum = lambda rgb: sum(a*b for a, b in zip(rgb, [.2126, .7152, .0722]))
for shot in inventory['shots']:
    w, h, pixels = read_png(folder / shot['file'])
    lamps = []
    for roi in shot['rois']:
        lens = raster(roi['polygons']['lens'], w, h)
        core = raster(roi['polygons']['core'], w, h)
        surround = lens - core
        ymin, ymax = min(i // w for i in lens), max(i // w for i in lens)
        upper = {i for i in surround if i // w <= ymin + (ymax-ymin)*.35}
        lower = {i for i in surround if i // w >= ymin + (ymax-ymin)*.65}
        mean = lambda mask: sum(lum(pixels[i]) for i in mask) / max(1, len(mask))
        lamps.append({'box': roi['box'], 'lensPixels': len(lens), 'corePixels': len(core),
                      'upperMean': mean(upper), 'lowerMean': mean(lower),
                      'verticalContrast': mean(upper)-mean(lower),
                      'whiteLensPixels': sum(min(pixels[i]) >= 250 for i in lens),
                      'whiteLensFraction': sum(min(pixels[i]) >= 250 for i in lens)/max(1,len(lens))})
    metrics.append({k: shot[k] for k in ['file','type','facing','hour','distance','variant','gpu','drawingBuffer']} | {'lamps':lamps})

crops = []
(folder / 'crops').mkdir(exist_ok=True)
for base in (s for s in inventory['shots'] if s['variant'] == 'base'):
    candidate = next(s for s in inventory['shots'] if s['variant'] == 'candidate' and
                     all(s[k] == base[k] for k in ['profile','type','facing','hour','distance']))
    boxes = [r['box'] for s in [base,candidate] for r in s['rois']]
    xmin, ymin = max(0,min(b[0] for b in boxes)-6), max(0,min(b[1] for b in boxes)-6)
    xmax, ymax = min(base['drawingBuffer'][0],max(b[2] for b in boxes)+7), min(base['drawingBuffer'][1],max(b[3] for b in boxes)+7)
    roi = [xmin,ymin,xmax-xmin,ymax-ymin]
    name = Path(base['file']).stem.removesuffix('_base')+'.png'
    # The box run is native 640x360. Never rescale a phone/PC capture through this helper.
    assert base['drawingBuffer'] == candidate['drawingBuffer'] == [640,360]
    crop_pair(folder/base['file'],folder/candidate['file'],folder/'crops'/name,roi)
    crops.append({'file':'crops/'+name,'base':base['file'],'candidate':candidate['file'],
                  'roi':roi,'order':'base left, candidate right','scale':'200%, nearest-neighbour'})
result = {'source':inventory['source'],'method':'Rec.709 display RGB; projected lens triangle masks. Upper/lower 35% exclude emitting core; white means all RGB channels >=250. Native images retained; crops are diagnostic only.','metrics':metrics,'crops':crops}
(folder/'comparison.json').write_text(json.dumps(result,indent=2)+'\n')
for d in metrics:
    if d['type']=='sedan' and d['facing']==1:
        print(d['hour'],d['distance'],d['variant'],'verticalContrast',round(sum(r['verticalContrast'] for r in d['lamps'])/len(d['lamps']),2),'whiteLensFraction',round(sum(r['whiteLensFraction'] for r in d['lamps'])/len(d['lamps']),4))
