"""Prepare original C–E art requests; no API access or credentials here."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs/art'
OUT.mkdir(parents=True, exist_ok=True)
jobs = []
STYLE = ('Original contemporary Vietnamese port-city art. Cohesive refined semi-realistic stylized 3D aesthetic, '
         'natural proportions, warm cream, deep navy, sea teal and restrained flame-flower red palette, soft diffuse lighting, '
         'clean readable silhouettes. Entirely invented designs and fictional people, no resemblance to existing characters, '
         'no brands, logos, signatures or watermarks. ')

def add(group, kind, key, title, prompt, alpha=False):
    jobs.append(dict(id=f'{group}_{kind}_{key}', group=group, kind=kind, key=key, title=title,
                     model='gpt-image-2.5-sunburst', size='1024x1024', quality='high',
                     **({'background':'transparent'} if alpha else {}), prompt=STYLE+prompt))

careers = {
 'shipper': ('Giao hàng', 'sealed plain parcel with a delivery satchel'),
 'xeom': ('Xe ôm', 'two plain protective motorcycle helmets and a small route arrow'),
 'taxi': ('Taxi', 'invented compact passenger car and a location pin'),
 'quancoc': ('Quán cóc', 'small tea glass beside a low stool and plain kettle'),
 'guide': ('Hướng dẫn viên', 'folded city map with a small guide pennant'),
 'photographer': ('Nhiếp ảnh', 'original generic camera and a framing corner'),
 'fisher': ('Ngư dân', 'fishing float, rod and small silver fish'),
 'musician': ('Nhạc công', 'plain acoustic guitar and two simple musical notes'),
}
for key,(title,subject) in careers.items():
    add('C','job',key,title,f'One premium UI profession icon: {subject}. Centered isolated, thick clear silhouette, generous 12 percent safe margin, no lettering or numbers. True transparent background.',True)
    add('D','card',key,title,f'Full-bleed square profession card illustration: {subject} arranged with everyday tools of this profession on a warm cream work surface. A sea-teal ornamental border and red petal accent, leave upper fifth and lower fifth empty for later UI typography. No text or numbers.')

places = {
 'station':('Ga Hải Phòng','a railway station facade and track'),
 'opera':('Nhà hát lớn Hải Phòng','a neoclassical theatre facade'),
 'quanhoa':('Quán hoa','a small tiled flower kiosk and blossoms'),
 'lechan':('Tượng đài Lê Chân','a simplified upright monument silhouette on a pedestal'),
 'lake':('Hồ Tam Bạc','a peaceful oval lake, trees and walking path'),
 'market':('Chợ Sắt','market roof and small trading stalls'),
 'cathedral':('Nhà thờ Chính tòa Hải Phòng','a church with slender bell tower'),
 'postoffice':('Bưu điện Hải Phòng','a civic post office facade and an envelope'),
 'museum':('Bảo tàng Hải Phòng','a civic museum facade'),
 'bridge':('Cầu Hoàng Văn Thụ','a broad arch bridge above waves'),
 'port':('Cảng Hải Phòng','a harbor crane, freighter and waves'),
 'dennghe':('Đền Nghè','a traditional temple gateway with curved tile roof'),
 'dinhhk':('Đình Hàng Kênh','a traditional communal house roof'),
 'chuahang':('Chùa Hàng','a traditional Buddhist pagoda gateway'),
}
for key,(title,subject) in places.items():
    add('C','stamp',key,title,f'Invented travel-passport ink stamp, NOT an official seal. Round double ring, weathered deep teal rubber ink, central original tiny engraving of {subject}. Bottom arc contains exactly this Vietnamese place name, preserving every accent: "{title}". No other lettering, numbers, stars, heraldry or official emblems. Flat ink only, no paper or shadows. Centered with 10 percent margin, transparent background.',True)

for key,subject in {
 'market':'market stall with cloth canopy', 'station':'railway platform and small train',
 'dock':'boat beside jetty', 'cafe':'tea cup and low stool', 'parking':'parked car under a small roof, no letter P',
 'food':'bowl with chopsticks', 'repair':'crossed plain wrench and wheel', 'fuel':'generic fuel pump',
 'rest':'park bench', 'clinic':'medical bag with simple plus symbol', 'shop':'shopping basket',
 'quest':'open journal with small compass', 'home':'small Vietnamese townhouse', 'photo':'camera viewpoint',
}.items():
    add('C','map',key,key,f'One readable compact map POI icon, {subject}. Front three-quarter view, navy outline, cream fill and teal accent, no lettering, isolated on true transparent background, 15 percent safe margin.',True)
for key,subject in {
 'journal':'an open blank stitched notebook with a small red pressed petal, brass paperclip and pencil, top-down view',
 'onboarding':'a friendly arrival still life: folded map, plain helmet, water bottle, blank rail ticket and satchel, no people',
}.items():
    add('C','illustration',key,key,f'Editorial square journal illustration: {subject}. Centered composition on warm cream, generous negative space, no words or numbers.')
for key,subject in {
 'dialogue':'wide rounded dialogue panel centered vertically, thin navy-and-teal rim, small red petal corner, completely empty cream text area, no portrait',
 'choice':'wide rounded choice-button frame centered vertically, cream inset and navy rim, small teal chevron on left, completely empty center',
 'journal':'square open notebook page frame, thin stitched navy edge, small brass corner clip, completely empty cream central writing area',
}.items():
    add('C','frame',key,key,f'UI decorative asset: {subject}. Outer area true transparent, no letters or placeholder lines, subtle depth, keep all edges inside canvas.',True)

npcs=json.loads(Path('C:/Users/Admin/hp-world-work/dot3q/story_wt/content/dot3q/npcs.json').read_text(encoding='utf8'))['npcs']
looks={
 'man_ga':'49-year-old woman, observant warm face, dark hair in neat low bun, cream blouse and navy information-desk vest',
 'nghiem_buu':'67-year-old man, slim lined face, short silver hair, thin plain reading glasses, pale blue shirt and navy cardigan',
 'thao_hoa':'31-year-old woman, lively face, dark low ponytail with soft bangs, coral shirt and teal craft apron',
 'loc_ho':'54-year-old man, sun-warmed face, short graying hair, faded teal caretaker shirt with navy collar',
 'truc_so':'63-year-old man, calm broad face, short salt-and-pepper hair, cream shirt and brown bookbinding apron',
 'yen_tra':'36-year-old woman, welcoming face, shoulder-length dark hair tied back, cream blouse and teal tea-stall apron',
 'hien_lai':'34-year-old man, patient friendly face, neat short black hair, navy riding jacket with restrained teal piping',
 'binh_giao':'29-year-old woman, confident friendly face, black hair in practical braid, red delivery vest over cream shirt',
 'phuc_anh':'28-year-old man, thoughtful face, softly tousled short black hair, cream overshirt and navy camera strap',
 'sau_bien3':'58-year-old man, weathered kind face, short silver-black hair, navy dock jacket over teal shirt',
 'mai_nhac':'26-year-old woman, expressive gentle face, loosely tied long dark hair, red blouse and navy guitar strap',
}
for npc in npcs:
    key=npc['id']
    add('D','portrait',key,npc['name']['vi'],f'Dialogue portrait of a fictional Vietnamese {looks[key]}. N1-compatible refined natural facial anatomy, natural dark brown almond eyes, no exaggerated eyes. Bust crop, entire head and shoulders visible, three-quarter facing slightly left, eyes toward viewer, relaxed closed-mouth expression, no hands or props. Consistent soft studio lighting, no text, isolated true transparent background.',True)

scenes=[
 ('A page at the station','a blank loose notebook page clipped to a station notice board beside an unoccupied waiting bench and a simple lit lamp'),
 ('The folded corner','an open plain envelope, a folded blank page and a red pressed flower petal on a retired postal worker desk'),
 ('Paper flowers','a carefully folded paper-flower bouquet with an entirely blank gift card on a tiled flower kiosk counter'),
 ('The blue ink mark','a dry loose page showing one tiny blue right-angle ink mark, a broom resting by a lakeside bench'),
 ('The brass clip','a curved brass bookbinding clip, needle, thread and detached notebook spine on a clean craft workbench at a market'),
 ('The empty box','an open empty wooden storage box beside clean cover boards and an entirely blank inventory slip at a museum public meeting desk'),
 ('Two sheltered pages','a clean folder holding two blank loose pages under shelter near a traditional temple gate, gentle rain outside, no ritual scene'),
 ('The open door mark','a notebook page bearing a small simple drawing of an open door and lamp, a photograph of an arch bridge beside it at lakeside dusk'),
 ('The notebook reunited','an original seven-page notebook carefully rebound with a brass clip on a shared outdoor table near a neoclassical theatre, five empty chairs, morning warmth'),
]
for i,(title,subject) in enumerate(scenes):
    key=f'{i//3+1}_{i%3+1}'
    add('D','scene',key,title,f'Story journal vignette for a gentle neighborhood mystery: {subject}. Focus on evidence and everyday kindness, no people. Soft painted edges fading into cream corners, no readable text, no digits, no lettering anywhere. Square composition, main objects fully visible.')

vehicles={
 'motorbike':'original practical step-through motorcycle, two wheels, one seat, plain headlight, no identifiable production design',
 'cyclo':'original Vietnamese pedal cyclo with one front passenger seat, three wheels, simple fabric canopy, rear pedaling position',
 'boat':'original compact open passenger river boat with safe railings and small plain outboard motor',
 'bike':'original practical city bicycle with two wheels, step-through frame, rear rack and simple basket',
 'car':'original compact four-door passenger car with four wheels, practical proportions and fully invented body lines',
}
tiers={
 'thuong':('Thường','matte sea-teal body, plain dark trim, practical fabric upholstery, everyday clean finish'),
 'kha':('Khá','deep navy satin body, cream geometric wave stripe, brushed metal trim, restrained practical upgrade'),
 'vip':('VIP','pearl cream metallic body, teal geometric wave inlay, restrained warm white accent lamps, elegant red stitch detail'),
 'daigia':('Đại gia','deep midnight blue metallic body, original fine brass-colored geometric petal inlays, subtle teal accent lamps, refined premium upholstery'),
}
for key,subject in vehicles.items():
    for tier,(title,finish) in tiers.items():
        add('E','concept',key+'_'+tier,key+' / '+title,f'Vehicle cosmetic concept, {subject}. Finish: {finish}. Full vehicle entirely visible in front three-quarter view, camera at seat height, generous margin, neutral warm light gray studio floor and background. Cosmetics only, realistic safe wheels, no weapons, racing equipment, badge, lettering, numbers, plate text, logos or occupants. Keep silhouette practical; premium tiers change finish not performance.')
    add('E','fx',key,key+' / cosmetics',f'Original cosmetic material study for an {subject}. One clean square design board without lettering, showing three separated close-up samples: metallic sea-teal painted body surface, subtle warm-white lamp behind a plain lens, and navy upholstery with red stitching. Abstract curved panels only; no full vehicle, no text or logos. Physical materials, restrained glow, neutral studio backdrop. Reference for procedural materials, not a UV texture.')

(OUT/'CDE_prompts.jsonl').write_text(''.join(json.dumps(j,ensure_ascii=False)+'\n' for j in jobs),encoding='utf8')
(OUT/'CDE_manifest.json').write_text(json.dumps(jobs,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps({'total':len(jobs),'groups':{g:sum(j['group']==g for j in jobs) for g in 'CDE'}},ensure_ascii=False))
