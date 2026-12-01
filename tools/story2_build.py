"""Compile the approved bilingual manuscript; never translate/rewrite its copy."""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT.parent / 'story2'
if not (DOC/'TRUYEN_V2.md').exists(): DOC=ROOT/'docs/story2'
SOURCE = DOC / 'TRUYEN_V2.md'
FLAGS = [('tin_linh','nghi_linh'),('food_banhda','food_banhmi'),('an_cay','it_cay'),('doan_nguoi_chup','doan_an_hai'),('hua_mua_hoa','chi_hoi'),('do_phuc','day_phuc'),('ke_ngay','de_anh'),('thuong_phuc','treu_phuc'),('cau_nhieu','cau_it')]
NPC = {'Linh':'linh_sang','Phúc':'phuc_anh','Thảo':'thao_hoa','Trực':'truc_so','Thắng':'sau_bien3'}
SCENES = [
 ('linh_sang','opera-tea','camera:45, move:8, run:2; talk','tin_linh/nghi_linh → 6.3'),
 ('linh_sang','opera-tea','seat:sat; food selection; spice; food:eaten; phone:open:messages; talk','food_* + an_cay/it_cay → 6.3; doan_* → 4.3'),
 ('linh_sang','opera-tea','photo:saved; talk; map:destination quanhoa','experience button hp3d:phone-open'),
 ('thao_hoa','quanhoa','goto; talk; show photo','hua_mua_hoa/chi_hoi → 2.3,6.1'),
 ('thao_hoa','quanhoa','talk (Linh arrives)','ephemeral choice'),
 ('thao_hoa','quanhoa','talk; goto shuttle-opera','read hua_mua_hoa/chi_hoi'),
 ('truc_so','shuttle-opera','talk','do_phuc/day_phuc → 3.2,5.2'),
 ('truc_so','shuttle-opera','shuttle round max50s/3 drops; talk','cau_nhieu/cau_it from hits>=5'),
 ('truc_so','shuttle-opera','talk; show photo; board V2_3','receipt .3; ride authorized'),
 ('sau_bien3','port','V2_3 75s; ride dialogue','no choice'),
 ('sau_bien3','port','goto public gate; talk','ephemeral choice'),
 ('sau_bien3','port','show photo; talk; messages; board V2_4','read doan_*; ke_ngay/de_anh → 6.3'),
 ('phuc_anh','lechan','V2_4 75s; ride dialogue','no choice'),
 ('phuc_anh','lechan','goto public square; talk','read do_phuc/day_phuc; thuong_phuc/treu_phuc → 6.2'),
 ('phuc_anh','lechan','talk; map:destination story_phuong2','ephemeral choice'),
 ('linh_sang','story_phuong2','goto; talk','read hua_mua_hoa/chi_hoi'),
 ('linh_sang','story_phuong2','talk; photo:saved; talk','read thuong_phuc/treu_phuc; ephemeral caption'),
 ('linh_sang','opera-tea','goto; seat:sat; talk; reserved food:eaten or20s; messages; closing','read food_*+spice,ke_ngay/de_anh,tin_linh/nghi_linh'),
]

def spec():
    lines = ['# STORY V2 — đặc tả dựng trước triển khai','',
      'Nguồn chốt: TRUYEN_V2.md + V2_NOTES.md + AUDIT.md. OWNER_FEEDBACK.md chưa tồn tại khi lập đặc tả.',
      'Giữ 18 ID story.N.M, mốc story.N.3; rewards={} mọi cảnh (tổng chương 0 tiền/XP/vật phẩm). Quà khởi nghiệp theo claim C1 cũ, không cấp hai lần. Giữ móc thiên phú hiện có, không đổi ánh xạ.',
      'Dùng reducer/dialogue/ride/bench/breakfast/LIFE1 hiện hữu. Thêm điều kiện localFlag và ACK trong graph hội thoại; server chỉ xác nhận vị trí, không giả chứng thực ảnh. Save choices chứa flags; gom từ progress trước vào cảnh tiếp. Cặp cờ loại trừ; thiếu cờ chọn biến thể đầu.',
      'NPC: Linh=linh_sang, Phúc=phuc_anh, Thảo=thao_hoa, Trực=truc_so, Thắng=sau_bien3. Mẹ Linh/Chú Thắng cuối truyện chỉ liên hệ tin nhắn. Preset người dân: kiểm runtime npc4 trước khi chọn; không dùng asset pilot chưa tích hợp.',
      'Neo cảnh ưu tiên lịch, 24 giờ; điểm công cộng: tea(17.60,68.57), quanhoa(-22,134), shuttle(-9,102), port(823,-920), lechan(-208,190), phượng(-12,105). Talk4m; photo12m. Xe75s, dùng authority có sẵn. Ảnh tự dựng SVG từ hình học, không ảnh báo/ảnh thật.',
      '', '| Quest | NPC | Landmark/seat | Bước + tham số | Cờ đặt/gọi lại | i18n |','|---|---|---|---|---|---|']
    for i,(npc,lm,steps,flags) in enumerate(SCENES):
        c,s=i//3+1,i%3+1
        lines.append(f'| story.{c}.{s} | {npc} | {lm} | {steps} | {flags} | story.v2.{c}.{s}.* VI/EN |')
    lines += ['', 'Kiểm: schema + node --check; hồi quy flags/ACK/save/authority; quest3/story; pages+wave7; net; npm test server (chỉ SO-9 được ngoại lệ); browser gpulock .sh online+public solo; diag lite/full0JS. Đo đường chơi15ký tự/s, báo thật từng chương, không thêm chờ giả để đạt26–32phút. Xuất từ catalog thành TRUYEN_V2_DUNG.md.']
    lines += ['', '## Chốt ánh xạ runtime sau dựng',
      'Preset NPC4 (namedRole / base): linh_sang=31/P2, phuc_anh=29/P2, thao_hoa=05/P7, truc_so=09/P3, sau_bien3=18/P3. Mỗi cảnh dùng preset tương ứng NPC trong bảng; các vai phụ cùng cảnh lấy story2Anchor, không tạo người dân thứ hai.',
      'Tọa độ public thực thi: tea=(20.1,68.57), flowers=(-16,138), shuttle=(-9,102), port=(829,-916), lechan=(-208,190), phuong=(-12,105); tâm ghế opera-tea=(17.6,68.57). Zone ID story_v2_C_S; i18n node story.v2.C.S.NODE, option có hậu tố lựa chọn.',
      'Bảng trên là ý định dựng ban đầu. Graph thực thi dùng một bước talk conversation với ACK tại node; goto được thực hiện bằng chỉ đường và kiểm khoảng cách khi start/talk online. Di chuyển 2.3→3.1 ở đầu 3.1, không bắt đi khỏi NPC trước claim 2.3.',
      'Ngoại lệ xe được V2_NOTES cho phép: 4.1 nói tại sân trước khi lên V2_3, claim 4.1 rồi xe75s tới cảng; 5.1 nói tại cảng trước khi lên V2_4, claim 5.1 rồi xe75s tới Lê Chân. ID .3 và thưởng chương không thay đổi. Các câu thoại giữ nguyên; không phụ đề giữa chuyến.',
      'Mỗi chương tổng rewards={} (0 tiền/XP/vật phẩm); quà khởi nghiệp đi qua cơ chế ledger cũ. Lựa chọn nằm trong choices.flags và truyền qua mọi cảnh. Cảnh thiếu cờ dùng biến thể đầu; cau_it là mặc định khi chưa có kết quả đá cầu.']
    (DOC/'STORY_V2_SPEC.md').write_text('\n'.join(lines)+'\n',encoding='utf8')

def parse():
    scenes = {}
    lang='vi'; key=None
    for raw in SOURCE.read_text(encoding='utf8').splitlines():
        if raw.startswith('<details>'): lang='en'; key=None; continue
        if raw.startswith('</details>'): lang='vi'; key=None; continue
        m=re.match(r'### (?:Cảnh )?(\d)\.(\d):? (.+)',raw)
        if m:
            key=f'{m[1]}.{m[2]}'
            scenes.setdefault(key,{})[lang]={'title':m[3],'items':[]}
            continue
        if key is None or not raw.strip() or raw.startswith(('Nơi:','---','##','|')): continue
        raw=raw.strip()
        speaker=re.match(r'\*\*([^:]+):\*\* (.*)',raw)
        if speaker:
            name,body=speaker.groups(); cond=''
            m=re.match(r'\*\((.*?)\)\*\s*(.*)',body)
            if m:cond,body=m.groups()
            scenes[key][lang]['items'].append({'kind':'line','speaker':name,'text':body,'condition':cond})
        elif raw.startswith('*') and raw.endswith('*'):
            body=raw[1:-1]
            if ' / ' in body:
                scenes[key][lang]['items'].append({'kind':'choice','options':body.split(' / ')})
            else:
                cond='';m=re.match(r'\((.*?)\)\s*(.*)',body)
                if m:cond,body=m.groups()
                scenes[key][lang]['items'].append({'kind':'narration','text':body,'condition':cond})
    return scenes

def compile_story():
    data=parse(); read=lambda n:json.loads((ROOT/f'content/dot3q/{n}.json').read_text(encoding='utf8'))
    write=lambda n,v:(ROOT/f'content/dot3q/{n}.json').write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    dialogues=read('dialogues'); dialogues['dialogues']=[d for d in dialogues['dialogues'] if not re.match(r'dialogue\.[1-6]_[1-3]$',d['id']) and not d['id'].startswith('dialogue.v2.')]
    main=read('main'); strings={}; exported=['# Ba người, bốn suất — bản xuất từ catalog V2','']
    for i,(key,scene) in enumerate(data.items()):
        c,s=map(int,key.split('.')); npc,lm,_,_=SCENES[i]
        a,b=scene['vi']['items'],scene['en']['items']; assert len(a)==len(b)
        nodes=[]; last_choice=None; choice_index=0
        for j,(vi,en) in enumerate(zip(a,b)):
            if vi['kind']=='choice':
                options=[]; pair=[]
                for k,(v,e) in enumerate(zip(vi['options'],en['options'])):
                    m=re.search(r' \[([a-z_]+)\]$',v); flag=m[1] if m else f'v2_{c}_{s}_{choice_index}_{k+1}'
                    pair.append(flag)
                    clean=lambda t:re.sub(r' \[[a-z_]+\]$','',t)
                    options.append(dict(id=f'pick{j}_{k}',text={'vi':clean(v),'en':clean(e)},next=f'n{j+1}' if j+1<len(a) else None,effect={'type':'setLocalFlag','value':flag}))
                nodes[-1]['options']=options; last_choice=pair; choice_index+=1
                continue
            cond=vi.get('condition',''); tests=[]
            for pair in FLAGS:
                for flag in pair:
                    if re.search(r'\b'+flag+r'\b',cond):tests.append({'localFlag':flag})
            m=re.search(r'chọn (\d)',cond)
            if m and last_choice: tests=[{'localFlag':last_choice[int(m[1])-1]}]
            if 'nếu đỡ được nhiều' in cond:tests=[{'localFlag':'cau_nhieu'}]
            if 'nếu đỡ được ít' in cond:tests=[{'localFlag':'cau_it'}]
            # The running quip is reached after the real introductory run ACK.
            node=dict(id=f'n{j}',speakerId=NPC.get(vi.get('speaker','').split(' (')[0],npc),text={'vi':vi['text'],'en':en['text']},options=[dict(id=f'next{j}',text={'vi':'Tiếp','en':'Continue'},next=f'n{j+1}' if j+1<len(a) else None)])
            if '**[Nút:' in vi['text']:
                node['experience']=True
                node['text']={l:re.sub(r'\s*\*\*\[(?:Nút|Button):.*?\]\*\*','',t) for l,t in node['text'].items()}
            if vi['kind']=='narration':node['narration']=True
            else:node['speakerName']={'vi':vi['speaker'],'en':en['speaker']}
            if cond and not tests:node['stage']={'vi':cond,'en':en.get('condition','') or cond}
            if tests:node['when']=tests[0] if len(tests)==1 else {'all':tests}
            hint=vi['text']
            if hint.startswith('Gợi ý:'):
                ack=None
                if key=='1.1':ack='coach:basic'
                elif 'ngồi' in hint.lower():ack='seat:sat'
                elif 'bấm Ăn' in hint:ack='food:eaten'
                elif key in ['1.3','6.2'] and ('Máy ảnh' in hint or 'Máy ảnh' in hint or 'Máy ảnh' in hint or 'Máy' in hint):ack='photo:saved'
                elif 'Điện thoại' in hint:ack='phone:open:messages'
                elif 'Chỉ đường' in hint:ack='map:destination'
                elif key=='3.2':ack='shuttle:round_end'
                if ack:node['ack']=ack
                if 'đưa' in hint.lower() and 'ảnh' in hint.lower():node['image']='assets/story/v2/anh_cu_truoc.svg';node['ack']='photo:shown'
            if hint.startswith('Ảnh cũ,'):node['image']='assets/story/v2/anh_cu_truoc.svg';node['imageBack']='assets/story/v2/anh_cu_sau.svg'
            if vi.get('speaker','').endswith('(tin nhắn)'):node['message']=True
            node['textKey']=f'story.v2.{key}.{j}'
            strings[node['textKey']]=node['text']
            nodes.append(node)
        # The approved wording stays byte-for-byte, only bubble boundaries change.
        split_nodes=[]
        for node in nodes:
            pieces={}
            for language,t in node['text'].items():
                sentences=re.split(r'''(?<=[.!?])\s+|(?<=[.!?]["”'])\s+''',t)
                chunks=[];current=[]
                for sentence in sentences:
                    if current and (len(current)>=2 or len(' '.join(current+[sentence]))>280):chunks.append(' '.join(current));current=[]
                    current.append(sentence)
                if current:chunks.append(' '.join(current))
                pieces[language]=chunks
            count=max(map(len,pieces.values()))
            for language,chunks in pieces.items():
                while len(chunks)<count:
                    index=max(range(len(chunks)),key=lambda k:len(chunks[k]));t=chunks.pop(index);middle=t.rfind(' ',0,len(t)//2+10)
                    chunks[index:index]=[t[:middle],t[middle+1:]]
            for part in range(count):
                n=dict(node,id=node['id'] if part==0 else node['id']+f'_p{part}',text={l:pieces[l][part] for l in pieces})
                n['textKey']=node['textKey']+(f'.p{part}' if part else '')
                strings[n['textKey']]=n['text']
                if part<count-1:n['options']=[dict(id=f'continue_{node["id"]}_{part}',text={'vi':'Tiếp','en':'Continue'},next=node['id']+f'_p{part+1}')];n.pop('ack',None)
                split_nodes.append(n)
        nodes=split_nodes
        # Choice rows attach to the preceding spoken line; redirect missing row IDs.
        valid={n['id'] for n in nodes}
        for n in nodes:
            for opt in n['options']:
                if opt['next'] and opt['next'] not in valid:
                    index=int(opt['next'][1:])+1;opt['next']=f'n{index}' if f'n{index}' in valid else None
        d=dict(id=f'dialogue.v2.{key}',version=32,entry=nodes[0]['id'],facts=[{'label':'HU_CAU','text':{'vi':'Nhân vật và cuộc gặp là hư cấu.','en':'The characters and encounters are fictional.'}}],nodes=nodes)
        for n in nodes:
            for index,option in enumerate(n['options']):
                option['textKey']=n['textKey']+f'.opt.{index}'
                strings[option['textKey']]=option['text']
            if n.get('ack')=='shuttle:round_end':
                option=n['options'][0]
                n['options']=[dict(option,effect={'type':'setLocalFlag','value':'cau_it'}),dict(option,id=option['id']+'_many',effect={'type':'setLocalFlag','value':'cau_nhieu'})]
        if key=='5.2':d['facts'].append({'label':'THAT','source':'https://lechan.haiphong.gov.vn/tin-tuc-su-kien/phuong-le-chan-vung-dat-an-bien-lich-su-rang-ro-nhung-ngay-le-hoi-truyen-thong-nu-tuong-le-chan-873142','text':{'vi':'Ngày sinh Nữ tướng Lê Chân: 8/2 âm lịch.','en':'Lê Chân birthday: second lunar month, day eight.'}})
        dialogues['dialogues'].append(d)
        q=main['quests'][i];q.update(version=32,title={l:scene[l]['title'] for l in ['vi','en']},summary={l:scene[l]['title'] for l in ['vi','en']},giver={'npcId':'truc_so' if key=='4.1' else 'linh_sang' if key=='5.1' else npc},dialogueId=d['id'],deskFallback=False)
        q['steps']=[dict(id='conversation',kind='talk',text=q['title'],target={'zoneId':f'story_v2_{c}_{s}','radiusM':4})]
        exported += [f'## {q["id"]} — {q["title"]["vi"]}',
          'NPC: '+npc+'; target: '+json.dumps(q['steps'][0]['target'],ensure_ascii=False)+'; rewards: '+json.dumps(q['rewards']), '']
        for n in nodes:
            exported += [f'[{n["id"]}] '+ ('('+json.dumps(n['when'],ensure_ascii=False)+') ' if 'when' in n else '')+n.get('speakerName',{}).get('vi','')+': '+n['text']['vi'],n['text']['en']]
            for o in n['options']:
                if o.get('effect'): exported += ['- '+o['text']['vi']+' / '+o['text']['en']+' → '+o['effect']['value']]
            if 'ack' in n:exported+=['  ACK: '+n['ack']]
            if n.get('image'):exported+=['  Image: '+n['image']+(' | reverse: '+n['imageBack'] if n.get('imageBack') else '')]
            if n.get('textKey'):exported+=['  i18n: '+n['textKey']]
            exported+=['']
    write('main',main);write('dialogues',dialogues)
    npcs=read('npcs')
    for n in npcs['npcs']:
        if n['id'] in NPC.values():
            n['hours']=[0,23];n['hourRanges']=[[0,23],[23,24]]
        if n['id']=='sau_bien3':n['name']={'vi':'Chú Thắng','en':'Chú Thắng'};n['landmarkId']='port'
        if n['id']=='truc_so':n['landmarkId']='opera'
        if n['id']=='thao_hoa':n['bio']={'vi':'Chị Thảo bán hoa ở Quán Hoa từ bé.','en':'Thảo has sold flowers at Quán Hoa since she was little.'}
    write('npcs',npcs)
    (ROOT/'js/i18n_story2.js').write_text('// Generated from the approved manuscript by tools/story2_build.py.\nexport const STORY2_TEXT = '+json.dumps(strings,ensure_ascii=False,indent=2)+';\n',encoding='utf8')
    (DOC/'TRUYEN_V2_DUNG.md').write_text('\n'.join(exported),encoding='utf8')

if __name__ == '__main__':
    spec()
    compile_story()
    for key,scene in parse().items():
        a,b=scene['vi']['items'],scene['en']['items']
        print(key,len(a),len(b), 'OK' if len(a)==len(b) and all(x['kind']==y['kind'] for x,y in zip(a,b)) else 'MISMATCH')
