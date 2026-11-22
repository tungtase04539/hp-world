// Time rendered game frames while riding past the Chợ Sắt stalls.
import {args, openGame} from './launch.mjs';

const options = args();
const port = Number(options.get('port'));
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Supply --port <local port>');
for (const tier of [1, 3]) {
  const mobile = tier === 1;
  const game = await openGame({
    port, mobile, seed:22011, quality:mobile ? 'lite' : 'full', blockServiceWorkers:true,
    viewport:mobile ? {width:740,height:430} : {width:1280,height:720}, deviceScaleFactor:mobile ? 2 : 1,
    extra:'&aq=0&drive2=' + (options.has('legacy') ? 0 : 1),
    initialStorage:mobile && !options.has('auto') ? {'hp3d.graphics.v1':JSON.stringify({fps:'60'})} : null,
    async beforeNavigate(page) {
      if (mobile) await page.context().addInitScript(() => Object.defineProperty(navigator, 'userAgent', {
        get:() => 'Mozilla/5.0 (Linux; Android 14; Pixel) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0 Mobile Safari/537.36'
      }));
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.protocol === 'https:' || url.protocol === 'http:' && url.hostname !== '127.0.0.1') return route.abort();
        return route.continue();
      });
    }
  });
  try {
    if (!game.hpReadyMs) throw Error('The game did not finish loading');
    await game.pg.evaluate(() => {
      const h = window.__hp;
      h.teleport(-1140,281,Math.PI*1.5,.30,12);
      h.weather.force('clear',true);
      h.setTime(.4);
      const bike = h.vehicles.find(v => v.type === 'motorbike');
      bike.pos.set(-1140,h.gh(-1140,281),281);
      bike.heading = Math.PI/2;
      bike.vel = 8;
      h.mount(bike);
      h.input.forward = 1;
    });
    await game.pg.waitForTimeout(3500);
    await game.pg.locator('[aria-labelledby="nq-role-title"] [data-action="close"]').evaluateAll(
      buttons => buttons.forEach(button => button.click())
    );
    const result = await game.pg.evaluate(() => new Promise((resolve, reject) => {
      const h = window.__hp, bike = h.vehicle();
      const x = bike.pos.x, z = bike.pos.z, start = performance.now(), intervals = [];
      let last = start;
      const timeout = setTimeout(() => { off(); reject(Error('Mounted camera updates timed out')); }, 30000);
      const off = h.hooks.on('camera', () => {
        const now = performance.now();
        intervals.push(now - last);
        last = now;
        const elapsed = now - start;
        if (elapsed < 12000) return;
        clearTimeout(timeout);
        off();
        intervals.sort((a,b) => a-b);
        const frames = intervals.length;
        resolve({
          tier:h.tier, gpu:h.gpu, frames, fps:1000*frames/elapsed,
          medianMs:intervals[Math.floor(frames*.5)], p95Ms:intervals[Math.floor(frames*.95)],
          meters:Math.hypot(bike.pos.x-x,bike.pos.z-z), traffic:h.traffic.stats()
        });
      });
    }));
    if (result.tier !== tier) throw Error('Unexpected renderer tier ' + result.tier);
    const settings = await game.pg.evaluate(async () => {
      const { GRAPHICS, IS_MOBILE } = await import('/js/device.js');
      return { fpsSetting: GRAPHICS.fps, batterySaver: GRAPHICS.battery, mobile: IS_MOBILE };
    });
    console.log(JSON.stringify({ ...result, ...settings }));
  } finally {
    await game.close();
  }
}
