"""Vendor the 14 approved GLYPHS only. Requires fonttools[woff] for verification."""
import hashlib
import json
import re
import urllib.parse
import urllib.request
from io import BytesIO
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools import subset

root = Path(__file__).resolve().parent.parent
glyphs = '將士象車砲馬卒帥仕相俥炮傌兵'
css_url = 'https://fonts.googleapis.com/css2?' + urllib.parse.urlencode({
    'family': 'Noto Serif TC:wght@900', 'text': glyphs, 'display': 'swap'})
headers = {'User-Agent': 'Mozilla/5.0 AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36'}
css = urllib.request.urlopen(urllib.request.Request(css_url, headers=headers)).read().decode()
url = re.search(r'url\((https://[^)]+)\)', css)[1]
data = urllib.request.urlopen(url).read()
font = TTFont(BytesIO(data))
assert set(map(ord, glyphs)) <= set(font.getBestCmap()), 'Missing chess glyph'
subsetter = subset.Subsetter()
subsetter.populate(unicodes=map(ord, glyphs))
subsetter.subset(font)
assert set(font.getBestCmap()) == set(map(ord, glyphs)), 'Unexpected font coverage'
font.flavor = 'woff2'
output = BytesIO()
font.save(output)
data = output.getvalue()
target = root / 'assets/fonts/noto-serif-tc-chess-900.woff2'
target.write_bytes(data)
license_url = 'https://raw.githubusercontent.com/google/fonts/main/ofl/notoseriftc/OFL.txt'
license_data = urllib.request.urlopen(license_url).read()
assert b'SIL OPEN FONT LICENSE Version 1.1' in license_data
license_path = root / 'assets/fonts/LICENSES/noto-serif-tc-OFL.txt'
license_path.write_bytes(license_data)
manifest = {'family': 'Noto Serif TC', 'weight': 900, 'glyphs': glyphs,
    'codepoints': sorted(font.getBestCmap()), 'sourceCss': css_url, 'sourceFont': url,
    'licenseSource': license_url, 'license': str(license_path.relative_to(root)).replace('\\', '/'),
    'licenseSha256': hashlib.sha256(license_data).hexdigest(),
    'file': str(target.relative_to(root)).replace('\\', '/'), 'bytes': len(data),
    'sha256': hashlib.sha256(data).hexdigest(),
    'method': 'Google Fonts text subset of the fourteen approved GLYPHS; WOFF2 packaging with fonttools; SIL OFL 1.1.'}
(root / 'docs/brand/ui3-chess-font.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
print(f'{len(font.getBestCmap())} glyphs, {len(data)} bytes')
