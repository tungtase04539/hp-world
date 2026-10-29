import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PW_URL} from '../tools/qa/pw.mjs';

const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
// CSS cascade is a browser contract; a selector-string assertion cannot prove
// that shell defaults preserve foregrounds/typography on embedded app buttons.
test('phone shell preserves UI3 button variants in both themes', {skip:!fs.existsSync(chrome)}, async()=>{
  const {chromium}=await import(PW_URL);
  const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--disable-gpu','--disable-webgl']});
  try{
    const page=await browser.newPage({reducedMotion:'reduce'});
    const css=['tokens','components'].map(name=>fs.readFileSync(new URL(`../css/ui3/${name}.css`,import.meta.url),'utf8')).join('\n')+
      fs.readFileSync(new URL('../css/uikit.css',import.meta.url),'utf8').replace(/@import[^;]+;/g,'')+
      fs.readFileSync(new URL('../css/phone.css',import.meta.url),'utf8')+
      fs.readFileSync(new URL('../css/ui3/apps4.css',import.meta.url),'utf8');
    await page.setContent(`<!doctype html><style>${css}</style><section id="phone"><div class="phoneShell"><div class="u3-apps4"><button class="u3-button u3-button-primary">Mở máy ảnh</button><button class="u3-button u3-button-secondary">Lùi</button><button class="u3-button u3-button-danger">Xoá</button><button class="u3-button u3-button-primary" disabled>Đang lưu</button></div><div class="pc-glass">Nhiệm vụ cũ</div></div></section>`);
    for(const theme of ['day','night']){
      const rows=await page.evaluate(theme=>{
        document.documentElement.dataset.theme=theme;
        document.documentElement.dataset.glass='solid';
        const token=name=>{const probe=document.createElement('span');probe.style.color=`var(--${name})`;document.body.append(probe);const color=getComputedStyle(probe).color;probe.remove();return color;};
        return [...document.querySelectorAll('button')].map(button=>{
          const s=getComputedStyle(button),disabled=button.disabled;
          const foreground=disabled?'ink-2':button.classList.contains('u3-button-primary')?'on-accent':button.classList.contains('u3-button-danger')?'on-alert':'ink';
          return {disabled,foreground:s.color,expected:token(foreground),fontWeight:s.fontWeight,height:button.getBoundingClientRect().height,background:s.backgroundColor};
        });
      },theme);
      for(const row of rows){
        assert.equal(row.foreground,row.expected,`${theme}: embedded button foreground`);
        assert.equal(row.fontWeight,'700',`${theme}: component typography survives shell defaults`);
        assert.ok(row.height>=44,`${theme}: touch target`);
        if(!row.disabled){
          const lum=value=>(value.match(/[\d.]+/g)||[]).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
          const a=lum(row.foreground),b=lum(row.background);
          assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,`${theme}: button contrast >=4.5:1`);
        }
      }
      assert.equal(await page.locator('.pc-glass').evaluate(el=>getComputedStyle(el).backdropFilter),'none',`${theme}: embedded legacy panel obeys solid fallback`);
    }
  }finally{await browser.close();}
});

test('touch coach buttons preserve contrast after the HUD card changes theme', {skip:!fs.existsSync(chrome)}, async()=>{
  const {chromium}=await import(PW_URL);
  const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--disable-gpu','--disable-webgl']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const css=['ui3/tokens','game-ui','touch','coach'].map(name=>fs.readFileSync(new URL(`../css/${name}.css`,import.meta.url),'utf8')).join('\n');
    await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><body class="touch"><section id="resident-coach"><button>Later</button><button>Guide</button></section></body>`);
    for(const theme of ['day','night']){
      const ratios=await page.evaluate(theme=>{
        document.documentElement.dataset.theme=theme;
        const lum=value=>(value.match(/[\d.]+/g)||[]).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
        return [...document.querySelectorAll('#resident-coach button')].map(button=>{
          const s=getComputedStyle(button),a=lum(s.color),b=lum(s.backgroundColor);
          return {text:button.textContent,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
        });
      },theme);
      for(const row of ratios)assert.ok(row.ratio>=4.5,`${theme}: ${row.text} contrast ${row.ratio}`);
    }
  }finally{await browser.close();}
});

test('wardrobe text stays readable after the live panel is embedded in the phone', {skip:!fs.existsSync(chrome)}, async()=>{
  const {chromium}=await import(PW_URL);
  const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--disable-gpu','--disable-webgl']});
  try{
    const page=await browser.newPage();
    const css=['ui3/tokens','phone','wardrobe'].map(name=>fs.readFileSync(new URL(`../css/${name}.css`,import.meta.url),'utf8')).join('\n');
    await page.setContent(`<!doctype html><style>${css}</style><section id="phone"><div id="rpPanel"><p class="rpNote">Trang phục chỉ để vui</p><p class="rpRole">Vai nhập</p><h2 class="rpSecTitle">Trang phục</h2></div></section>`);
    for(const theme of ['day','night']){
      const ratios=await page.evaluate(theme=>{
        document.documentElement.dataset.theme=theme;
        const panel=document.getElementById('rpPanel');panel.style.background='var(--glass-solid)';
        const lum=value=>(value.match(/[\d.]+/g)||[]).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
        const b=lum(getComputedStyle(panel).backgroundColor);
        return [...panel.children].map(n=>{const a=lum(getComputedStyle(n).color);return {text:n.textContent,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};});
      },theme);
      for(const row of ratios)assert.ok(row.ratio>=4.5,`${theme}: ${row.text} contrast ${row.ratio}`);
    }
  }finally{await browser.close();}
});
