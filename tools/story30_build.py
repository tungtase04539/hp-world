"""Authoring source for S30. Write the review script before applying content."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT.parent / 'story30'
L = lambda vi, en: {'vi': vi, 'en': en}
# Each chapter has one location, one conversation scene and a short farewell.
CHAPTERS = [
 ('Sáng đầu tiên', 'First morning', 'quanhoa', 'linh_sang', 'Linh', 6,
  'Vỉa hè bên Quán hoa. Làm quen chân tay, ăn sáng rồi nhìn phố.',
  'The pavement by Quán hoa. Get your bearings, have breakfast and watch the street.',
  [
   ('Linh', 'Ghế này còn trống. Ngồi xuống đã, đi đâu mà vội.', 'This seat is free. Sit a moment, what’s the rush?', ['Cho mình bát bánh đa cua.', 'Mình ăn bánh mì que cay thôi.'], ['A bowl of bánh đa cua, please.', 'Just a spicy breadstick for me.']),
   ('Linh', 'Cay thì thêm từ từ. Cốc trà đá để bên tay kia, kẻo quệt đổ.', 'Go easy on the chilli. Your iced tea is on the other side, out of your elbow’s way.', ['Ừ, cho mình thêm cốc cà phê.', 'Ngồi nhìn phố tí nhỉ.'], ['I’ll have a coffee too.', 'Let’s watch the street for a bit.']),
   ('Linh', 'Mình nhắn địa chỉ rồi đấy. Mở điện thoại xem, lạc thì bản đồ tìm lại đường cho.', 'I’ve sent the address. Check your phone; the map will reroute if you miss a turn.', ['Để mình chụp góc phố này đã.', 'Có cả cái ghế của mình trong ảnh.'], ['Let me take a photo of this corner.', 'My little chair made it into the picture.']),
   ('Linh', 'Đồ mới đến mình để sẵn đây. Muốn thử việc gì thì mở mục Trải nghiệm, thích chỗ nào ghé chỗ ấy.', 'Your starter things are here. For something to try, open Experiences and pick a place you fancy.', ['Cất máy, đi dạo thôi.', 'Cho mình xem chỗ Trải nghiệm.'], ['Phone away. Let’s walk.', 'Show me Experiences.']),
  ]),
 ('Qua chợ', 'Past the market', 'market', 'truc_so', 'Bác Trực', 4,
  'Chợ Sắt, phía gần Tam Bạc. Chọn lời chỉ đường cho một người khách.',
  'Chợ Sắt, near Tam Bạc. Help a visitor find the riverside.',
  [
   ('Bác Trực', 'Đứng nép vào đây cháu. Người ta đang khiêng hàng qua.', 'Step over here. They’re carrying a load through.', ['Cháu đứng sát bên bác.', 'Cháu nhường lối rồi.'], ['I’ll stand beside you.', 'The way is clear.']),
   ('Khách', 'Ra Tam Bạc đi lối nào nhỉ? Tôi cứ nhìn mấy mái nhà cũ rồi quên cả rẽ.', 'Which way is Tam Bạc? I got distracted by the old roofs and missed the turn.', ['Bác đi về phía bờ sông kia ạ.', 'Cháu mở bản đồ chỉ bác nhé.'], ['Head towards the riverside there.', 'Let me show you on the map.']),
   ('Bác Trực', 'Sáng nào cũng nghe gọi nhau từ đầu chợ tới cuối chợ. Thiếu một tiếng lại thấy vắng.', 'Every morning, voices carry from one end of the market to the other. You notice when one is missing.', ['Bác nhớ cả tiếng người bán hàng à?', 'Cháu đứng nghe thêm chút.'], ['You recognise the sellers by their voices?', 'I’ll listen a little longer.']),
   ('Bác Trực', 'Nhớ chứ. Có bà hôm qua khản giọng, nay nghe gọi lại rồi.', 'One lady lost her voice yesterday. I heard her calling again today.', ['Thế là bác yên tâm rồi.', 'Cháu chào bác, cháu ra bến.'], ['That must be a relief.', 'See you. I’m heading towards the docks.']),
  ]),
 ('Gió phía bến', 'A breeze from the docks', 'port', 'sau_bien3', 'Chú Sáu', 4,
  'Lối công cộng ngoài cảng Hải Phòng. Đứng xem tàu, giữ lối vào thông thoáng.',
  'Public approach to Cảng Hải Phòng. Watch the ships while keeping the entrance clear.',
  [
   ('Chú Sáu', 'Đứng bên này nhìn được rồi. Trong kia xe hàng ra vào luôn.', 'You can see from this side. There are trucks coming and going inside.', ['Cháu đứng cạnh chú nhé.', 'Có tàu sắp vào hả chú?'], ['Mind if I stand here with you?', 'Is a ship coming in?']),
   ('Chú Sáu', 'Nghe còi kia. Ngày trước hết ca, chú vẫn đứng nán ở đây một lát.', 'Hear that horn? I used to linger here after my shift.', ['Chú chờ ai à?', 'Gió ngoài này dễ chịu thật.'], ['Were you waiting for someone?', 'There’s a nice breeze out here.']),
   ('Chú Sáu', 'Chờ thằng em. Hai anh em về chung một xe, nó cứ bảo chú tan sớm.', 'My younger brother and I shared a ride home. He always said I finished too early.', ['Chắc chú lại bảo em tan muộn.', 'Cháu nhìn thêm chuyến tàu này.'], ['And you said he finished too late?', 'I’ll watch this ship a bit longer.']),
   ('Chú Sáu', 'Ừ, cãi thế bao năm. Giờ nó nghỉ rồi, vẫn gọi hỏi chú về chưa.', 'We argued about that for years. He’s retired now, still calls to ask if I’m home.', ['Chú nghe máy đi ạ.', 'Cháu chào chú nhé.'], ['You’d better answer him.', 'See you around.']),
  ]),
 ('Nói to thôi', 'Just a loud voice', 'lake', 'yen_tra', 'Yến', 4,
  'Quán nước ven hồ Tam Bạc. Một chiếc ghế, một pha bóng kể lại cùng hàng xóm.',
  'A tea stall by Hồ Tam Bạc. A chair and a football moment shared with the neighbours.',
  [
   ('Yến', 'Ê, kéo chân vào! Cốc nóng ngay cạnh đấy.', 'Hey, mind your feet! There’s a hot cup right there.', ['Ôi, mình không để ý.', 'Mình tưởng bạn cáu.'], ['Oh, I didn’t see it.', 'I thought you were cross.']),
   ('Yến', 'Mình nói hơi to. Bỏng chân thì tối lại chẳng đi chơi được.', 'I’m a bit loud. Burn your foot and that’s your evening walk gone.', ['Cho mình ngồi ghế bên này nhé.', 'May bạn nhắc kịp.'], ['I’ll take this chair, then.', 'Glad you spotted it.']),
   ('Hàng xóm', 'Quả vừa rồi mà vào thì cả dãy ghế đứng hết! Lệch có tí.', 'If that shot had gone in, every chair here would’ve emptied! Just wide.', ['Suýt nữa mình cũng bật dậy.', 'Ngồi đây nghe đã thấy hồi hộp.'], ['I nearly jumped up too.', 'Even hearing about it is tense.']),
   ('Yến', 'Cứ ngồi. Trận sau ghé, mình chừa cái ghế chắc chân hơn.', 'Stay a while. Come next match; I’ll save you a steadier chair.', ['Nhớ chừa mình một chỗ nhé.', 'Lần sau mình qua.'], ['Save me a spot.', 'I’ll be back.']),
  ]),
 ('Dưới tán phượng', 'Under the flamboyant trees', 'lechan', 'phuc_anh', 'Phúc', 4,
  'Tượng Nữ tướng Lê Chân. Chọn khung ảnh, chừa lối cho người tới dâng hương.',
  'Tượng Nữ tướng Lê Chân. Frame a picture and leave room for visitors paying respects.',
  [
   ('Phúc', 'Lùi nửa bước nhé. Lấy cả tán phượng vào thì đỡ trống góc ảnh.', 'Half a step back. The tree canopy will fill that empty corner.', ['Mình lấy cả tượng nữa.', 'Đợi mấy bác đi qua đã.'], ['I’ll include the statue too.', 'Let’s wait for those visitors to pass.']),
   ('Phúc', 'Tượng Nữ tướng Lê Chân đấy. Bà có công khai lập trang An Biên, người ở đây vẫn nhớ.', 'That’s General Lê Chân. She is remembered here for establishing An Biên.', ['Mình cất máy một lát.', 'Bạn đứng sang đây chụp cùng không?'], ['I’ll put the camera down for a moment.', 'Would you like to be in the picture?']),
   ('Phúc', 'Mình đứng ngoài thôi. Bạn giữ bức này, lần sau quay lại xem phố đổi gì.', 'I’ll stay out of frame. Keep this one and compare it when you come back.', ['Mình giữ cả khoảng trời kia.', 'Tấm này được rồi.'], ['I’ll leave some sky in it.', 'This one will do.']),
   ('Phúc', 'Xong rồi thì ra Nhà hát nhé. Linh bảo có chỗ ngồi trên bậc thềm.', 'Head to the Opera House when you’re ready. Linh says there’s room on the steps.', ['Hẹn gặp lại bạn.', 'Mình qua chỗ Linh đây.'], ['See you again.', 'I’ll go and find Linh.']),
  ]),
 ('Một chỗ trên thềm', 'Room on the steps', 'opera', 'linh_toi', 'Linh', 5,
  'Quảng trường Nhà hát lớn Hải Phòng. Ngồi nghỉ, chọn một lời hẹn cho ngày mai.',
  'The square outside Nhà hát lớn Hải Phòng. Rest and make a small plan for tomorrow.',
  [
   ('Linh', 'Đây, còn chỗ. Đi một vòng rồi, có đói lại chưa?', 'Here, there’s room. Hungry again after all that walking?', ['Lại thèm bánh mì que rồi.', 'Cho mình ngồi thở đã.'], ['I could eat another spicy breadstick.', 'Let me catch my breath first.']),
   ('Linh', 'Mai cứ ra hàng cũ. Cô ấy nhớ người gọi ít cay nhanh lắm.', 'Try the same stall tomorrow. She never forgets who asks for less chilli.', ['Mình vẫn gọi như sáng nay.', 'Mai mình thử ăn cay thêm tí.'], ['Same order as this morning.', 'Maybe a little more chilli tomorrow.']),
   ('Linh', 'Đèn lên rồi kìa. Cất điện thoại đi, ngồi nhìn một lúc.', 'The lights are coming on. Put your phone away and sit a while.', ['Ừ, ngồi thêm chút.', 'Mai bạn có ra đây không?'], ['Yes, a little longer.', 'Will you be here tomorrow?']),
   ('Linh', 'Có chứ. Muộn thì cứ ngồi chỗ này, mình tìm được.', 'Of course. If I’m late, sit here and I’ll find you.', ['Mai gặp nhé.', 'Mình nhớ chỗ rồi.'], ['See you tomorrow.', 'I know the spot now.']),
  ]),
]

def draft():
    OUT.mkdir(parents=True, exist_ok=True)
    lines = ['# Truyện chính 30 phút', '', 'Bản biên tập S30, 26/10/2026. VI viết trước; EN viết lại theo cảnh.', '',
             'Sáu chương, mỗi chương hai cảnh tại cùng một nơi. Thời lượng dưới đây là mục tiêu thiết kế, chưa phải kết quả e2e. Đi bộ thường; nghề để người chơi tự chọn ngoài truyện.', '',
             'Đường giữa các chương dùng chỉ đường hiện có. Bốn chặng dài có xe ôm NPC 75 giây/chặng, có nút bỏ cảnh. Chặng tượng Lê Chân tới Nhà hát đi bộ. Chưa coi việc chọn lời thoại là đã ngồi xe, ăn hay chụp ảnh.', '',
             'Chương 1 dùng bàn trà và ghế nhựa đã có gần Quán hoa: ngồi qua API ghế thật, chọn bánh đa cua hoặc bánh mì que cay; Linh mời, không mở nghề nấu ăn và không cộng tiền. Có nút máy ảnh thật, lưu ảnh về máy. Các gợi ý thao tác không chặn người chơi.', '']
    for i, (vi,en,lm,npc,name,minutes,place,place_en,nodes) in enumerate(CHAPTERS,1):
        lines += [f'## Chương {i}: {vi} ({minutes} phút mục tiêu)', '', place, '',
                  '### Cảnh 1: Ghé lại', '', 'Thao tác: tới một điểm hẹn, trò chuyện và chọn lời đáp. ' + ('Trong cảnh: đi/chạy, xoay nhìn, mở điện thoại, bản đồ và chỉ đường; ngồi ăn, lưu ảnh bằng tính năng thật.' if i==1 else 'Chọn cách đáp phù hợp; không lấy, mang hay giao vật.'), '']
        for j,(speaker,text,en_text,opts,en_opts) in enumerate(nodes):
            if j==3: lines += ['### Cảnh 2: Chào nhau', '', 'Thao tác: chọn lời chào ngay tại chỗ; nhận mốc cuối chương.', '']
            lines += [f'**{speaker}:** {text}', '', '*'+ ' / '.join(opts) + '*', '']
        lines += ['<details><summary>English adaptation</summary>', '', f'### {en}', '', place_en, '']
        for speaker,text,en_text,opts,en_opts in nodes: lines += [f'**{speaker}:** {en_text}', '', '*'+ ' / '.join(en_opts) + '*', '']
        lines += ['</details>', '']
    lines += ['## Tự soát hai lượt', '',
      'Lượt 1 (humanizer): bỏ lời giảng về tính cách thành phố; để chuyện cốc nóng, ghế và cuộc gọi thể hiện sự quan tâm. Không khẩu hiệu, nhãn hàng, tên đội bóng hay câu chốt đạo lý.', '',
      'Lượt 2 (giọng và tính liên tục): mỗi bong bóng tối đa hai câu; không cố pha n/l; giữ xưng hô theo người nói. Câu về ánh đèn là diễn biến trong truyện, không được dùng để khẳng định đồng hồ máy chủ đã tối.', '',
      'Địa điểm đối chiếu js/landmarks.js và quest3 public points: quanhoa, market, port, lake, lechan, opera đều có trong khu chơi. Không dùng điểm Đồ Sơn ngoài vùng chơi.', '']
    (OUT / 'TRUYEN_30P.md').write_text('\n'.join(lines), encoding='utf-8')
    review=ROOT/'phaseD/story30'
    review.mkdir(parents=True,exist_ok=True)
    (review/'TRUYEN_30P.md').write_text('\n'.join(lines),encoding='utf-8')

def apply_content():
    folder = ROOT / 'content/dot3q'
    read = lambda name: json.loads((folder / (name+'.json')).read_text(encoding='utf-8'))
    write = lambda name,data: (folder/(name+'.json')).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    old = read('main')['quests']
    ds = read('dialogues')
    ds['dialogues'] = [d for d in ds['dialogues'] if not __import__('re').fullmatch(r'dialogue\.[1-6]_[1-3]',d['id'])]
    quests = []
    for i,(vi,en,lm,npc,name,minutes,place,place_en,nodes) in enumerate(CHAPTERS,1):
        for scene,indices in [(1,[0,1]),(2,[2]),(3,[3])]:
            qid = f'story.{i}.{scene}'
            previous = f'story.{i}.{scene-1}' if scene>1 else f'story.{i-1}.3' if i>1 else None
            q = dict(id=qid,version=30,kind='main',status='live',phase='personal',
                title=L(vi + (' · Chào nhau' if scene==3 else ''), en + (' · Farewell' if scene==3 else '')),
                summary=L(place,place_en),giver={'npcId':npc},requires={'questDone':previous} if previous else {},
                repeat={'mode':'once'},steps=[dict(id='conversation',kind='talk',text=L('Ghé lại, nói một câu rồi ngồi chơi chút.','Stop by, say hello and stay a while.'),target={'npcId':npc,'radiusM':4})],
                rewards=next(q['rewards'] for q in old if q['id']==qid),dialogueId=f'dialogue.{i}_{scene}',pacing={'minMinutes':1,'maxMinutes':3})
            dn=[]
            for k,index in enumerate(indices):
                speaker,text,en_text,opts,en_opts=nodes[index]
                dn.append(dict(id=f'line{k}',speakerId=npc,speakerName=L(speaker,{'Khách':'Visitor','Hàng xóm':'Neighbour'}.get(speaker,speaker)),text=L(text,en_text),options=[dict(id=f'answer{k}_{n}',text=L(a,b),next=f'line{k+1}' if k+1<len(indices) else None) for n,(a,b) in enumerate(zip(opts,en_opts))]))
            ds['dialogues'].append(dict(id=q['dialogueId'],version=30,entry='line0',facts=[dict(label='HU_CAU',text=L('Nhân vật và cuộc gặp là hư cấu.','The characters and encounters are fictional.'))],nodes=dn))
            quests.append(q)
    npcs=read('npcs')
    for c in [CHAPTERS[0],CHAPTERS[-1]]:
        if not any(n['id']==c[3] for n in npcs['npcs']):
            npcs['npcs'].append(dict(id=c[3],name=L('Linh','Linh'),landmarkId=c[2],hours=[0,23],afterHours={'kind':'service','serviceId':'story_meeting'},age=24,bio=L('Bạn hẹn cùng đi dạo phố.','A friend you meet for a walk.')))
    for row in npcs['npcs']:
        match=next((c for c in CHAPTERS if c[3]==row['id']),None)
        if match:
            row['landmarkId']=match[2]
            row['hours']=[0,23]
            row['hourRanges']=[[0,23],[23,24]]
            row.pop('requires',None)
            # Story encounters span a day in fiction, independent of the world clock.
    write('main',{'quests':quests})
    write('dialogues',ds)
    write('npcs',npcs)

if __name__ == '__main__':
    draft()
    if '--apply' in __import__('sys').argv:
        apply_content()
