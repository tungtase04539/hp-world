"""Extract ESA WorldCover 2021 v200 COG window (CC BY 4.0), no imagery."""
import argparse, pathlib, json, math
import rasterio
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
from PIL import Image
p=argparse.ArgumentParser(); p.add_argument('--out',required=True); a=p.parse_args()
out=pathlib.Path(a.out); out.mkdir(parents=True,exist_ok=True)
ux=111320*math.cos(math.radians(20.85750))
b=[106.68182-30000/ux,20.85750-40000/110574,106.68182+60000/ux,20.85750+15000/110574]
url='https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N18E105_Map.tif'
with rasterio.Env(GDAL_HTTP_TIMEOUT='60',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif'):
    with rasterio.open(url) as src:
        data=src.read(1,window=from_bounds(*b,src.transform),out_shape=(2750,4500),resampling=Resampling.nearest)
Image.fromarray(data).save(out/'cover.png')
(out/'cover-source.json').write_text(json.dumps(dict(url=url,bbox=b,license='CC-BY-4.0',attribution='Zanaga et al. (2022), ESA WorldCover 10 m 2021 v200, doi:10.5281/zenodo.7254221',classes={int(k):int((data==k).sum()) for k in set(data.flatten())}),indent=2))
print('WorldCover extracted',data.shape,flush=True)
