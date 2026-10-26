"""Build the approved bilingual tour manuscript without retyping its dialogue.

Usage: python tools/build_tour_content.py <TOUR_SCRIPT.md> <TOUR_NOTES.md>
"""
import json
import re
import sys
from pathlib import Path

def read(name):
    return json.loads(Path(name).read_text(encoding='utf-8'))

def write(name, value):
    Path(name).write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

script = Path(sys.argv[1]).read_text(encoding='utf-8')
notes = Path(sys.argv[2]).read_text(encoding='utf-8')
sections = re.split(r'\n## ', script)[1:8]
stops = []
for section in sections:
    vi, en = section.split('<details>', 1)
    def lines(s):
        return re.findall(r'^\*\*[^\n]+|^\*\[1\][^\n]+', s, re.M)
    a, b = lines(vi), lines(en)
    # English stop heading and fact heading are not spoken manuscript lines.
    b = [x for x in b if not x.startswith('**Stop ')]
    assert len(a) == len(b), (len(a),len(b),section[:50])
    stops.append(list(zip(a,b)))

def pair(a,b): return {'vi':a,'en':b}
def clean(s):
    s = re.sub(r'^\*\*.*?\*\*\s*', '', s)
    s = re.sub(r'\s*\*\*\[.*?\]\*\*', '', s)
    return s.strip()

names = ['tour_toan','tour_nu','tour_hong','tour_minh','tour_lam','tour_thoa','tour_bay']
english = ['Uncle Toàn','Auntie Nụ','Hồng','Minh','Uncle Lâm','Auntie Thoa','Uncle Bảy']
vietnamese = ['Bác Toàn','Cô Nụ','Chị Hồng','Minh','Chú Lâm','Cô Thoa','Bác Bảy']
all_dialogues = []

def dialogue(stop, indices, key):
    rows = [(i,*stops[stop-1][i]) for i in indices]
    nodes=[]
    for j,(i,vi,en) in enumerate(rows):
        if vi.startswith('*[1]'): continue
        text=pair(clean(vi),clean(en))
        speaker=names[stop-1]; display=pair(vietnamese[stop-1],english[stop-1])
        if vi.startswith('**Linh'): speaker='linh_sang';display=pair('Linh','Linh')
        if 'Toàn:' in vi: speaker='tour_toan';display=pair(vietnamese[0],english[0])
        if 'Lâm' in vi: speaker='tour_lam';display=pair(vietnamese[4],english[4])
        node={'id':f'n{i}','speakerId':speaker,'speakerName':display,'text':text,'options':[]}
        if 'tin nhắn' in vi: node['message']=True
        if '**[Nút:' in vi: node['experience']=True
        following=rows[j+1] if j+1<len(rows) else None
        if following and following[1].startswith('*[1]'):
            opts=[]
            for s in following[1:]:
                m=re.match(r'\*\[1\] (.*?) / \[2\] (.*?)\*$',s)
                assert m,s
                opts.append(m.groups())
            node['options']=[{'id':f'answer{k+1}','text':pair(opts[0][k],opts[1][k]),'next':f'n{rows[j+2+k][0]}'} for k in range(2)]
        else:
            next_index=j+1
            if re.match(r'^\(1\)',text['vi']): next_index=j+2
            nxt=f'n{rows[next_index][0]}' if next_index<len(rows) else None
            node['options']=[{'id':'continue','text':pair('Tiếp tục','Continue'),**({'next':nxt} if nxt else {})}]
        for lang in ['vi','en']: node['text'][lang]=re.sub(r'^\([12]\)\s*','',node['text'][lang])
        nodes.append(node)
    d={'id':f'd.tour.{key}','version':33,'entry':nodes[0]['id'],'nodes':nodes}
    all_dialogues.append(d)
    return d['id']

quests=[]
def step(kind,vi,en,**kw): return {'kind':kind,'text':pair(vi,en),**kw}
def obs(name,vi,en):return step('event',vi,en,event='hp3d:tour-observation',match={'event':name})
def event(name,vi,en,**match):return step('event',vi,en,event='hp3d:'+name,match=match)
def feature(kind,id):return step(kind,{'intro':'Ngắm địa danh','stamp':'Đóng tem','fact':'Bạn có biết?','postcard':'Ghép bưu thiếp'}[kind],{'intro':'See the landmark','stamp':'Collect stamp','fact':'Did you know?','postcard':'Make a postcard'}[kind],**({'eventId':id} if id else {}))
def talk(stop,indices,key,target=True):return step('talk','Trò chuyện','Talk',dialogueId=dialogue(stop,indices,key),**({'target':{'npcId':names[stop-1],'radiusM':4}} if target else {}))
def goto(npc): return step('goto','Đi tới chỗ hẹn','Go to the meeting',target={'npcId':npc,'radiusM':4})
def facts(*ids):return [feature('fact','fact.'+i) for i in ids]
def quest(id,title,en,npc,steps):
    for i,s in enumerate(steps):s['id']=f's{i+1}'
    previous=quests[-1]['id'] if quests else None
    quests.append({'id':'story.'+id,'version':33,'kind':'main','status':'live','phase':'personal','title':pair(title,en),'summary':pair(title,en),'giver':{'npcId':npc},'requires':{'questDone':previous} if previous else {},'repeat':{'mode':'once'},'steps':steps,'rewards':{},'deskFallback':False,'pacing':{'minMinutes':1,'maxMinutes':3}})

quest('1.1','Chỗ hẹn đầu tiên','The first meeting','tour_toan',[
    feature('intro','opera'),talk(1,[0],'1.1.message',False),obs('coach:camera','Nhìn quanh tìm bác Toàn','Look around for Uncle Toàn'),obs('coach:walk','Đi tới ghế đá','Walk to the stone bench'),talk(1,range(1,7),'1.1'),obs('coach:run','Chạy một đoạn sang quán','Run a little towards the shop'),feature('stamp','stamp.opera'),*facts('opera.1','opera.2')])
quest('1.2','Quán bánh đa cô Nụ','Auntie Nụ’s noodle shop','tour_nu',[
    event('interior:entered','Vào quán bánh đa','Enter the noodle shop'),talk(2,[0],'1.2.welcome',False),event('interior:sat','Ngồi vào ghế trống','Sit at a free chair'),talk(2,[1,2,3,4,5,6,7,8],'1.2.order',False),event('food:eaten','Ăn tại bàn','Eat at the table'),talk(2,range(9,14),'1.2.pay',False),event('wallet:paid','Trả tiền ở quầy','Pay at the counter'),talk(2,[14],'1.2.leave',False),event('interior:left','Ra cửa về phố','Leave by the door'),feature('stamp','stamp.breakfast')])
quest('1.3','Linh gửi ghim','A pin from Linh','linh_sang',[talk(2,range(15,19),'1.3',False),obs('coach:destination','Đặt chỉ đường tới Quán Hoa','Set directions to Quán Hoa'),*facts('food.1','food.2')])
quest('2.1','Dãy mái ngói','Tiled roofs','tour_hong',[obs('coach:follow','Đi theo chỉ đường tới Quán Hoa','Follow directions to Quán Hoa'),goto('tour_hong'),feature('intro','quanhoa')])
quest('2.2','Tấm ảnh Quán Hoa','A photo of Quán Hoa','tour_hong',[talk(3,range(5),'2.2'),event('photo-taken','Chụp Quán Hoa bằng Máy ảnh','Photograph Quán Hoa with Camera',landmarkId='quanhoa'),event('stamp-added','Mở Sổ tem, bấm ô Quán Hoa','Open Stamp Book and tap Quán Hoa',id='stamp.quanhoa'),*facts('quanhoa.1')])
quest('2.3','Tìm tượng Lê Chân','Find Lê Chân’s statue','tour_hong',[talk(3,range(6,11),'2.3'),obs('coach:search','Tìm Lê Chân trên Bản đồ','Search for Lê Chân on Map'),obs('coach:destination','Đặt chỉ đường tới tượng','Set directions to the statue')])
quest('3.1','Quảng trường Lê Chân','Lê Chân Square','tour_minh',[goto('tour_minh'),feature('intro','lechan')])
quest('3.2','Đứng lùi ra một chút','Step back a little','tour_minh',[talk(4,range(8),'3.2')])
quest('3.3','Hỏi đường ra hồ','The way to the lake','tour_minh',[feature('stamp','stamp.lechan'),*facts('lechan.1','lechan.2'),talk(4,range(10,15),'3.3')])
quest('4.1','Ngồi sau xe chú Lâm','Pillion with Uncle Lâm','tour_lam',[goto('tour_lam'),talk(5,range(5),'4.1'),event('tour-ride-done','Lên xe ra hồ Tam Bạc','Ride to Tam Bạc Lake',id='TOUR_LC_LAKE')])
quest('4.2','Hồ là hồ, sông là sông','A lake and a river','tour_lam',[feature('intro','lake'),talk(5,range(7,15),'4.2'),feature('stamp','stamp.tambac'),*facts('tambac.1','tambac.2')])
quest('4.3','Tự đi thử xem','Try riding yourself','tour_lam',[obs('coach:motorbike','Gọi xe máy rồi lên xe','Call and mount your motorbike'),obs('coach:red-light','Đèn đỏ: dừng sau vạch, đợi đèn xanh','Red light: stop behind the line and wait for green'),goto('tour_thoa'),obs('vehicle:dismount','Xuống xe ở chợ Sắt','Dismount at Chợ Sắt')])
quest('5.1','Xe đẩy cạnh cô Thoa','Auntie Thoa’s cart','tour_thoa',[feature('intro','market'),talk(6,range(5),'5.1')])
quest('5.2','Bát hàng đầu tiên','Your first sale','tour_thoa',[obs('quan:open','Mở xe đẩy bán bánh đa cua','Open the bánh đa cua cart'),event('quan:ingredients','Lấy đủ năm nguyên liệu','Buy five ingredients'),talk(6,[5],'5.2.cook'),obs('quan:cooked','Nấu bánh đa cua','Cook bánh đa cua'),talk(6,[6,7],'5.2.wait'),event('quan:sale','Đợi khách mua bát đầu tiên','Wait for your first sale'),talk(6,[8,9],'5.2.sold')])
quest('5.3','Gọi chú Lâm','Call Uncle Lâm','tour_thoa',[feature('stamp','stamp.chosat'),*facts('chosat.1'),talk(6,[11,12],'5.3.message',False),event('contact:ride','Danh bạ → Chú Lâm → Gọi xe','Contacts → Uncle Lâm → Call a ride'),talk(6,[13],'5.3.call',False)])
quest('6.1','Ngoài cổng cảng','Outside the port gate','tour_bay',[event('tour-ride-done','Ngồi sau xe ra cảng','Ride pillion to the port',id='TOUR_MKT_PORT'),feature('intro','port'),goto('tour_bay'),talk(7,range(1,7),'6.1')])
quest('6.2','Hàng cẩu bên sông','Cranes by the river','tour_bay',[talk(7,[7],'6.2.photo'),feature('stamp','stamp.port'),*facts('port.1','port.2'),talk(7,[10],'6.2.ride'),event('tour-ride-done','Bác Bảy chở về Nhà hát','Ride back with Uncle Bảy',id='TOUR_PORT_OPERA')])
finale=feature('intro','opera');finale.update(force=True,shot='finale')
quest('6.3','Một vòng phố Cảng','A loop around Phố Cảng','linh_sang',[finale,talk(7,range(12,16),'6.3.welcome',False),obs('seat:sat','Ngồi bàn trà cùng Linh','Sit at the tea table with Linh'),talk(7,[16],'6.3.tea',False),obs('life:cafe-drink','Uống trà Linh mời','Have tea on Linh'),talk(7,[17],'6.3.choose',False),event('talent:chosen','Chọn việc mình thích trong Thiên phú','Choose what you like in Talents'),talk(7,range(18,23),'6.3.finale',False),feature('postcard',None),talk(7,[23],'6.3.end',False)])
# Messages and indoor dialogue use the current physical host, not a remote speaker.
hosts={'1.1':'tour_toan','1.2':'tour_nu','1.3':'tour_nu','5.3':'tour_thoa','6.1':'tour_thoa','6.3':'linh_sang'}
for q in quests:
    if q['id'] in ['story.1.3','story.6.1']:q['giver']['npcId']=hosts[q['id'][6:]]
    for s in q['steps']:
        if s['kind']=='talk' and 'target' not in s:
            s['target']={'npcId':hosts[q['id'][6:]],'radiusM':4}
for d in all_dialogues:
    if d['id']=='d.tour.1.2.order':
        d['nodes'][0]['options']=[{'id':'noodles','text':pair('Bánh đa cua','Bánh đa cua'),'next':'n2','effect':{'type':'setLocalFlag','value':'food_banhda'}},{'id':'bread','text':pair('Bánh mì que','Bánh mì que'),'next':'n3','effect':{'type':'setLocalFlag','value':'food_banhmi'}}]
        for n in d['nodes']:
            if n['id'] in ['n2','n3']:n['options'][0]['next']='n4'
            if n['id']=='n8':n['when']={'localFlag':'food_banhda'}
    if d['id']=='d.tour.6.3.finale':
        for n in d['nodes']:
            if n['id']=='n19':n['when']={'any':[{'hourRange':[18,24]},{'hourRange':[0,6]}]};n['options'][0]['next']='n20'
            if n['id']=='n20':n['when']={'hourRange':[6,18]}
    for n in d['nodes']:
        for lang in ['vi','en']:
            n['text'][lang]=re.sub(r'^\([^)]*\)\s*','',n['text'][lang])
        if n['speakerId']=='tour_toan' and d['id']=='d.tour.6.3.welcome':
            n['stage']=pair('Từ ghế đá','From the stone bench')
            for lang in ['vi','en']:n['text'][lang]=re.sub(r'^\*.*?\*\s*','',n['text'][lang])
for q in quests:
    for s in q['steps']:
        d=next((d for d in all_dialogues if d['id']==s.get('dialogueId')),None)
        if d and all(n.get('message') for n in d['nodes']):s['marker']='tour.message';s.pop('target',None)
write('content/dot3q/main.json',{'quests':quests})
old=read('content/dot3q/dialogues.json');old['dialogues']=[d for d in old['dialogues'] if not d['id'].startswith(('dialogue.v2.','d.tour.'))]+all_dialogues;write('content/dot3q/dialogues.json',old)

stamps=read('content/tour/stamps.json')
stamp_rows=[l for l in notes.splitlines() if re.match(r'\| `stamp\.',l)]
for s,line in zip(stamps['stamps'],stamp_rows):
    cells=[c.strip() for c in line.split('|')[1:-1]]
    vi,en=cells[4].split(' / ');s['name']=pair(vi,en)
    vi,en=cells[5].split(' / ');s['caption']=pair(vi,en)
    s['awardOrder']=s['displayOrder'];s.pop('returnToOpera',None)
write('content/tour/stamps.json',stamps)
factids=[['opera.1','opera.2'],['food.1','food.2'],['quanhoa.1'],['lechan.1','lechan.2'],['tambac.1','tambac.2'],['chosat.1'],['port.1','port.2']]
facts_catalog=read('content/tour/facts.json');byid={f['id']:f for f in facts_catalog['facts']}
for stop,ids in zip(stops,factids):
    rows=[(a,b) for a,b in stop if a.startswith('**Bạn có biết?**')]
    for id,(a,b) in zip(ids,rows):byid['fact.'+id]['text']=pair(clean(a),clean(b))
source_ids=['S10','S10','S04','S03','S01','S13','S13','S17','S09','S15','S01','S19']
culture=Path(sys.argv[1]).parent.parent/'story2/HP_CULTURE.md'
if culture.exists():
    sources={m[1]:{'label':m[2],'url':m[3]} for m in re.finditer(r'\| (S\d+) \| \[([^]]+)\]\(([^)]+)\)',culture.read_text(encoding='utf-8'))}
    for id,source in zip([i for ids in factids for i in ids],source_ids):byid['fact.'+id]['source']=sources[source]
write('content/tour/facts.json',facts_catalog)
write('content/tour/manuscript.json',{'version':33,'title':pair('Một vòng phố Cảng','A loop around Phố Cảng'),'stops':[{'id':i+1,'lines':[pair(a,b) for a,b in rows]} for i,rows in enumerate(stops)]})
write('content/tour/rides.json',{'rides':{id:{'driver':pair(vi,en),'subtitles':[{'at':at,'text':pair(clean(stops[stop-1][i][0]),clean(stops[stop-1][i][1]))} for at,i in cues]} for id,stop,vi,en,cues in [('TOUR_LC_LAKE',5,'Chú Lâm','Uncle Lâm',[(10,5),(50,6)]),('TOUR_MKT_PORT',7,'Chú Lâm','Uncle Lâm',[(10,0)]),('TOUR_PORT_OPERA',7,'Bác Bảy','Uncle Bảy',[(10,11)])]}})
positions=[(-23.49,102.87),(-54.01229854753978,62.95714750183606),(-16,138),(-208,190),(-203,194),(-1059,210),(829,-916)]
landmarks=['opera','opera','quanhoa','lechan','lechan','market','port']
scenes=[['1.1','6.3'],['1.2','1.3'],['2.1','2.2','2.3'],['3.1','3.2','3.3'],['3.3','4.1','4.2'],['4.3','5.1','5.2','5.3','6.1'],['6.1','6.2']]
npcs=read('content/dot3q/npcs.json');npcs['npcs']=[n for n in npcs['npcs'] if not n['id'].startswith('tour_')]
for i,id in enumerate(names):
    x,z=positions[i];anchors={'story.'+q:{'x':x,'z':z} for q in scenes[i]}
    if id=='tour_lam':anchors['story.4.2']={'x':-1000,'z':360}
    npcs['npcs'].append({'id':id,'name':pair(vietnamese[i],english[i]),'landmarkId':landmarks[i],'hours':[0,24],'age':[67,51,31,16,55,48,68][i],'bio':pair(vietnamese[i]+' dẫn bạn làm quen phố. ',english[i]+' helps you get to know the city.'),'publicPoint':{'x':x,'z':z},'sceneAnchors':anchors})
linh=next(n for n in npcs['npcs'] if n['id']=='linh_sang');linh['sceneAnchors']={'story.6.3':{'x':20.1,'z':68.57}}
write('content/dot3q/npcs.json',npcs)
roles=read('content/npc4/expand.json');roles['storyRole'].update(dict(zip(names,['33','03','05','34','11','03','17'])))
roles.setdefault('storyBase',{}).update(dict(zip(names,['P4','P1','P6','P5','P2','P1','P3'])))
write('content/npc4/expand.json',roles)
write('content/tour/places.json',{'breakfast':{'id':'rb-22712','type':'BÁNH ĐA CUA','storyId':'tour_breakfast','x':positions[1][0],'z':positions[1][1]}})
postcard=read('content/tour/postcard.json')
tables=[[c.strip() for c in l.split('|')[1:-1]] for l in script.splitlines() if l.startswith('|')]
titles=[pair(*r) for r in tables if len(r)==2 and '{name}' in r[0]]
captions=[pair(r[1],r[2]) for r in tables if len(r)==3 and '{n}' in r[1]]
assert len(titles)==3 and len(captions)==3
postcard.update(titles=titles,captions=captions,title=titles[0],caption=captions[0])
write('content/tour/postcard.json',postcard)
print(f'Built {len(quests)} quests, {len(all_dialogues)} dialogues, 7 stamps and 12 facts.')
