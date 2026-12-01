// Real Chromium DOM/font measurements. Does not render the city or measure FPS.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
const root=path.resolve('.'),out=arg('out','/work/evidence/j13c'),base=arg('base',''),prefix=base?'base-dom':'final-dom';
fs.mkdirSync(path.join(out,'shots'),{recursive:true});
const summary={base:base||null,cases:[],labels:[],failures:[],pageerrors:[],requests:[],pass:false},old=new Map();
const save=()=>fs.writeFileSync(path.join(out,prefix+'.json'),JSON.stringify(summary,null,2)+'\n');
const html='<!doctype html><html lang="vi" data-theme="day"><head><meta name="viewport" content="width=device-width,initial-scale=1"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><link rel="stylesheet" href="/css/ui3/fonts.css"><link rel="stylesheet" href="/css/ui3/tokens.css"><link rel="stylesheet" href="/css/ui3/board3d.css"></head><body></body></html>';
const mime={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1);if(rel==='probe.html'){res.writeHead(200,{'Content-Type':'text/html'}).end(html);return;}if(rel==='favicon.ico'){res.writeHead(204).end();return;}
  const file=path.resolve(root,rel);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(base&&/^(js\/act3d\/|css\/ui3\/board3d.css$)/.test(rel)){try{if(!old.has(rel))old.set(rel,execFileSync('git',['show',base+':'+rel],{maxBuffer:2e6}));res.writeHead(200,{'Content-Type':mime[path.extname(file)]});res.end(old.get(rel));}catch{res.writeHead(404).end();}return;}
  fs.stat(file,(e,s)=>{if(e||!s.isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);});
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage'],timeout:180000});
try{
  const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();
  page.on('pageerror',e=>summary.pageerrors.push(e.message));page.on('response',r=>{if(r.status()>=400)summary.requests.push({url:r.url(),status:r.status()});});
  await page.goto('http://127.0.0.1:'+server.address().port+'/probe.html');
  await page.evaluate(async()=>{await document.fonts.load('600 13px "Be Vietnam Pro"');await document.fonts.load('800 99px "Be Vietnam Pro"');});
  for(const [width,height]of [[390,844],[844,390],[1280,720]]){
    await page.setViewportSize({width,height});
    for(const lang of ['vi','en'])for(const side of ['light','dark'])for(const timed of [false,true])for(const turn of ['near','far']){
      const entry=await page.evaluate(async({width,height,lang,side,timed,turn})=>{
        window.probeGame?.dispose();window.probeHUD?.dispose();
        document.documentElement.lang=lang;
        const {createBoardHUD}=await import('/js/act3d/board-hud.js'),{createGame}=await import('/js/act3d/chess-game.js'),{fakeHost}=await import('/tests/fixtures/j13b_host.mjs');
        const hud=createBoardHUD({lang,isTouch:()=>height<500||width<500,onOption(){},onResign(){}}),fake=fakeHost({lang,manual:true});fake.host.status=text=>hud.status(text);fake.host.thinking=on=>hud.thinking(on);
        const game=await createGame(fake.host,{});window.probeGame=game;window.probeHUD=hud;
        game.setOption('side',side);if(timed)game.setOption('clock',300000);
        await game.qaLoad({fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR '+(side==='light'?'w':'b')+' KQkq - 0 1'});
        hud.update(game,{...game.snapshot(),turn},'playing');
        const turnText=lang==='vi'?(turn==='near'?'Lượt bạn':'Chờ bạn cờ'):(turn==='near'?'Your turn':'Opponent’s turn'),wood=lang==='vi'?(side==='light'?'Gỗ sáng':'Gỗ tối'):(side==='light'?'Light wood':'Dark wood');
        const expected=turnText+' · '+wood;hud.status(expected);
        const own=document.querySelector('.b3-own'),label=own.querySelector('.b3-player'),status=document.querySelector('.b3-status'),r=own.getBoundingClientRect(),l=label.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(label);const text=range.getBoundingClientRect();
        const statusVisible=!status.hidden&&getComputedStyle(status).display!=='none';
        return {width,height,lang,side,timed,turn,expected,text:label.textContent,status:status.textContent,statusVisible,pill:{width:r.width,height:r.height,top:r.top,bottom:r.bottom},label:{width:l.width,height:l.height,font:getComputedStyle(label).fontSize,scrollWidth:label.scrollWidth,clientWidth:label.clientWidth},clipped:label.scrollWidth>label.clientWidth+1||text.left<r.left||text.right>r.right||text.bottom>r.bottom||r.bottom>innerHeight,duplicate:statusVisible&&status.textContent===expected};
      },{width,height,lang,side,timed,turn});
      summary.cases.push(entry);if(entry.clipped||entry.duplicate||entry.text!==entry.expected)summary.failures.push(entry);
      if(lang==='vi'&&side==='light'&&turn==='near'&&(height===390||width===1280)){const file=`shots/${prefix}-${width}x${height}-${timed?'clock':'untimed'}.png`;await page.screenshot({path:path.join(out,file)});entry.shot=file;}save();
    }
  }
  const labels=await page.evaluate(async()=>{
    const {drawXiangqiFace,loadBoardFonts}=await import('/js/act3d/textures.js');await loadBoardFonts();
    const words=['Tướng','Sĩ','Tượng','Xe','Pháo','Mã','Tốt'],glyphs=['帥','仕','相','俥','炮','傌','兵'],cv=document.createElement('canvas');cv.width=7*128;cv.height=256;const ctx=cv.getContext('2d'),measures=[];
    for(const [row,side]of ['red','black'].entries())for(let i=0;i<words.length;i++){
      const calls=[],tile=document.createElement('canvas');tile.width=tile.height=128;const actual=tile.getContext('2d'),proxy=new Proxy(actual,{get(t,k){if(k==='fillText'||k==='strokeText')return(...args)=>{const metrics=t.measureText(args[0]);calls.push({method:k,text:args[0],font:t.font,fontPx:parseFloat(t.font.split(' ')[1]),stroke:t.lineWidth,maxWidth:args[3]??null,naturalWidth:metrics.width,ascent:metrics.actualBoundingBoxAscent,descent:metrics.actualBoundingBoxDescent});t[k](...args);};const v=t[k];return typeof v==='function'?v.bind(t):v;},set(t,k,v){t[k]=v;return true;}});
      drawXiangqiFace(proxy,128,{piece:['K','A','E','R','C','H','P'][i],side,label:'viet',general:i===0});ctx.drawImage(tile,i*128,row*128);measures.push({side,word:words[i],calls});
    }return {measures,png:cv.toDataURL('image/png').split(',')[1],fontLoaded:document.fonts.check('800 49.6px "Be Vietnam Pro"')};
  });
  summary.labels=labels.measures;summary.fontLoaded=labels.fontLoaded;fs.writeFileSync(path.join(out,'shots',prefix+'-viet.png'),Buffer.from(labels.png,'base64'));
  for(const label of labels.measures){const fill=label.calls.find(c=>c.method==='fillText');if(fill.fontPx<64*.775-.001)summary.failures.push({word:label.word,side:label.side,fontPx:fill.fontPx});}
  assert.deepEqual(summary.pageerrors,[]);assert.deepEqual(summary.requests,[]);assert.equal(summary.fontLoaded,true);if(!base)assert.deepEqual(summary.failures,[]);summary.pass=true;
}catch(error){summary.error=error.stack;process.exitCode=1;}finally{save();await browser.close();await new Promise(r=>server.close(r));}
console.log(JSON.stringify({base,cases:summary.cases.length,failures:summary.failures.length,pass:summary.pass,error:summary.error}));
