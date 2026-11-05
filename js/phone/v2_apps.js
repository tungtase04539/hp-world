// Declarations only. G0b resolves missing feature modules to its pending screen.
export const V2_APPS=Object.freeze([
  ['jobs4','Việc làm','Jobs','flag','accent','js/phone/jobs4.js','G2',true],
  ['shop4','Cửa hàng','Shop','quan','sun','js/phone/shop4.js','G8',true],
  ['fleet','Đội xe','Fleet','map','teal','js/phone/fleet.js','G9',true],
  ['house','Nhà','House','home','accent','js/phone/house.js','G7',true],
  ['so','Sổ Hải Phòng','Hải Phòng journal','stamp','accent','js/phone/so.js','G16',true],
  ['album','Album ảnh','Photo album','camera','teal','js/phone/album.js','G16',true],
  ['rep','Danh tiếng','Reputation','club','green','js/phone/rep.js','G17',false],
  ['origin','Xuất thân','Origin','guide','accent','js/phone/origin.js','G18',true],
  ['npc-contacts','Người quen','NPC contacts','friends','sun','js/phone/npc_contacts.js','G12',true],
].map(([id,vi,en,icon,accent,module,owner,soloOk])=>Object.freeze({id,title:Object.freeze({vi,en}),icon,accent,module,owner,soloOk})));
