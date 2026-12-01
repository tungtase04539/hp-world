# Ba người, bốn suất — bản xuất từ catalog V2

## story.1.1 — Hàng xóm mới
NPC: linh_sang; target: {"zoneId": "story_v2_1_1", "radiusM": 4}; rewards: {}

[n0] : Bạn vừa ra tới quảng trường. Có người gọi to sau lưng.
You've just stepped onto the square. Someone shouts behind you.
  i18n: story.v2.1.1.0

[n1] Linh: Ê! Hàng xóm mới!
Oi! New neighbour!
  i18n: story.v2.1.1.1

[n1_p1] Linh: Quay lại, bên này cơ!
Turn round, over here!
  i18n: story.v2.1.1.1.p1

[n2] : Gợi ý: kéo chuột hoặc vuốt màn hình để xoay camera, tìm người đang vẫy. Đi tới; giữ nút Chạy để chạy.
Hint: drag or swipe to turn the camera and find who's waving. Walk over; hold Run to hurry.
  ACK: coach:basic
  i18n: story.v2.1.1.2

[n3] Linh: Chạy gì mà chạy, bánh còn đang nướng.
What are you sprinting for? The bread's still toasting.
  i18n: story.v2.1.1.3

[n4] Linh: Hôm qua bạn khuân đồ lên tầng ba, cả khu trọ biết mặt rồi. Mình là Linh, phòng sát vách.
You hauled your stuff up three floors yesterday, the whole building knows your face. I'm Linh, next door.
  i18n: story.v2.1.1.4

[n5] Linh: Đã hứa dẫn bạn đi ăn cho biết đường thì phải dẫn. Mà khoan, mẹ mình lại nhắn.
I said I'd take you out to eat so you'd learn your way, so here we are. Hang on, Mum's messaging again.
  i18n: story.v2.1.1.5

[n6] : Linh nhìn điện thoại, mặt nhăn lại.
Linh frowns at her phone.
  i18n: story.v2.1.1.6

[n7] Linh: Mẹ gửi cái ảnh cũ, hỏi "Chỗ này giờ còn không con?". Mình nhắn lại "Còn chứ, con biết thừa".
She sent an old photo: "Is this place still there?" And I told her, "Course it is, I know exactly where."
  i18n: story.v2.1.1.7

[n8] Linh: Thật ra mình chẳng biết ở đâu. Ăn xong giúp
I have no clue where it is. Help me find it after we eat?
  i18n: story.v2.1.1.8

[n8_p1] Linh: mình tìm nhé, chuyện nhỏ thôi.
Easy job.
- Biết thừa mà phải nhờ người mới đến à? / If you know exactly, why ask the new kid? → nghi_linh
- Được, đằng nào mình cũng chưa biết đi đâu / Sure, I don't know where anything is anyway → tin_linh
  i18n: story.v2.1.1.8.p1

[n10] ({"localFlag": "nghi_linh"}) Linh: Mới đến một hôm đã bắt bài mình rồi. Ngồi xuống, ăn xong cãi tiếp.
One day here and you've already got my number. Sit, eat, then argue.
  i18n: story.v2.1.1.10

[n11] ({"localFlag": "tin_linh"}) Linh: Thế mới là hàng xóm chứ. Ngồi đi, ăn xong là tìm ra ngay.
Now that's a neighbour. Sit down, we'll eat and have it found in no time.
  i18n: story.v2.1.1.11

## story.1.2 — Ăn đã rồi tính
NPC: linh_sang; target: {"zoneId": "story_v2_1_2", "radiusM": 4}; rewards: {}

[n0] : Gợi ý: đến gần ghế trống, bấm Ngồi.
Hint: go to a free stool and press Sit.
  ACK: seat:sat
  i18n: story.v2.1.2.0

[n1] Linh: Ghế thấp đấy, ngồi khéo kẻo đầu gối chạm cằm. Bạn ăn bánh đa cua hay bánh mì que?
Low stools, mind your knees don't hit your chin. Bánh đa cua or bánh mì que?
- Bánh đa cua / Crab noodle soup → food_banhda
- Bánh mì que / Little baguette sticks → food_banhmi
  i18n: story.v2.1.2.1

[n3] Linh: Cô ơi, cho cháu hai nâu đá nhé!
Two iced coffees, please!
  i18n: story.v2.1.2.3

[n4] Linh: Ăn cay được không? Mình thì cay mấy cũng chơi.
Can you handle spice? Me, I'll take any amount.
- Cay vào, càng cay càng tốt / Load it up, the hotter the better → an_cay
- Để riêng ra, mình tự chấm / On the side, I'll dip my own → it_cay
  i18n: story.v2.1.2.4

[n6] ({"localFlag": "an_cay"}) Linh: Được, hôm nay có người thi với mình.
Great, someone to compete with.
  i18n: story.v2.1.2.6

[n7] ({"localFlag": "it_cay"}) Linh: Khôn đấy. Để riêng thì khỏi ngồi khóc giữa phố.
Smart. Saves you crying in the middle of the street.
  i18n: story.v2.1.2.7

[n8] : Gợi ý: bấm Ăn.
Hint: press Eat.
  ACK: food:eaten
  i18n: story.v2.1.2.8

[n9] ({"localFlag": "food_banhmi"}) Linh: Cầm lúc nóng mà ăn, bánh vừa nướng lại đấy. Để nguội là dai như dép.
Eat them hot, they've just been re-toasted. Let them go cold and they're chewy as flip-flops.
  i18n: story.v2.1.2.9

[n10] ({"localFlag": "food_banhda"}) Linh: Đảo lên, chả lá lốt nằm dưới đáy. Bánh đa nó đỏ sẵn thế, không phải ớt đâu mà sợ.
Stir it, the betel-leaf patties sink to the bottom. The noodles are red already, it's not chilli, don't panic.
  i18n: story.v2.1.2.10

[n11] : Linh chấm một que bánh mì ngập chí chương, cắn một miếng rồi ho sặc sụa.
Linh drowns a bread stick in chí chương chilli sauce, takes a bite and chokes.
  i18n: story.v2.1.2.11

[n12] Linh: Không sao. Hôm nay chí chương nhiệt tình quá thôi.
I'm fine. The chí chương's just a bit enthusiastic today.
  i18n: story.v2.1.2.12

[n13] Linh: Mình gửi ảnh sang máy bạn rồi. Mở ra xem hộ, máy mình dính đầy chí chương.
I've sent you the photo. Have a look for me, my phone's covered in chilli.
  i18n: story.v2.1.2.13

[n14] : Gợi ý: mở Điện thoại → Tin nhắn → Linh.
Hint: open Phone → Messages → Linh.
  ACK: phone:open:messages
  i18n: story.v2.1.2.14

[n15] : Ảnh cũ, màu đã ngả. Ba người đàn ông mặc áo bảo hộ ngồi ghế nhựa quanh một bàn thấp.
An old, faded photo. Three men in work shirts on plastic stools round a low table.
  Image: assets/story/v2/anh_cu_truoc.svg | reverse: assets/story/v2/anh_cu_sau.svg
  i18n: story.v2.1.2.15

[n15_p1] : Trên bàn có bốn đĩa bánh mì que, bốn bát chí chương; một đĩa còn nguyên. Góc trên có cành phượng đỏ và một mép mái ngói.
Four plates of bread sticks, four little bowls of chilli sauce; one plate untouched. A red flamboyant branch and the edge of a tiled roof in the top corner.
  Image: assets/story/v2/anh_cu_truoc.svg | reverse: assets/story/v2/anh_cu_sau.svg
  i18n: story.v2.1.2.15.p1

[n15_p2] : Tấm thứ hai là mặt sau ảnh, chữ viết tay: "Ba người, bốn suất."
The second picture is the back of the print, handwritten: "Three people, four portions."
  Image: assets/story/v2/anh_cu_truoc.svg | reverse: assets/story/v2/anh_cu_sau.svg
  i18n: story.v2.1.2.15.p2

[n16] Linh: Ngày xưa mẹ mình bán bánh mì que quanh đây, hồi chưa đẻ ra mình.
Mum used to sell bread sticks round here, before I was born. Three people, four portions.
  i18n: story.v2.1.2.16

[n16_p1] Linh: Ba người mà bốn suất, mẹ đếm kiểu gì không biết.
How does she even count?
- Chắc suất của người cầm máy / Must be the photographer's → doan_nguoi_chup
- Có ông ăn hai suất chứ gì / One of them ate two, obviously → doan_an_hai
  i18n: story.v2.1.2.16.p1

[n18] ({"localFlag": "doan_nguoi_chup"}) Linh: Mẹ mình chụp á? Mẹ đứng bán thì ngồi ăn lúc nào.
Mum took it? She was the one selling, when would she sit and eat?
  i18n: story.v2.1.2.18

[n19] ({"localFlag": "doan_an_hai"}) Linh: Ăn hai thì phải béo chứ. Ba ông này gầy như que bánh mì.
Eat two and you'd be fat. These three are skinny as bread sticks.
  i18n: story.v2.1.2.19

## story.1.3 — Góc này không phải
NPC: linh_sang; target: {"zoneId": "story_v2_1_3", "radiusM": 4}; rewards: {}

[n0] Linh: Mẹ bảo hồi ấy bán ngay cạnh Nhà hát. Chắc chỗ này
Mum said she sold right by the Opera House. It must be here.
  i18n: story.v2.1.3.0

[n0_p1] Linh: chứ đâu, bạn chụp thử góc này xem.
Take one from this angle and let's see.
  i18n: story.v2.1.3.0.p1

[n1] : Gợi ý: mở Máy ảnh, ngắm về phía bàn và Nhà hát, bấm chụp.
Hint: open Camera, aim at the table and the Opera House, take a photo.
  ACK: photo:saved
  i18n: story.v2.1.3.1

[n2] : Linh cầm hai cái điện thoại, so đi so lại.
Linh holds both phones side by side.
  i18n: story.v2.1.3.2

[n3] Linh: Ơ. Chẳng giống tí gì.
Huh. Nothing like it.
  i18n: story.v2.1.3.3

[n4] Linh: Ảnh mẹ có mép mái ngói thấp này. Quanh đây mái ngói thấp thế này thì chỉ có Quán Hoa thôi.
Mum's has this low tiled roof. The only roofs that low round here are Quán Hoa, the flower kiosks.
  i18n: story.v2.1.3.4

[n5] Linh: Chị Thảo bán hoa ở đấy từ bé, hỏi chị
Chị Thảo's sold flowers there since she was little. Ask her and we've got it.
  i18n: story.v2.1.3.5

[n5_p1] Linh: ấy là ra. Chuyện nhỏ.
Easy job.
  i18n: story.v2.1.3.5.p1

[n6] : Điện thoại Linh đổ chuông.
Linh's phone rings.
  i18n: story.v2.1.3.6

[n7] Linh: Vâng, cháu ra ngay đây ạ!
Yes, I'm coming right now!
  i18n: story.v2.1.3.7

[n8] Linh: Thôi chết, xe mình đỗ chắn cửa nhà người ta. Bạn ra Quán Hoa trước đi, mình nhắn đường cho.
Oh no, I've parked across someone's door. Go on to Quán Hoa, I'll text you the way.
  i18n: story.v2.1.3.8

[n9] : Linh chạy đi. Điện thoại bạn rung hai lần.
Linh runs off. Your phone buzzes twice.
  i18n: story.v2.1.3.9

[n10] Linh (tin nhắn): Quán Hoa đây. Bấm vào ghim là có đường, cứ theo vạch mà đi.
Quán Hoa's here. Tap the pin for directions, then follow the line.
  i18n: story.v2.1.3.10

[n11] Linh (tin nhắn): À, bạn mới đến chưa có việc thì xem mấy chỗ Trải nghiệm trên bản đồ. Thử vài hôm là biết mình hợp việc gì.
Oh, and since you've only just arrived and haven't got a job yet, check out the Try-it spots on the map. Give a few a go and you'll soon know what suits you.
  i18n: story.v2.1.3.11

[n12] : Gợi ý: bấm ghim → Chỉ đường. Mở bản đồ bất cứ lúc nào bằng phím M.
Hint: tap the pin → Directions. Open the map any time with M.
  ACK: map:destination
  i18n: story.v2.1.3.12

## story.2.1 — Mua hay hỏi
NPC: thao_hoa; target: {"zoneId": "story_v2_2_1", "radiusM": 4}; rewards: {}

[n0] : Chị Thảo đang tỉa cành, kéo kêu lách cách. Cạnh xô hoa có một anh ngồi xổm, máy ảnh dí sát cánh hoa.
Thảo is trimming stems, scissors clicking. A young man crouches by a bucket of flowers, camera practically touching the petals.
  i18n: story.v2.2.1.0

[n1] Thảo: Mua hoa thì vào đây. Hỏi đường thì đứng sang kia, đừng chắn lối khách.
Buying flowers, come in. Asking directions, stand over there, you're blocking my customers.
- Em hỏi chút thôi, hỏi xong em mua / Just a quick question, then I'll buy something → hua_mua_hoa
- Em hỏi thôi, chưa mua đâu chị / Only asking, not buying, sorry → chi_hoi
  i18n: story.v2.2.1.1

[n3] ({"localFlag": "hua_mua_hoa"}) Thảo: Nói thế chị mới ngẩng lên đấy.
Well, that got me to look up. What is it?
  i18n: story.v2.2.1.3

[n3_p1] ({"localFlag": "hua_mua_hoa"}) Thảo: Hỏi gì, nói nhanh.
Quick.
  i18n: story.v2.2.1.3.p1

[n4] ({"localFlag": "chi_hoi"}) Thảo: Thật thà thế thì được. Hỏi gì nói
Honest, at least. What is it?
  i18n: story.v2.2.1.4

[n4_p1] ({"localFlag": "chi_hoi"}) Thảo: nhanh, chị đang bán.
Quick, I'm working.
  i18n: story.v2.2.1.4.p1

[n5] : Gợi ý: mở ảnh trong Tin nhắn, đưa chị Thảo xem.
Hint: open the photo in Messages and show it to Thảo.
  ACK: photo:shown
  Image: assets/story/v2/anh_cu_truoc.svg
  i18n: story.v2.2.1.5

[n6] : Chị Thảo đặt kéo xuống. Giọng nhỏ hẳn đi.
Thảo puts the scissors down. Her voice drops.
  i18n: story.v2.2.1.6

[n7] Thảo: Ơ, cái mái này là quán nhà chị đây. Còn hàng bánh mì này là hàng cô Hạnh.
Oh, that roof's our kiosk. And that bread stall is cô Hạnh's.
  i18n: story.v2.2.1.7

[n8] Thảo: Hồi chị bé tí, ngày nào cô cũng cho chị một que cháy cạnh. Ảnh này ở đâu ra thế em?
When I was tiny she gave me a burnt one every single day. Where did you get this?
  i18n: story.v2.2.1.8

## story.2.2 — Con cô Hạnh
NPC: thao_hoa; target: {"zoneId": "story_v2_2_2", "radiusM": 4}; rewards: {}

[n0] : Linh chạy tới, thở không ra hơi.
Linh runs up, completely out of breath.
  i18n: story.v2.2.2.0

[n1] Linh: Chị Thảo! Ảnh mẹ em đấy ạ.
Chị Thảo! That's my mum's photo.
  i18n: story.v2.2.2.1

[n2] Thảo: Con cô Hạnh đây à? Cái đứa ngày xưa ăn vụng chí chương rồi khóc ầm cả dãy hoa đấy hả?
You're cô Hạnh's girl? The one who pinched the chilli sauce and howled the whole row down?
  i18n: story.v2.2.2.2

[n3] Linh: Chị nhớ nhầm đứa khác rồi. Em ăn cay giỏi nhất khu.
You've got me mixed up with someone. I'm the best at spicy food round here.
- Nãy có người vừa sặc chí chương đấy chị / Someone choked on chilli sauce just now, actually → v2_2_2_0_1
- Mình không thấy gì đâu nhé / I didn't see a thing → v2_2_2_0_2
  i18n: story.v2.2.2.3

[n5] ({"localFlag": "v2_2_2_0_1"}) Thảo: Thấy chưa. Hai mươi năm vẫn y nguyên.
See? Twenty years and not a thing's changed.
  i18n: story.v2.2.2.5

[n6] ({"localFlag": "v2_2_2_0_1"}) Linh: Bạn đứng về phe ai đấy hả?
Whose side are you on?
  i18n: story.v2.2.2.6

[n7] ({"localFlag": "v2_2_2_0_2"}) Linh: Đấy, có người làm chứng.
There, a witness.
  i18n: story.v2.2.2.7

[n8] ({"localFlag": "v2_2_2_0_2"}) Thảo: Làm chứng gì mà mặt nhịn cười thế kia?
A witness trying that hard not to laugh?
  i18n: story.v2.2.2.8

[n9] Thảo: Hàng cô bày quanh mấy gốc phượng ngoài kia. Gốc nào thì chị
Her stall moved around those flamboyant trees out there. Which one, no idea.
  i18n: story.v2.2.2.9

[n9_p1] Thảo: chịu, hồi ấy chị mới cao bằng cái xô hoa.
I was the height of a flower bucket.
  i18n: story.v2.2.2.9.p1

[n10] Thảo: Cô nghỉ bán từ hồi em đi mẫu giáo. Mẹ em dạo này thế nào?
She stopped selling when you started kindergarten. How is she these days?
  i18n: story.v2.2.2.10

[n11] Linh: Mẹ em lên Hà Nội trông cháu rồi chị ạ. Ngày nào cũng hỏi Hải Phòng có gì mới.
She's in Hà Nội looking after my sister's baby. Asks every day what's new in Hải Phòng.
  i18n: story.v2.2.2.11

[n12] Thảo: Ừ, đi xa mới thấy nhớ. Thôi, hỏi nốt đi, khách chị đứng chờ kìa.
Yeah, you only miss it once you've gone. Right, finish your questions, I've got customers waiting.
  i18n: story.v2.2.2.12

## story.2.3 — Đội trường
NPC: thao_hoa; target: {"zoneId": "story_v2_2_3", "radiusM": 4}; rewards: {}

[n0] Linh: Ơ, Phúc! Ông ngồi đấy từ bao giờ thế?
Oh, Phúc! How long have you been down there?
  i18n: story.v2.2.3.0

[n1] Phúc: Từ lúc bà chưa đến. Đang lấy
Since before you showed up. I'm focusing.
  i18n: story.v2.2.3.1

[n1_p1] Phúc: nét, đừng đi qua.
Don't walk through.
  i18n: story.v2.2.3.1.p1

[n2] Thảo: Phúc chụp hoa cho chị đăng bán. Chụp một xô hoa mà kỹ như chụp ảnh cưới.
Phúc does the photos for my online shop. One bucket of flowers and he shoots it like a wedding.
  i18n: story.v2.2.3.2

[n3] Thảo: Ông ngồi giữa này là bác Trực. Ngày nào bác ấy chả ra sân bên Nhà hát đá cầu.
The one in the middle is bác Trực. He's out kicking shuttlecock by the Opera House every day.
  i18n: story.v2.2.3.3

[n4] Linh: Đá cầu à? Thế thì có Phúc đây rồi.
Shuttlecock? Then we've got Phúc.
  i18n: story.v2.2.3.4

[n4_p1] Linh: Hồi cấp ba ông ấy đá cho đội trường đấy.
He played for the school team.
  i18n: story.v2.2.3.4.p1

[n5] : Máy ảnh của Phúc khựng lại giữa chừng.
Phúc's camera freezes mid-shot.
  i18n: story.v2.2.3.5

[n6] Phúc: Chuyện lâu rồi.
That was ages ago.
  i18n: story.v2.2.3.6

[n7] Linh: Lâu gì, tuần trước ông còn kể. Đi, sang đấy
Ages? You were going on about it last week.
  i18n: story.v2.2.3.7

[n7_p1] Linh: nói chuyện với bác ấy cho dễ.
Come on, you can talk to him.
  i18n: story.v2.2.3.7.p1

[n8] Phúc: Để tôi chụp nốt xô này đã.
Let me finish this bucket first.
  i18n: story.v2.2.3.8

[n9] Thảo: Xô này chụp ba lượt rồi. Đi đi, ngồi đấy
You've shot this bucket three times. Go.
  i18n: story.v2.2.3.9

[n9_p1] Thảo: chắn hết khách của chị.
You're blocking all my customers.
  i18n: story.v2.2.3.9.p1

[n10] ({"localFlag": "hua_mua_hoa"}) Thảo: Còn em, hứa mua hoa rồi đấy nhé. Chị nhớ mặt rồi.
And you, you promised to buy. I've got your face.
  i18n: story.v2.2.3.10

[n11] ({"localFlag": "chi_hoi"}) Thảo: Còn em, lần sau mua thì bảo chị, chị bớt cho.
And you, next time you're buying, tell me and I'll do you a deal.
  i18n: story.v2.2.3.11

[n12] : Gợi ý: đi sang sân đá cầu cạnh Nhà hát.
Hint: head to the shuttlecock court by the Opera House.
  i18n: story.v2.2.3.12

## story.3.1 — Đá xong mới hỏi
NPC: truc_so; target: {"zoneId": "story_v2_3_1", "radiusM": 4}; rewards: {}

[n0] : Bác Trực đứng giữa vòng, tâng cầu bằng má trong bàn chân, mắt không rời quả cầu.
Bác Trực stands in the middle of the circle, keeping the shuttlecock up with the inside of his foot, eyes never leaving it.
  i18n: story.v2.3.1.0

[n1] Trực: Đứng xa ra. Cầu nó không có mắt đâu.
Stand back. The shuttle can't see where it's going.
  i18n: story.v2.3.1.1

[n2] Linh: Bác ơi, cháu hỏi bác cái ảnh này một tí...
Bác, can I just ask you about this photo...
  i18n: story.v2.3.1.2

[n3] Trực: Đang đá. Đá xong hỏi.
I'm playing. Ask after.
  i18n: story.v2.3.1.3

[n4] Trực: Bên này thiếu một chân. Đứa nào vào thì
We're one short on this side. Anyone who's in, get in.
  i18n: story.v2.3.1.4

[n4_p1] Trực: vào, không thì đứng xa ra.
Otherwise stand back.
  i18n: story.v2.3.1.4.p1

[n5] Linh: Có người đây bác! Bạn cháu đá đội trường đấy ạ.
We've got someone, bác! My friend played for the school team.
  i18n: story.v2.3.1.5

[n6] Phúc: Cháu... hôm nay cháu đi dép.
I... I'm in flip-flops today.
  i18n: story.v2.3.1.6

[n7] Trực: Bác cũng đi dép.
So am I.
- Để mình vào, Phúc chụp hộ cho / I'll go in, Phúc can take pictures → do_phuc
- Đội trường cơ mà, Phúc vào cùng mình / School team, isn't it? Phúc, you're in with me → day_phuc
  i18n: story.v2.3.1.7

[n9] ({"localFlag": "do_phuc"}) Phúc: Ừ. Ừ, để mình chụp, góc
Yeah. Yeah, I'll shoot.
  i18n: story.v2.3.1.9

[n9_p1] ({"localFlag": "do_phuc"}) Phúc: này đẹp.
Good angle here.
  i18n: story.v2.3.1.9.p1

[n10] ({"localFlag": "day_phuc"}) Phúc: ...Được. Nhưng ai cười là tôi về.
...Fine. But if anyone laughs, I'm going home.
  i18n: story.v2.3.1.10

[n11] ({"localFlag": "day_phuc"}) : Phúc bước vào vòng. Quả đầu tiên rơi trúng trán.
Phúc steps into the circle. The first shuttle bounces off his forehead.
  i18n: story.v2.3.1.11

[n12] ({"localFlag": "day_phuc"}) Trực: Thôi. Ra chụp đi.
Right. Go and take pictures.
  i18n: story.v2.3.1.12

## story.3.2 — Một ván
NPC: truc_so; target: {"zoneId": "story_v2_3_2", "radiusM": 4}; rewards: {}

[n0] : Gợi ý: đá cầu, đỡ và chuyền cho cầu khỏi chạm đất.
Hint: play shuttlecock, keep it off the ground.
- Tiếp / Continue → cau_it
- Tiếp / Continue → cau_nhieu
  ACK: shuttle:round_end
  i18n: story.v2.3.2.0

[n1] ({"localFlag": "cau_nhieu"}) Trực: Được. Chân này đá được.
Good. These feet can play.
  i18n: story.v2.3.2.1

[n2] ({"localFlag": "cau_it"}) Trực: Chân còn cứng. Đá nhiều là mềm.
Feet are still stiff. Play more and they loosen up.
  i18n: story.v2.3.2.2

[n3] Linh: Giá mà mình vào thì...
Now if I'd gone in...
  i18n: story.v2.3.2.3

[n4] Trực: Cháu vào đi.
Go in, then.
  i18n: story.v2.3.2.4

[n5] Linh: Thôi ạ, cháu đang no.
Oh no, I've just eaten.
  i18n: story.v2.3.2.5

[n6] ({"localFlag": "do_phuc"}) Trực: Thế cậu đội trường kia, sao cứ đứng ngoài thế?
And you, Mr School Team, why are you always on the sidelines?
  i18n: story.v2.3.2.6

[n7] ({"localFlag": "day_phuc"}) Trực: Đội trường nào mà đỡ cầu bằng trán?
What school team heads the shuttle with its face?
  i18n: story.v2.3.2.7

[n8] Phúc: Cháu ở đội trường thật mà bác. Cháu giữ nước.
I was on the school team, honestly. I did the water.
  i18n: story.v2.3.2.8

[n9] Linh: Giữ nước?!
The water?!
  i18n: story.v2.3.2.9

[n10] Phúc: Ba năm. Không nghỉ buổi nào.
Three years. Never missed a session.
  i18n: story.v2.3.2.10

## story.3.3 — Thằng Tuấn gầy nhom
NPC: truc_so; target: {"zoneId": "story_v2_3_3", "radiusM": 4}; rewards: {}

[n0] Trực: Giờ hỏi. Ảnh gì?
Now ask. What photo?
  i18n: story.v2.3.3.0

[n1] : Gợi ý: mở ảnh, đưa bác Trực xem.
Hint: open the photo and show bác Trực.
  ACK: photo:shown
  Image: assets/story/v2/anh_cu_truoc.svg
  i18n: story.v2.3.3.1

[n2] : Bác Trực nhìn rất lâu, không nói gì.
Trực looks at it for a long time without a word.
  i18n: story.v2.3.3.2

[n3] Trực: Hàng cái Hạnh.
Hạnh's stall.
  i18n: story.v2.3.3.3

[n4] Linh: Mẹ cháu đấy ạ!
That's my mum!
  i18n: story.v2.3.3.4

[n5] Trực: Thằng ngồi giữa tóc dày này là bác. Hồi ấy còn tóc.
The one in the middle with all the hair is me. Back when I had hair.
  i18n: story.v2.3.3.5

[n6] Trực: Ngồi bên trái là thằng Thắng. Còn thằng gầy nhom cạnh cái đĩa còn nguyên là thằng Tuấn.
On the left, that's Thắng. And the skinny one next to the full plate is Tuấn.
  i18n: story.v2.3.3.6

[n7] Linh: Tuấn ạ? Bố cháu cũng tên Tuấn.
Tuấn? My dad's called Tuấn.
  i18n: story.v2.3.3.7

[n8] Trực: Con cái Hạnh với thằng Tuấn đấy à?
You're Hạnh and Tuấn's girl?
  i18n: story.v2.3.3.8

[n9] Linh: Nhưng bố cháu bảo quen mẹ ở đám cưới bạn cơ mà!
But Dad says he met Mum at a friend's wedding!
  i18n: story.v2.3.3.9

[n10] Trực: Đám cưới nào. Ngày nào nó chả ngồi lì ở hàng ấy, ăn xong không chịu về.
Wedding, my foot. He sat at that stall every day and wouldn't go home.
  i18n: story.v2.3.3.10

[n11] Linh: Thế cái đĩa thứ tư là của ai hả bác?
So whose was the fourth plate, bác?
  i18n: story.v2.3.3.11

[n12] Trực: Thằng Tuấn gọi. Lần nào cũng bốn suất,
Tuấn ordered it. Four portions, every time.
  i18n: story.v2.3.3.12

[n12_p1] Trực: bác cứ tưởng nó ăn khỏe.
I thought he just ate a lot.
  i18n: story.v2.3.3.12.p1

[n13] Trực: Thằng Thắng ngồi sát nó, chắc nó biết. Nó vẫn làm ca ở cảng.
Thắng sat right next to him, he'll know. Still works shifts at the port.
  i18n: story.v2.3.3.13

[n14] : Bác Trực bấm điện thoại, nói rất to.
Trực dials and talks very loudly.
  i18n: story.v2.3.3.14

[n15] Trực: Thắng à? Ra ngoài cổng đợi, đừng bắt bọn tôi vào trong.
Thắng? Wait outside the gate, don't make us come in.
  i18n: story.v2.3.3.15

[n15_p1] Trực: Con cái Hạnh đây này.
I've got Hạnh's girl here.
  i18n: story.v2.3.3.15.p1

[n16] Trực: Lên xe, bác chở. Cháu Linh có xe thì đi theo.
Get on, I'll take you. Linh, you've got a bike, follow us.
  i18n: story.v2.3.3.16

[n17] Phúc: Mọi người đi trước đi. Cháu đi mua chai nước.
You go ahead. I'm getting a bottle of water.
  i18n: story.v2.3.3.17

[n18] Linh: Nhanh lên đấy. Ông mà trốn là tôi biết.
Be quick. If you're doing a runner, I'll know.
  i18n: story.v2.3.3.18

[n19] : Gợi ý: đến cạnh xe bác Trực, bấm Lên xe.
Hint: go to bác Trực's motorbike and press Get on.
  i18n: story.v2.3.3.19

## story.4.1 — Sau xe bác Trực
NPC: sau_bien3; target: {"zoneId": "story_v2_4_1", "radiusM": 4}; rewards: {}

[n0] Trực: Bám vào. Bác đi chậm, không phanh gấp đâu.
Hold on. I ride slow, I won't brake hard.
  i18n: story.v2.4.1.0

[n1] Trực: Ngày trước hết ca, ba thằng đi bộ từ cổng cảng ra hàng cái Hạnh. Đi bộ mà còn nhanh hơn bây giờ đi xe.
Back then, after a shift, the three of us walked from the port gate to Hạnh's stall. Walking was quicker than driving is now.
  i18n: story.v2.4.1.1

[n2] : Xe Linh vọt qua bên cạnh.
Linh's bike shoots past.
  i18n: story.v2.4.1.2

[n3] Linh: Bác ơi, cháu đi trước nhé!
Bác, I'll go on ahead!
  i18n: story.v2.4.1.3

[n4] Trực: Nhẹ thôi! ...Con nhà ai mà
Easy! ...Whose kid rides like that?
  i18n: story.v2.4.1.4

[n4_p1] Trực: phóng y như bố nó.
Same as her dad.
  i18n: story.v2.4.1.4.p1

## story.4.2 — Hỏi bóng đã
NPC: sau_bien3; target: {"zoneId": "story_v2_4_2", "radiusM": 4}; rewards: {}

[n0] : Linh đã tới trước, đứng cạnh một người đàn ông ngồi ở bậc thấp ngoài cổng. Áo bảo hộ vắt vai, tay cầm túi bánh mì.
Linh got there first and is standing next to a man sitting on a low step outside the gate. Work shirt slung over his shoulder, a bag of bread in his hand.
  i18n: story.v2.4.2.0

[n0_p1] : Phía sau, xa xa là cần cẩu bên sông Cấm.
Beyond him, cranes stand out along the Cấm river.
  i18n: story.v2.4.2.0.p1

[n1] Thắng: Ông Trực, trận vừa rồi xem chưa? Phút cuối mà để thế, tôi tiếc mất ngủ.
Trực, did you see the last match? Throwing it away in the last minute like that, I couldn't sleep.
  i18n: story.v2.4.2.1

[n2] Trực: Bóng để sau. Con bé này đúng là con cái Hạnh đấy.
Football later. This one really is Hạnh's girl.
  i18n: story.v2.4.2.2

[n3] Thắng: Ối giời, thế à? Nó bảo mà tôi chưa dám tin.
Good grief, really? She said so, but I didn't dare believe her.
  i18n: story.v2.4.2.3

[n4] Trực: Tin đi. Phóng xe y như thằng Tuấn.
Believe it. Rides like Tuấn.
  i18n: story.v2.4.2.4

[n5] Thắng: Đứng ngoài này thôi nhé, trong kia xe hàng ra vào suốt.
Let's stay out here, trucks are in and out of there all the time.
  i18n: story.v2.4.2.5

[n6] Thắng: Còn cháu, có hay ra sân Lạch Tray không?
And you, do you go to matches at Lạch Tray?
- Có chứ, đội thành phố đá là cháu ra / Course, whenever the city team plays → v2_4_2_0_1
- Cháu chưa xem trận nào bao giờ / I've never been to a match → v2_4_2_0_2
  i18n: story.v2.4.2.6

[n8] ({"localFlag": "v2_4_2_0_1"}) Thắng: Được! Trận tới ra sân, chú cháu mình một hội.
Good on you! Next match, you and me.
  i18n: story.v2.4.2.8

[n8_p1] ({"localFlag": "v2_4_2_0_1"}) Thắng: Ông Trực thì chỉ ngồi nhà chê.
Trực just sits at home and moans.
  i18n: story.v2.4.2.8.p1

[n9] ({"localFlag": "v2_4_2_0_1"}) Trực: Chê đúng còn hơn hò sai.
Moaning right beats cheering wrong.
  i18n: story.v2.4.2.9

[n10] ({"localFlag": "v2_4_2_0_2"}) Thắng: Chưa xem thì ra xem một lần cho biết. Thua
Then go once and see. Lose, you still go.
  i18n: story.v2.4.2.10

[n10_p1] ({"localFlag": "v2_4_2_0_2"}) Thắng: cũng ra, thắng thì càng phải ra.
Win, you've got to go.
  i18n: story.v2.4.2.10.p1

## story.4.3 — Suất thứ tư
NPC: sau_bien3; target: {"zoneId": "story_v2_4_3", "radiusM": 4}; rewards: {}

[n0] : Gợi ý: mở ảnh, đưa chú Thắng xem.
Hint: open the photo and show chú Thắng.
  ACK: photo:shown
  Image: assets/story/v2/anh_cu_truoc.svg
  i18n: story.v2.4.3.0

[n1] : Chú Thắng cầm điện thoại ra xa, rồi kéo lại gần.
Thắng holds the phone at arm's length, then pulls it close.
  i18n: story.v2.4.3.1

[n2] Thắng: Mắt chú kém rồi. Ơ...
My eyes aren't what they were. Oh...
  i18n: story.v2.4.3.2

[n2_p1] Thắng: cái bàn này.
that table.
  i18n: story.v2.4.3.2.p1

[n3] Thắng: Suất thứ tư là của mẹ cháu.
The fourth portion was your mum's.
  i18n: story.v2.4.3.3

[n4] Thắng: Cái Hạnh nướng bánh cho cả dãy, bao giờ cũng ăn sau cùng. Bánh nguội dai như dép mà vẫn bảo ngon.
Hạnh toasted bread for the whole street and always ate last. Cold bread, chewy as a flip-flop, and she'd still say it was lovely.
  i18n: story.v2.4.3.4

[n5] Thắng: Thằng Tuấn mới nghĩ ra trò gọi bốn suất. Trả tiền trước, bắt cô ấy ngồi xuống ăn lúc còn nóng.
So Tuấn came up with ordering four. Paid up front, so she'd have to sit down and eat while it was hot.
  i18n: story.v2.4.3.5

[n6] Linh: Thế mẹ cháu có ngồi không ạ?
And did she sit down?
  i18n: story.v2.4.3.6

[n7] Thắng: Ngồi đâu mà ngồi. Lần nào cũng "để em bán nốt", lần nào suất ấy cũng nguội.
Did she heck. Every time, "let me just finish serving", and every time it went cold.
  i18n: story.v2.4.3.7

[n8] Trực: Có mỗi hôm chụp ảnh là chịu ngồi.
Only sat down the day of the photo.
  i18n: story.v2.4.3.8

[n9] Thắng: Ngồi được một tí lại đứng dậy, bảo để em chụp cái bàn đông vui này đã. Thế là lại nguội.
Sat for a second, then jumped up, "let me take a picture of this nice busy table first". So it went cold again.
  i18n: story.v2.4.3.9

[n10] Linh: Thế cuối cùng ai ăn?
So who ate it in the end?
  i18n: story.v2.4.3.10

[n11] Thắng: Thằng Tuấn chứ ai. Hôm nào cũng thế.
Tuấn, who else. Every single day.
  i18n: story.v2.4.3.11

[n12] ({"localFlag": "doan_nguoi_chup"}) Linh: Bạn đoán đúng từ đầu. Suất của người cầm máy thật.
You guessed it from the start. The photographer's portion.
  i18n: story.v2.4.3.12

[n13] ({"localFlag": "doan_an_hai"}) Linh: Bạn bảo có người ăn hai suất. Đúng thật, mà người ấy là bố mình.
You said one of them ate two. You were right, and it was my dad.
  i18n: story.v2.4.3.13

[n14] Thắng: Bố cháu nhát lắm. Gọi bốn suất gần một năm mới dám rủ đi chơi.
Your dad was shy. Ordered four portions for nearly a year before he dared ask her out.
  i18n: story.v2.4.3.14

[n15] : Linh cười, rồi im một lúc.
Linh laughs, then goes quiet for a moment.
  i18n: story.v2.4.3.15

[n16] Linh: Chú có nhớ hàng mẹ cháu ở gốc cây nào không ạ?
Do you remember which tree Mum's stall was under?
  i18n: story.v2.4.3.16

[n17] Thắng: Gốc phượng thứ hai tính từ Quán Hoa. Bàn kê quay ra Nhà hát, ba
The second flamboyant tree from Quán Hoa. Table faced the Opera House.
  i18n: story.v2.4.3.17

[n17_p1] Thắng: thằng lóa hết cả mắt mà chẳng ai chịu đổi chỗ.
Sun in all three of our eyes and nobody would swap seats.
  i18n: story.v2.4.3.17.p1

[n18] Trực: Đổi chỗ thì quay lưng vào bếp cái Hạnh.
Swap and you'd have your back to Hạnh's stove. Tuấn?
  i18n: story.v2.4.3.18

[n18_p1] Trực: Thằng Tuấn đời nào chịu.
Never.
  i18n: story.v2.4.3.18.p1

[n19] : Điện thoại Linh rung.
Linh's phone buzzes.
  i18n: story.v2.4.3.19

[n20] Mẹ Linh (tin nhắn): Tìm ra chưa con? Hay lại "con biết thừa"?
Found it yet? Or is it "I know exactly where" again?
  i18n: story.v2.4.3.20

[n21] Linh: Mẹ mình đấy. Kể luôn bây giờ hay đợi có ảnh rồi kể?
That's Mum. Tell her now, or wait till we've got the photo?
- Nhắn luôn đi, mẹ đang sốt ruột / Tell her now, she's on tenterhooks → ke_ngay
- Đợi chụp xong, gửi cả ảnh một thể / Wait and send it with the photo → de_anh
  i18n: story.v2.4.3.21

[n23] ({"localFlag": "ke_ngay"}) Linh: "Con gặp chú Thắng với bác Trực rồi. Bố gọi bốn suất cả năm mới dám rủ mẹ đi chơi à?"
"Met chú Thắng and bác Trực. Dad ordered four portions for a year before he asked you out??"
  i18n: story.v2.4.3.23

[n24] ({"localFlag": "ke_ngay"}) Mẹ Linh (tin nhắn): Chú Thắng vẫn nói nhiều thế à.
Thắng still talks too much, then.
  i18n: story.v2.4.3.24

[n25] ({"localFlag": "de_anh"}) Linh: "Sắp rồi mẹ ạ. Mẹ ăn chưa?"
"Nearly there, Mum. Have you eaten?"
  i18n: story.v2.4.3.25

[n26] ({"localFlag": "de_anh"}) Linh: Hỏi mẹ ăn chưa là mẹ quên hết chuyện khác.
Ask Mum if she's eaten and she forgets everything else.
  i18n: story.v2.4.3.26

[n27] Linh: Mà Phúc đâu nhỉ? Đi mua chai nước mà
Where's Phúc, anyway? Went for a bottle of water.
  i18n: story.v2.4.3.27

[n27_p1] Linh: mua tận đâu không biết.
From where?
  i18n: story.v2.4.3.27.p1

[n28] : Linh mở tin nhắn, đọc to.
Linh opens a message and reads it out.
  i18n: story.v2.4.3.28

[n29] Linh: "Ở tượng Lê Chân. Đừng ra."
"At the Lê Chân statue. Don't come."
  i18n: story.v2.4.3.29

[n29_p1] Linh: ...Bảo đừng ra là phải ra.
...Don't come means come.
  i18n: story.v2.4.3.29.p1

[n30] Thắng: Về bảo thằng Tuấn, ăn hai suất cả năm trời mà vẫn gầy nhom, chú chưa hiểu nổi.
Tell Tuấn from me: two portions a day for a year and still skinny. I'll never understand it.
  i18n: story.v2.4.3.30

[n31] Trực: Đứa nào cầm máy thì nhớ ăn.
Whoever holds the camera, remember to eat.
  i18n: story.v2.4.3.31

[n32] : Gợi ý: đến cạnh xe Linh, bấm Lên xe.
Hint: go to Linh's bike and press Get on.
  i18n: story.v2.4.3.32

## story.5.1 — Sau xe Linh
NPC: phuc_anh; target: {"zoneId": "story_v2_5_1", "radiusM": 4}; rewards: {}

[n0] Linh: Bám chắc vào. Mình đi nhanh nhưng mà khéo.
Hold on tight. I ride fast, but I'm good.
  i18n: story.v2.5.1.0

[n1] Linh: Ở nhà, bố mình toàn gắp miếng ngon sang bát mẹ. Bố bảo bố không thích ăn miếng ấy.
At home Dad always moves the best bits into Mum's bowl. Says he doesn't like those bits.
  i18n: story.v2.5.1.1

[n2] Linh: Mình tin suốt hai mươi mấy năm đấy.
I believed that for twenty-odd years.
  i18n: story.v2.5.1.2

[n3] : Một lúc lâu không ai nói gì.
Nobody says anything for a while.
  i18n: story.v2.5.1.3

[n4] Linh: Quen Phúc mười năm, hôm nay mới biết nó giữ nước.
Known Phúc ten years. Only found out today he did the water.
  i18n: story.v2.5.1.4

## story.5.2 — Kỷ lục một quả
NPC: phuc_anh; target: {"zoneId": "story_v2_5_2", "radiusM": 4}; rewards: {}

[n0] : Phúc đứng ở khoảng sân trống, cách xa bệ tượng, tâng cầu một mình. Quả nào cũng rơi.
Phúc stands in an open patch well away from the statue's plinth, kicking the shuttle up alone. It drops every time.
  i18n: story.v2.5.2.0

[n1] Phúc: Đã bảo đừng ra.
I said don't come.
  i18n: story.v2.5.2.1

[n2] Linh: Ông tưởng nhắn "đừng ra" là tôi không ra à?
You thought texting "don't come" would stop me?
  i18n: story.v2.5.2.2

[n3] ({"localFlag": "do_phuc"}) Phúc: Nãy bạn vào thay, mình mới thoát. Nhưng thoát mãi cũng chán.
You stepped in for me back there and I got away with it. But getting away with it gets old.
  i18n: story.v2.5.2.3

[n4] ({"localFlag": "day_phuc"}) Phúc: Nãy bạn đẩy mình vào, mình đỡ cầu bằng trán. Nên giờ mới ra đây tập.
You shoved me in back there and I took one in the face. So now I'm practising.
  i18n: story.v2.5.2.4

[n5] Phúc: Lần đầu gặp Linh, mình bảo mình đá đội trường. Kể mãi rồi mình cũng tin luôn.
First time I met Linh, I told her I played for the school team. Said it so often I started believing it.
- Giữ nước ba năm không nghỉ buổi nào, thế cũng là người trong đội rồi / Three years carrying water without missing one session. That's being on the team → thuong_phuc
- Tâng thử đi, mình đếm cho / Go on, kick it up, I'll count → treu_phuc
  i18n: story.v2.5.2.5

[n7] ({"localFlag": "thuong_phuc"}) Phúc: Câu này mình xin. Lần sau ai hỏi, mình nói đúng thế.
I'm stealing that. Next time someone asks, that's what I'll say.
  i18n: story.v2.5.2.7

[n8] ({"localFlag": "treu_phuc"}) : Phúc tâng. Quả cầu rơi ngay.
Phúc kicks. The shuttle drops straight away.
  i18n: story.v2.5.2.8

[n9] ({"localFlag": "treu_phuc"}) Phúc: Một. Đếm đến một là đủ rồi.
One. One's plenty.
  i18n: story.v2.5.2.9

[n10] ({"localFlag": "treu_phuc"}) Linh: Kỷ lục cá nhân đấy, ghi lại đi.
Personal best. Write it down.
  i18n: story.v2.5.2.10

[n11] : Phúc nhặt cầu, nhìn về phía tượng.
Phúc picks up the shuttle and looks towards the statue.
  i18n: story.v2.5.2.11

[n12] Phúc: Mình hay ra đây chụp ảnh. Mùng 8 tháng 2 âm lịch, quanh bệ kín hoa.
I come here to take pictures a lot. On the 8th of the second lunar month, the base is covered in flowers.
  i18n: story.v2.5.2.12

[n13] Linh: Ngày giỗ Bà à?
Is that the day she died?
  i18n: story.v2.5.2.13

[n14] Phúc: Ngày sinh. Nữ tướng thời Hai Bà Trưng, người ta
Her birthday. A general in the time of the Trưng Sisters.
  i18n: story.v2.5.2.14

[n14_p1] Phúc: bảo Bà lập ra trang An Biên.
They say she founded An Biên, where all this began.
  i18n: story.v2.5.2.14.p1

[n15] Linh: Biết rồi, thử ông thôi.
I knew that. Just testing you.
  i18n: story.v2.5.2.15

[n16] : Phúc nhìn Linh, không nói gì.
Phúc looks at Linh and says nothing.
  i18n: story.v2.5.2.16

## story.5.3 — Ai cầm máy
NPC: phuc_anh; target: {"zoneId": "story_v2_5_3", "radiusM": 4}; rewards: {}

[n0] Linh: Chú Thắng bảo gốc phượng thứ hai tính từ Quán Hoa. Ông ra chụp ảnh trả lời mẹ tôi nhé.
Chú Thắng said the second flamboyant tree from Quán Hoa. You'll take the photo for Mum, yeah?
  i18n: story.v2.5.3.0

[n1] Phúc: Ừ. Góc cũ thì tôi lấy được.
Yeah. I can match the old angle.
  i18n: story.v2.5.3.1

[n2] Linh: Không. Lần này ông đứng vào ảnh.
No. This time you're in it.
  i18n: story.v2.5.3.2

[n2_p1] Linh: Chụp cho người khác mãi rồi.
You've been taking everyone else's pictures for ever.
  i18n: story.v2.5.3.2.p1

[n3] Phúc: Thế ai chụp?
So who's taking it?
  i18n: story.v2.5.3.3

[n4] : Linh và Phúc cùng quay sang nhìn bạn.
Linh and Phúc both turn to look at you.
- Đưa đây mình chụp, Phúc đứng vào đi / Give it here, I'll shoot. Phúc, get in → v2_5_3_0_1
- Mình chụp, nhưng xấu thì đừng ai kêu / I'll shoot, but no complaining if it's rubbish → v2_5_3_0_2
  i18n: story.v2.5.3.4

[n6] ({"localFlag": "v2_5_3_0_1"}) Phúc: ...Ừ. Thế mình chỉ góc, bạn bấm.
...OK. I'll set the angle, you press.
  i18n: story.v2.5.3.6

[n7] ({"localFlag": "v2_5_3_0_2"}) Phúc: Xấu thì mình sửa. Bạn cứ bấm, mình chỉ góc.
If it's rubbish, I'll fix it. You press, I'll set the angle.
  i18n: story.v2.5.3.7

[n8] Linh: Đi bộ ra thôi, chỗ ấy không đỗ xe được. Mình gửi đường cho bạn.
Let's walk, you can't park there. I'll send you the way.
  i18n: story.v2.5.3.8

[n9] : Gợi ý: bấm ghim "Gốc phượng" → Chỉ đường. Đi bộ dọc dải trung tâm.
Hint: tap the "Flamboyant tree" pin → Directions. Walk along the central promenade.
  ACK: map:destination
  i18n: story.v2.5.3.9

## story.6.1 — Gốc thứ hai
NPC: linh_sang; target: {"zoneId": "story_v2_6_1", "radiusM": 4}; rewards: {}

[n0] : Linh đếm cây từ phía Quán Hoa, đếm đi đếm lại.
Linh counts the trees from the Quán Hoa end, over and over.
  i18n: story.v2.6.1.0

[n1] Linh: Một, hai... cây này.
One, two... this one.
  i18n: story.v2.6.1.1

[n1_p1] Linh: Mà đếm từ đầu kia thì cây kia mới là thứ hai.
Unless you count from the other end, then it's that one.
  i18n: story.v2.6.1.1.p1

[n2] Thảo: Đếm từ đầu nào thì cũng đang đứng chắn lối khách nhà chị đấy!
Whichever end you count from, you're still blocking my customers!
  i18n: story.v2.6.1.2

[n3] : Chị Thảo bước ra. Tới gần thì hạ giọng.
Thảo comes over. Up close, her voice drops.
  i18n: story.v2.6.1.3

[n4] Thảo: Cây này. Chỗ rễ trồi lên ấy, ngày xưa
This one. Where the root sticks up.
  i18n: story.v2.6.1.4

[n4_p1] Thảo: cô Hạnh kê bếp than.
That's where cô Hạnh put her charcoal stove.
  i18n: story.v2.6.1.4.p1

[n5] ({"localFlag": "hua_mua_hoa"}) Thảo: Còn em, hứa mua hoa mà chưa thấy mua. Thôi,
And you, you promised to buy flowers and I haven't seen a penny. Here, have this one.
  i18n: story.v2.6.1.5

[n5_p1] ({"localFlag": "hua_mua_hoa"}) Thảo: cành này chị cho, lần sau mua.
Buy next time.
  i18n: story.v2.6.1.5.p1

[n6] ({"localFlag": "chi_hoi"}) Thảo: Còn em, hỏi suốt mà chẳng mua cành nào. Thôi,
And you, all questions and not a single stem bought. Here, have this one.
  i18n: story.v2.6.1.6

[n6_p1] ({"localFlag": "chi_hoi"}) Thảo: cành này chị cho, không lấy tiền.
On the house.
  i18n: story.v2.6.1.6.p1

[n7] : Chị Thảo đặt một cành hoa lên chỗ rễ cây.
Thảo lays a flower on the root.
  i18n: story.v2.6.1.7

## story.6.2 — Ảnh trả lời
NPC: linh_sang; target: {"zoneId": "story_v2_6_2", "radiusM": 4}; rewards: {}

[n0] Linh: Chị đứng vào luôn đi. Ảnh mẹ em có cả mái quán nhà chị cơ mà.
Get in the picture, chị. Mum's photo's got your kiosk roof in it, after all.
  i18n: story.v2.6.2.0

[n1] Thảo: Chị đang bán. ...Thôi được, năm phút.
I'm working. ...Oh fine, five minutes.
  i18n: story.v2.6.2.1

[n2] Thảo: Chị Vân ơi, trông hộ em năm phút!
Chị Vân, mind mine for five minutes!
  i18n: story.v2.6.2.2

[n3] Phúc: Lấy mép mái ngói ở góc trên, gốc cây ở giữa. Bạn lùi thêm hai bước.
Roof edge in the top corner, the tree in the middle. Take two steps back.
  i18n: story.v2.6.2.3

[n4] Linh: Chừa một chỗ cạnh mình. Chỗ của mẹ.
Leave a space next to me. That's Mum's.
  i18n: story.v2.6.2.4

[n5] : Gợi ý: mở Máy ảnh. Lấy khung có gốc phượng và mái Quán Hoa, bấm chụp.
Hint: open Camera. Frame the tree and the Quán Hoa roof, take the photo.
  ACK: photo:saved
  i18n: story.v2.6.2.5

[n6] : Phúc nghiêng sang xem ảnh.
Phúc leans over to look.
  i18n: story.v2.6.2.6

[n7] ({"localFlag": "thuong_phuc"}) Phúc: Được. Đội trường giữ nước có ảnh rồi nhé.
Good. The school team's water carrier finally makes the photo.
  i18n: story.v2.6.2.7

[n8] ({"localFlag": "treu_phuc"}) Phúc: Được. Kỷ lục một quả, giờ thêm một ảnh.
Good. A personal best of one, and now a photo too.
  i18n: story.v2.6.2.8

[n9] Phúc: Lần đầu mình đứng trong ảnh mà không nhắm mắt.
First time I've been in a picture without my eyes shut.
  i18n: story.v2.6.2.9

[n10] Thảo: Xong rồi chứ gì? Chị về bán đây.
Done? Back to work, then.
  i18n: story.v2.6.2.10

[n11] Linh: Gửi mẹ câu gì bây giờ nhỉ?
What do I send Mum with it?
- Chỗ cũ vẫn còn, mẹ ạ / "The old spot's still here, Mum" → v2_6_2_0_1
- Suất của mẹ con giữ rồi, mẹ về mà ăn / "I've saved your portion, come home and eat it" → v2_6_2_0_2
- Con biết thừa / "I know exactly where" → v2_6_2_0_3
  i18n: story.v2.6.2.11

[n13] ({"localFlag": "v2_6_2_0_1"}) Linh: Ngắn gọn thế mẹ mới thích. Gửi.
Short and sweet, that's how she likes it. Sent.
  i18n: story.v2.6.2.13

[n14] ({"localFlag": "v2_6_2_0_2"}) Linh: Câu này mẹ đọc xong là đòi về ngay. Gửi.
She'll read that and want to come home right now. Sent.
  i18n: story.v2.6.2.14

[n15] ({"localFlag": "v2_6_2_0_3"}) Linh: Gửi thật đấy nhé. Mẹ mà biết bạn soạn thì mẹ quý bạn hơn quý mình.
I'm really sending it. If she knew you wrote it, she'd like you more than me.
  i18n: story.v2.6.2.15

[n16] Linh: Về bàn thôi. Mình nhắn cô hàng để phần rồi.
Back to the table. I asked them to keep some for us.
  i18n: story.v2.6.2.16

[n17] : Gợi ý: đi về bàn trà cạnh Nhà hát (≈70 m).
Hint: walk back to the table by the Opera House (≈70 m).
  i18n: story.v2.6.2.17

## story.6.3 — Bốn người, năm suất
NPC: linh_sang; target: {"zoneId": "story_v2_6_3", "radiusM": 4}; rewards: {}

[n0] : Ở bàn có thêm một cái ghế. Có một suất úp đĩa cho khỏi nguội.
There's an extra stool at the table. A plate turned upside down over another to keep it warm.
  i18n: story.v2.6.3.0

[n0_p1] : Bác Trực đã ngồi sẵn, cốc trà cúc trong tay.
Bác Trực is already there with a glass of chrysanthemum tea.
  i18n: story.v2.6.3.0.p1

[n1] Linh: Ngồi đi. Nãy bạn mải chụp, mình bảo cô hàng để phần trước rồi.
Sit down. You were busy taking pictures, so I got them to put some aside for you.
  i18n: story.v2.6.3.1

[n2] : Gợi ý: ngồi xuống ghế còn trống.
Hint: sit on the free stool.
  ACK: seat:sat
  i18n: story.v2.6.3.2

[n3] : Linh nhấc cái đĩa úp ra.
Linh lifts the top plate off.
  i18n: story.v2.6.3.3

[n4] ({"all": [{"localFlag": "food_banhmi"}, {"localFlag": "an_cay"}]}) Linh: Bánh mì que, chí chương rưới sẵn. Cay đúng ý bạn.
Bread sticks, chilli sauce already on. Hot, the way you like it.
  i18n: story.v2.6.3.4

[n5] ({"all": [{"localFlag": "food_banhmi"}, {"localFlag": "it_cay"}]}) Linh: Bánh mì que, chí chương để riêng. Mình nhớ đấy.
Bread sticks, chilli sauce on the side. See, I remembered.
  i18n: story.v2.6.3.5

[n6] ({"all": [{"localFlag": "food_banhda"}, {"localFlag": "an_cay"}]}) Linh: Bánh đa cua, thêm ớt. Cay đúng ý bạn.
Crab noodle soup, extra chilli. Hot, the way you like it.
  i18n: story.v2.6.3.6

[n7] ({"all": [{"localFlag": "food_banhda"}, {"localFlag": "it_cay"}]}) Linh: Bánh đa cua, ớt để riêng. Mình nhớ đấy.
Crab noodle soup, chilli on the side. See, I remembered.
  i18n: story.v2.6.3.7

[n8] Trực: Ăn đi. Để nguội là dai.
Eat. It goes chewy when it's cold.
- Ăn luôn cho nóng / Eat it while it's hot → v2_6_3_0_1
- Đợi mọi người ngồi đủ đã / Wait till everyone's sitting down → v2_6_3_0_2
  i18n: story.v2.6.3.8

[n10] ({"localFlag": "v2_6_3_0_1"}) Linh: Thế chứ. Người cầm máy cũng phải ăn.
That's it. Whoever holds the camera has to eat too.
  i18n: story.v2.6.3.10

[n11] ({"localFlag": "v2_6_3_0_2"}) Linh: Đợi gì mà đợi. Bạn mà đợi là thành mẹ mình đấy.
Wait for what? You wait, you turn into my mum.
  i18n: story.v2.6.3.11

[n12] : Gợi ý: bấm Ăn.
Hint: press Eat.
  ACK: food:eaten
  i18n: story.v2.6.3.12

[n13] : Điện thoại Linh rung liền mấy cái. Linh đọc to.
Linh's phone buzzes again and again. She reads them out.
  i18n: story.v2.6.3.13

[n14] ({"localFlag": "ke_ngay"}) Mẹ Linh (tin nhắn): Thấy chưa, mẹ đã bảo chú Thắng nói nhiều mà. Ảnh đẹp đấy.
See, I always said Thắng talks too much. Lovely photo.
  i18n: story.v2.6.3.14

[n15] ({"localFlag": "de_anh"}) Mẹ Linh (tin nhắn): Ai kể chuyện bốn suất cho con thế? Chú Thắng chứ gì.
Who told you about the four portions? Thắng, I bet.
  i18n: story.v2.6.3.15

[n16] Mẹ Linh (tin nhắn): Ai đứng chụp đấy con?
Who's taking the picture?
  i18n: story.v2.6.3.16

[n17] Linh: "Hàng xóm mới của con."
"My new neighbour."
  i18n: story.v2.6.3.17

[n18] Mẹ Linh (tin nhắn): Bảo nó ăn đi, kẻo nguội.
Tell them to eat before it goes cold.
  i18n: story.v2.6.3.18

[n19] Mẹ Linh (tin nhắn): Bố bảo: suất thứ tư bố trả tiền rồi đấy nhé.
Your dad says: that fourth portion was his treat, just so you know.
  i18n: story.v2.6.3.19

[n20] : Thêm một tin nữa, từ số lạ.
One more message, from a number Linh hasn't saved.
  i18n: story.v2.6.3.20

[n21] Chú Thắng (tin nhắn): Chú vào ca rồi. Giữ cho chú một suất.
Back on shift. Save me one.
  i18n: story.v2.6.3.21

[n22] Phúc: Thế giờ bàn này mấy người, mấy suất?
So how many people at this table now, and how many portions?
  i18n: story.v2.6.3.22

[n23] : Linh đếm. Lần này chỉ cả vào bạn.
Linh counts. This time she points at you too.
  i18n: story.v2.6.3.23

[n24] Linh: Bốn người, năm suất. Thừa một suất, phần chú Thắng.
Four people, five portions. The spare's for chú Thắng.
  i18n: story.v2.6.3.24

[n25] Trực: Mai ra sân. Bên bác vẫn thiếu một chân.
Court tomorrow. My side's still one short.
  i18n: story.v2.6.3.25

[n26] Phúc: Cháu ra ạ.
I'll come, bác.
  i18n: story.v2.6.3.26

[n27] Trực: Giữ nước à?
To do the water?
  i18n: story.v2.6.3.27

[n28] Phúc: Đá ạ.
To play.
  i18n: story.v2.6.3.28

[n29] ({"localFlag": "tin_linh"}) Linh: Đã bảo chuyện nhỏ mà. ...Ừ thì,
Told you it was an easy job. ...Well.
  i18n: story.v2.6.3.29

[n29_p1] ({"localFlag": "tin_linh"}) Linh: cũng không nhỏ lắm.
Not that easy.
  i18n: story.v2.6.3.29.p1

[n30] ({"localFlag": "nghi_linh"}) Linh: Bạn nghi mình từ đầu cũng chẳng oan. Nhưng tìm ra rồi nhé.
You doubted me from the start, and fair enough. But we found it.
  i18n: story.v2.6.3.30

[n31] Linh: Mai bàn này nhé. Ai đến trước thì giữ suất cho người đến sau.
Same table tomorrow. Whoever gets here first saves a portion for whoever comes later.
  i18n: story.v2.6.3.31
