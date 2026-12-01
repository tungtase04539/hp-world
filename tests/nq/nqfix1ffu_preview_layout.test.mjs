await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const path=await import('node:path');
const os=await import('node:os');
const {fileURLToPath}=await import('node:url');
const {execFileSync}=await import('node:child_process');
const {photoHost,flush}=await import('./nqfix1f_host.mjs');
const {PW_URL}=await import('../../tools/qa/pw.mjs');

const root=fileURLToPath(new URL('../../',import.meta.url));
const uiUrl=new URL('../../js/nq/classphoto/ui.js',import.meta.url);
// Replay the pinned base UI with the same host, fonts, DOM and layout assertions.
const ref=process.env.NQFIX1FFU_SOURCE_REF;
const uiSource=ref&&execFileSync('git',['show',ref+':js/nq/classphoto/ui.js'],{cwd:root,encoding:'utf8',timeout:30000});
const {createClassPhoto}=await import(ref?'data:text/javascript,'+encodeURIComponent(uiSource.replace(/from '([^']+)'/g,(_,name)=>"from '"+new URL(name,uiUrl).href+"'")):uiUrl.href);
const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const html=node=>`<${node.tagName} class="${escape(node.className)}">${escape(node.textContent)}${node.children.map(html).join('')}</${node.tagName}>`;
const fonts=fs.readFileSync(new URL('../../css/ui3/fonts.css',import.meta.url),'utf8').match(/@font-face\s*\{[^}]+\}/g)
  .filter(face=>face.includes("'Be Vietnam Pro'")&&face.includes('font-weight: 400;')).join('\n')
  .replace(/url\("([^"?]+)[^"]*"\)/g,(_,name)=>'url("data:font/woff2;base64,'+fs.readFileSync(new URL(name,new URL('../../css/ui3/fonts.css',import.meta.url))).toString('base64')+'")');

test('NQFIX1FFU actual preview controls fit short screens and share a row on a 390px phone', {timeout:120000}, async t=>{
  // CPU-only DOM layout check. Owner captures separately certify the real Metal game.
  const tempRoot=process.env.HPW_TEST_TMP_ROOT||(process.platform==='darwin'?path.join(os.homedir(),'hp-world-work/tmp'):os.tmpdir());
  fs.mkdirSync(tempRoot,{recursive:true});
  const temp=fs.mkdtempSync(path.join(tempRoot,'nqfix1ffu-layout-'));
  const oldTmp=process.env.TMPDIR;process.env.TMPDIR=temp;
  let browser;
  t.after(async()=>{await browser?.close();if(oldTmp===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=oldTmp;fs.rmSync(temp,{recursive:true,force:true});});
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--disable-gpu'],timeout:30000});
  for(const lang of ['vi','en']){
    const h=photoHost({online:false}),ui=createClassPhoto({...h.options,lang:()=>lang});
    try{
      ui.show();assert.equal(await ui.action('start'),true);h.advance(5000);
      for(let i=0;i<30;i++){h.frame();await flush();}
      const preview=h.all(h.doc.body).find(node=>node.className==='nq-classphoto-preview');assert.ok(preview);
      const css=h.doc.head.children.map(node=>node.textContent).join('\n');
      for(const viewport of [{width:844,height:390},{width:667,height:375},{width:390,height:844}])await t.test(`${lang} ${viewport.width}x${viewport.height}`,async()=>{
        const context=await browser.newContext({viewport,deviceScaleFactor:3,isMobile:true,hasTouch:true});
        try{
          const page=await context.newPage();await page.route('**/*',route=>route.abort());
          await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1"><style>${fonts}\n${css}</style>${html(preview)}`);
          await page.evaluate(async()=>{
            const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=900;
            const img=document.querySelector('img');img.src=canvas.toDataURL('image/png');await img.decode();await document.fonts.ready;
          });
          const layout=await page.evaluate(()=>{
            const card=document.querySelector('.nq-classphoto-preview'),rect=node=>{const r=node.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,height:r.height};};
            const link=card.querySelector('a'),close=card.querySelector('button');
            return {card:rect(card),link:rect(link),close:rect(close),scrollHeight:card.scrollHeight,clientHeight:card.clientHeight,scrollWidth:card.scrollWidth,clientWidth:card.clientWidth};
          });
          t.diagnostic(JSON.stringify({lang,viewport,...layout}));
          assert.ok(layout.scrollHeight<=layout.clientHeight+1,'no scrolling to reach Download or Close');
          assert.ok(layout.scrollWidth<=layout.clientWidth+1,'no horizontal clipping');
          for(const control of [layout.link,layout.close]){
            assert.ok(control.height>=48,'touch target stays at least 48px');
            assert.ok(control.top>=layout.card.top&&control.bottom<=layout.card.bottom-1,'whole control inside card');
            assert.ok(control.bottom<=viewport.height-24,'control clear of viewport bottom');
            assert.ok(control.left>=layout.card.left&&control.right<=layout.card.right,'control inside card width');
          }
          assert.ok(Math.abs(layout.link.top-layout.close.top)<=1,'Download and Close share one row');
          assert.ok(layout.close.left>=layout.link.right,'controls do not overlap');
        }finally{await context.close();}
      });
    }finally{ui.dispose();h.cleanup();}
  }
});
