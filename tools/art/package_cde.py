"""Package downloaded art, record hashes/alpha, and build CPU contact sheets."""
import hashlib
import html
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def refresh_runtime():
    """Refresh shipped-file ledgers without the historical Windows/Pillow inputs."""
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument('--refresh-runtime', action='store_true', required=True)
    parser.add_argument('--approved-stamps', type=Path, required=True)
    parser.add_argument('--approved-date', required=True)
    args = parser.parse_args()
    if args.approved_stamps and not args.approved_date:
        parser.error('--approved-stamps requires --approved-date (YYYY-MM-DD)')
    runtime_path = ROOT / 'docs/art/CDE_runtime.json'
    provenance_path = ROOT / 'docs/brand/provenance.json'
    runtime = json.loads(runtime_path.read_text(encoding='utf8'))
    provenance = json.loads(provenance_path.read_text(encoding='utf8'))
    approved = {}
    if args.approved_stamps:
        source_dir = args.approved_stamps
        manifest_bytes = (source_dir / 'manifest.json').read_bytes()
        manifest = json.loads(manifest_bytes)
        for key in ('station', 'bridge'):
            name = f'C_stamp_{key}'
            webp = (source_dir / f'{name}.webp').read_bytes()
            expected = manifest['files']['dropin'][f'dropin/{name}.webp']
            digest = hashlib.sha256(webp).hexdigest()
            if len(webp) != expected['bytes'] or digest != expected['sha256']:
                raise RuntimeError(f'Approved input hash/size mismatch: {name}')
            relative = f'assets/art/cde/{name}.webp'
            if (ROOT / relative).read_bytes() != webp:
                raise RuntimeError(f'Copy the approved drop-in before refreshing: {relative}')
            approved[relative] = (name, source_dir)
        provenance['a4']['approvedRedraw'] = {
            'task': 'STMP1', 'date': manifest['date'],
            'approvedDate': args.approved_date, 'author': manifest['by'],
            'license': 'self-made', 'manifest': 'STMP1-in/manifest.json',
            'manifestSha256': hashlib.sha256(manifest_bytes).hexdigest(),
            'checkSha256': hashlib.sha256((source_dir / 'check.json').read_bytes()).hexdigest(),
            'encoding': 'Approved 128x128 lossless WebP drop-ins, copied without re-encoding.',
            'sources': manifest['sources'], 'label': manifest['label'],
            'note': 'Station/bridge per-asset records supersede the historical A4F fallback; other stamps and taxi retain A4 attribution.',
        }
    targets = set(approved)
    for record in runtime['webDerivatives'] + provenance['a4']['assets']:
        if record['path'] not in targets:
            continue
        data = (ROOT / record['path']).read_bytes()
        if record['path'] in approved and record.get('recovery'):
            record['supersededA4f'] = {key: record.pop(key) for key in
                                      ('source', 'sourceSha256', 'contribution', 'recovery')}
            record['supersededA4f'].update(bytes=record['bytes'], sha256=record['sha256'])
        record.update(bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
        if record['path'] in approved and 'width' in record:
            name, source_dir = approved[record['path']]
            record.update(source=f'STMP1-in/{name}.svg',
                          sourceSha256=hashlib.sha256((source_dir / f'{name}.svg').read_bytes()).hexdigest(),
                          contribution='Claude Design, Phố Cảng, self-made, 07/11/2026; owner approved 08/11/2026. Original engraved redraw; yellow station facade / red bridge arch.',
                          encoding={'format': 'webp', 'lossless': True, 'reencoded': False})
    for target, document in ((runtime_path, runtime), (provenance_path, provenance)):
        text = json.dumps(document, ensure_ascii=False, indent=2) + '\n'
        if target.read_text(encoding='utf8') != text:
            target.write_text(text, encoding='utf8')
    print(json.dumps({'runtimeRecords': len(runtime['webDerivatives']),
                      'a4Records': len(provenance['a4']['assets']),
                      'approvedDropins': list(approved)}, ensure_ascii=False))


if __name__ == '__main__' and '--refresh-runtime' in sys.argv:
    refresh_runtime()
    sys.exit(0)

from PIL import Image, ImageDraw, ImageFont

WORK = Path('C:/Users/Admin/hp-world-work/imgc')
rows = json.loads((ROOT/'docs/art/CDE_manifest.json').read_text(encoding='utf8'))
redo_file=ROOT/'docs/art/CDE_replacements.json'
redos=json.loads(redo_file.read_text(encoding='utf8')) if redo_file.exists() else []
redo_by_id={r['id']:r for r in redos}
font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 17)
small = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 13)
result = []
for row in rows:
    row=dict(row)
    redo=redo_by_id.get(row['id'])
    source = Path(redo['source']) if redo else WORK/'batch-cde'/f"{row['id']}-0.png"
    if redo:
        row['prompt']=redo['prompt']
        row['processing']='standard replacement'
        row['replacementReason']=redo['reason']
    else:
        row['processing']='batch'
    dest = WORK/'final'/row['group']/f"{row['id']}.png"
    if not source.exists():
        raise RuntimeError(f'Missing {source}')
    dest.parent.mkdir(parents=True, exist_ok=True)
    if not dest.exists():
        shutil.copy2(source, dest)
    with Image.open(dest) as im:
        im.load()
        alpha = im.getchannel('A') if im.mode == 'RGBA' else None
        transparent = bool(alpha is not None and alpha.getextrema()[0] == 0)
        if row.get('background') == 'transparent' and not transparent:
            raise RuntimeError(f'Missing actual alpha: {dest}')
        result.append({**row, 'file':str(dest), 'source':str(source), 'sha256':hashlib.sha256(dest.read_bytes()).hexdigest(),
                       'dimensions':list(im.size), 'mode':im.mode, 'hasTransparentPixels':transparent})

for group in 'CDE':
    items = [r for r in result if r['group'] == group]
    cols, width, height = 6, 280, 318
    sheet = Image.new('RGB',(cols*width,((len(items)+cols-1)//cols)*height+48),'#dce3e4')
    draw = ImageDraw.Draw(sheet)
    draw.text((14,10),f'{group} | {len(items)} original GPT Image assets | ID and title below each image',font=font,fill='#142936')
    for i,row in enumerate(items):
        x,y=(i%cols)*width,48+(i//cols)*height
        with Image.open(row['file']) as im:
            im=im.convert('RGBA'); im.thumbnail((264,264))
            # Checkerboard makes actual alpha boundaries visible.
            bg=Image.new('RGBA',(264,264),'#f7f4eb'); b=ImageDraw.Draw(bg)
            for sy in range(0,264,16):
                for sx in range(0,264,16):
                    if (sx//16+sy//16)%2: b.rectangle((sx,sy,sx+15,sy+15),fill='#d9dfdf')
            bg.alpha_composite(im,((264-im.width)//2,(264-im.height)//2))
            sheet.paste(bg.convert('RGB'),(x+8,y))
        draw.text((x+8,y+268),row['id'],font=small,fill='#142936')
        draw.text((x+8,y+287),row['title'][:34],font=font,fill='#142936')
    sheet.save(WORK/f'{group}_contact.jpg',quality=94)
    # Separate full-size stamps for reliable Vietnamese proof-reading.
    if group == 'C':
        stamps=[r for r in items if r['kind']=='stamp']
        for offset in range(0,len(stamps),4):
            proof=Image.new('RGB',(1600,1680),'#f4f1e8')
            d=ImageDraw.Draw(proof)
            for i,row in enumerate(stamps[offset:offset+4]):
                with Image.open(row['file']) as im:
                    im=im.convert('RGBA');im.thumbnail((790,790))
                    proof.paste(im,((i%2)*800,(i//2)*840),im)
                d.text(((i%2)*800+10,(i//2)*840+798),row['title'],font=font,fill='#142936')
            proof.save(WORK/f'C_stamps_{offset//4+1}.jpg',quality=96)

icons=[r for r in result if r['group']=='C' and r['kind'] in ('job','map')]
proof=Image.new('RGB',(800,len(icons)*108+40),'#f4f1e8');d=ImageDraw.Draw(proof)
d.text((10,8),'Icon preview: 48 px / 64 px / 96 px',font=font,fill='#142936')
for i,row in enumerate(icons):
    d.text((10,40+i*108+36),row['id'],font=font,fill='#142936')
    with Image.open(row['file']) as original:
        for x,size in [(330,48),(440,64),(560,96)]:
            im=original.convert('RGBA');im.thumbnail((size,size))
            proof.paste(im,(x,40+i*108),im)
proof.save(WORK/'C_icon_sizes.jpg',quality=96)

ledger=[json.loads(l) for l in Path('C:/Users/Admin/hp-world-work/openai/spend.jsonl').read_text(encoding='utf8').splitlines() if l.strip()]
batch=json.loads((WORK/'batch-cde/batch-state.json').read_text(encoding='utf8'))
billed=[r for r in ledger if r.get('batch_id')==batch['batch_id'] and r.get('event')=='image']
summary={'batchId':batch['batch_id'],'images':len(result),'groups':{g:sum(r['group']==g for r in result) for g in 'CDE'},
         'batchUsd':sum(r['usd'] for r in billed),'replacementUsd':sum(r['usd'] for r in redos),
         'totalUsd':sum(r['usd'] for r in billed)+sum(r['usd'] for r in redos),
         'replacementImages':len(redos),'groupCapUsd':25,'projectCapUsd':40,'batch':True}
(ROOT/'docs/art/CDE_provenance.json').write_text(json.dumps({'summary':summary,'assets':result},ensure_ascii=False,indent=2)+'\n',encoding='utf8')
gallery=['<!doctype html><meta charset="utf-8"><title>C–E art review</title>',
         '<style>body{background:#172b38;color:#f7f2e4;font:16px system-ui;margin:24px}section{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}figure{margin:0;background:#e0e4e2;color:#172b38;padding:10px}img{width:100%;background:repeating-conic-gradient(#eee 0% 25%,#ddd 0% 50%) 0/24px 24px}figcaption{overflow-wrap:anywhere}</style>',
         '<h1>C–E · 94 ảnh gốc</h1><p>Ảnh concept, chưa nối game. Nhấn ảnh để xem bản gốc.</p>']
for group in 'CDE':
    gallery.append(f'<h2>{group}</h2><section>')
    for row in result:
        if row['group']!=group: continue
        rel=f"final/{group}/{row['id']}.png"
        gallery.append(f'<figure><a href="{rel}"><img loading="lazy" src="{rel}" alt="{html.escape(row["title"])}"></a><figcaption>{row["id"]}<br>{html.escape(row["title"])}</figcaption></figure>')
    gallery.append('</section>')
(WORK/'CDE_gallery.html').write_text('\n'.join(gallery),encoding='utf8')
print(json.dumps(summary,ensure_ascii=False))
