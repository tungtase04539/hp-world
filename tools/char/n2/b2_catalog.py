"""Generate the B1/N3 handoff contract; no assumed N3 economy."""
import json
from pathlib import Path
NAMES=[
('phuong_do','Phượng Đỏ','Flamboyant Bloom','Hoa phượng đỏ, lá xanh, nền lụa đỏ'),
('hai_dang','Hải Đăng','Lighthouse','Ngà và xanh hải quân, viền sóng, họa tiết hải đăng'),
('long_van','Long Vân','Dragon Clouds','Ngọc nhạt, mây và đường thêu vàng'),
('anh_trang_bien','Ánh Trăng Biển','Sea Moonlight','Xanh bạc, ánh trăng và sóng biển'),
('pho_cang','Phố Cảng','Port Streets','Đỏ gạch và than, vải kỹ thuật phố cảng'),
('cong_so','Công Sở','Office','Be và xanh ghi, vải dệt công sở'),
('tet','Tết','New Year','Đỏ và vàng, hoa văn lễ tết'),
('trung_thu','Trung Thu','Mid Autumn','Vàng và xanh đêm, sao và trăng')]
def main():
    target=Path(__file__).with_name('wardrobe.json')
    previous=json.loads(target.read_text(encoding='utf-8')) if target.exists() else {}
    catalog=dict(schema_version=1,method='B',production_enabled=False,cosmetic_only=True,gameplay_modifiers={},purchase_currency='in_game_only',real_money_purchase=False,rarity_source=None,rarity_status='awaiting_N3_spec',asset_commit=previous.get('asset_commit'),source_snapshot='A3 n2/source/manifest.json',rig=dict(joints=24,clips_per_sex=10),outfits=[])
    for key,vi,en,theme in NAMES:
        catalog['outfits'].append(dict(id='n2_'+key,key=key,name=dict(vi=vi,en=en),theme=theme,rarity=None,price=None,wheel_weight=None,variants={sex:{'full':f'assets/n2/{key}_{sex}.glb','lite':f'assets_lite/n2/{key}_{sex}.glb'} for sex in ['male','female']}))
    target.write_text(json.dumps(catalog,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
if __name__=='__main__': main()
