"""Assemble actual browser evidence. Full: 8 rows x 2 sexes x 5 views."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import sys,shutil
ROOT=Path('C:/Users/Admin/hp-world-work/char/n2_b2')
assert shutil.disk_usage('C:/').free>45*1024**3
quality=sys.argv[1] if len(sys.argv)>1 else 'full'
ids=['phuong_do','hai_dang','long_van','anh_trang_bien','pho_cang','cong_so','tet','trung_thu']
names=['Phượng Đỏ','Hải Đăng','Long Vân','Ánh Trăng Biển','Phố Cảng','Công Sở','Tết','Trung Thu']
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',25)
small=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',18)
cw,ch=300,490
sheet=Image.new('RGB',(10*cw,8*ch+90),(24,27,32));draw=ImageDraw.Draw(sheet)
draw.text((16,12),f'N2 B — 8 bộ / nam + nữ / {quality} — Lưới, đầu/tay, rig và 10 clip N1',font=font,fill='white')
draw.text((16,50),'Mỗi giới: chính diện | 3/4 | bên | sau | cận mặt. Khác biệt bằng PBR; giữ dáng N1.',font=small,fill='#ddd8bb')
for row,(id,name) in enumerate(zip(ids,names)):
    for gender,sex in enumerate(['male','female']):
        for column,view in enumerate(['front','q34','side','back','face']):
            pic=Image.open(ROOT/'review'/quality/id/f'{sex}_{view}.png').convert('RGB');pic.thumbnail((cw-4,ch-42))
            x=(gender*5+column)*cw;y=90+row*ch
            sheet.paste(pic,(x+(cw-pic.width)//2,y+40));draw.text((x+5,y+5),f'{name} / {"Nam" if sex=="male" else "Nữ"}',font=small,fill='white')
target=ROOT.parent/('n2_all_contact.jpg' if quality=='full' else 'n2_all_contact_lite.jpg')
sheet.save(target,quality=94)
print(target)
