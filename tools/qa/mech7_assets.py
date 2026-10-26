"""Fetch only explicitly public-domain Commons postcards; keep license evidence."""
import hashlib, json, urllib.request, urllib.parse
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[2]
DEST=ROOT/'assets/history7'
DEST.mkdir(parents=True,exist_ok=True)
records=[]
for name,page in [('opera-front',137124790),('opera-side',137124787),('opera-time',137124788)]:
    api='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(action='query',pageids=page,prop='imageinfo',iiprop='url|extmetadata',format='json'))
    def get(url):
        return urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'HaiPhong3D/1.0 (public-domain provenance)'})).read()
    entry=json.loads(get(api))['query']['pages'][str(page)]
    info=entry['imageinfo'][0]
    assert info['extmetadata']['Copyrighted']['value']=='False'
    assert info['extmetadata']['LicenseShortName']['value']=='Public domain'
    data=get(info['url'])
    import io
    image=Image.open(io.BytesIO(data)).convert('RGB');image.thumbnail((1000,750))
    path=DEST/(name+'.webp');image.save(path,'WEBP',quality=90)
    records.append(dict(id=name,file='assets/history7/'+path.name,title=entry['title'],source=info['descriptionurl'],original=info['url'].split('?')[0],originalSha256=hashlib.sha256(data).hexdigest(),sha256=hashlib.sha256(path.read_bytes()).hexdigest(),license='Public domain (Commons PD-old / PD-US)',author='Unknown',date='Early 20th century; exact date unknown',retrieved='2026-10-26',transform='Resize to fit 1000x750; WebP quality90; no crop',metadata=info['extmetadata']))
(DEST/'provenance.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf-8')
print('Downloaded and licensed',len(records),'postcards')
