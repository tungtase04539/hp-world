"""Review sheet from actual generated exports and captured browser/game views."""
from PIL import Image, ImageDraw, ImageFont, ImageOps
from pathlib import Path
root=Path('C:/Users/Admin/hp-world-work/phaseD/art-source')
assets=Path('assets/brand');qa=root/'qa'
fontpath=str(root/'BeVietnamPro-Bold.ttf')
font=ImageFont.truetype(fontpath,24);small=ImageFont.truetype(fontpath,17)
sheet=Image.new('RGB',(1800,1770),'#092e34');d=ImageDraw.Draw(sheet)
d.text((35,22),'PHỐ CẢNG / NHẬN DIỆN & ẤN TƯỢNG ĐẦU TIÊN',font=font,fill='#fff4da')
d.text((35,62),'D7 · 24/10/2026 · phocang.app · Mặc định: Dấu cảng × Hoàng hôn sông Cấm',font=small,fill='#f9cf86')
names=['01  Dấu cảng / chọn','02  Nét cọ sóng','03  Mái phố']
arts=['Hoàng hôn sông Cấm / chọn','Đêm Tam Bạc','Quảng trường Nhà hát lớn']
def tile(file,box,fit='cover'):
 im=Image.open(file).convert('RGBA');w,h=box[2]-box[0],box[3]-box[1]
 if fit=='contain':
  im.thumbnail((w,h),Image.Resampling.LANCZOS);sheet.paste(im,(box[0]+(w-im.width)//2,box[1]+(h-im.height)//2),im)
 else:
  im=ImageOps.fit(im,(w,h),method=Image.Resampling.LANCZOS);sheet.paste(im,box[:2],im)
for col in range(3):
 x=35+col*585
 d.text((x,110),names[col],font=small,fill='#f9cf86');tile(assets/f'logo-{col+1}-light-760.png',(x,140,x+550,290),'contain')
 for row in range(3):
  y=310+row*220;tile(assets/f'art-{row+1}-wide.webp',(x,y,x+550,y+200))
  # 3 × 3 combinations, typography always from the outlined font export.
  logo=Image.open(assets/f'logo-{col+1}-light-760.png').convert('RGBA');logo.thumbnail((285,80));sheet.paste(logo,(x+12,y+15),logo)
  d.text((x,y+175),arts[row],font=small,fill='#fff4da',stroke_width=2,stroke_fill='#092e34')
d.text((35,990),'TRANG ĐẦU MÁY TÍNH · ĐIỆN THOẠI · MÀN TẢI THẬT · OG 1200×630',font=font,fill='#fff4da')
tile(qa/'landing-desktop.png',(35,1040,1050,1635))
tile(qa/'landing-mobile.png',(1080,1040,1355,1635),'contain')
tile(qa/'loading.png',(1380,1040,1765,1310))
tile(assets/'og.jpg',(1380,1340,1765,1542))
d.text((1380,1570),'SVG chữ vector · AVIF/WebP',font=small,fill='#f9cf86')
d.text((35,1675),'Ảnh mỹ thuật tự tạo, tham chiếu nhân vật N1 của dự án. Ảnh trong trang đầu chụp trực tiếp từ game qua GPU lock.',font=small,fill='#fff4da')
d.text((35,1710),'Bản xem nội bộ, không phát hành. Sổ nguồn gốc và token: docs/brand/provenance.json',font=small,fill='#f9cf86')
sheet.save('C:/Users/Admin/hp-world-work/phaseD/brand_contact.jpg',quality=92)
