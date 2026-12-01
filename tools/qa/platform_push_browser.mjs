import { PW_URL } from './pw.mjs';
const { chromium } = await import(PW_URL);
const port = Number(process.env.D11_PORT || 9762);
const origin = `http://127.0.0.1:${port}`;
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-sandbox','--disable-gpu']});
try {
  const context = await browser.newContext();
  await context.grantPermissions(['notifications'],{origin});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(origin+'/tools/qa/platform.html',{waitUntil:'networkidle'});
  await page.evaluate(() => navigator.serviceWorker.ready);
  const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  await worker.evaluate(() => {
    self.__d11Push = [];
    self.registration.showNotification = (title,options) => { self.__d11Push.push({title,body:options.body}); return Promise.resolve(); };
  });
  const cdp = await context.newCDPSession(page);
  let registrationId;
  cdp.on('ServiceWorker.workerRegistrationUpdated', ({registrations}) => {
    const matching = registrations.find(r => r.scopeURL === origin+'/');
    if (matching) registrationId = matching.registrationId;
  });
  await cdp.send('ServiceWorker.enable');
  for(let i=0;i<30 && !registrationId;i++) await new Promise(r=>setTimeout(r,100));
  if(!registrationId) throw Error('Service worker registration not visible to Chrome');
  await cdp.send('ServiceWorker.deliverPushMessage',{origin,registrationId,data:JSON.stringify({kind:'gift',title:'Có quà đây, bạn ơi',body:'Mở hộp thư nhận quà nhé!'})});
  let notices;
  for(let i=0;i<30;i++){
    notices=await worker.evaluate(() => self.__d11Push || []);
    if(notices.length)break;
    await new Promise(r=>setTimeout(r,100));
  }
  if(notices?.length!==1 || notices[0].title!=='Có quà đây, bạn ơi' || errors.length) throw Error('Push notification failed: '+JSON.stringify({notices,errors}));
  console.log('D11 localhost push event reached service worker notification handler');
  await context.close();
} finally { await browser.close(); }
