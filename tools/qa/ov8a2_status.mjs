import fs from 'node:fs';
const root='C:/Users/Admin/hp-world-work/phaseD/qa/ov8a2/';
const read=f=>{try{return JSON.parse(fs.readFileSync(root+f,'utf8'));}catch{return null;}};
let server='';try{server=fs.readFileSync(root+'gates/server.log','utf8');}catch{}
const tour=read('phone/real-online-phone.json'),content=read('content/optional-ui.json');
console.log(JSON.stringify({at:new Date().toISOString(),server:{passed:(server.match(/✔/g)||[]).length,failed:(server.match(/✖/g)||[]).length},gates:read('gates/results.json')?.map(r=>[r.name,r.exit]),phone:tour?{scenes:tour.chapters.length,scene:tour.chapters.at(-1)?.id,complete:tour.complete,failure:tour.failure}:null,content:content?{status:content.status,quests:content.clients.map(c=>[c.family,c.quests.length]),failure:content.failure}:null,places:read('places/browser.json')?.status,wallet:read('places/world-wallet.json')?.status,apps:read('places/phone-apps.json')?.status}));
