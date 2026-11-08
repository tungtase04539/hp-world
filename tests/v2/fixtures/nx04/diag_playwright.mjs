// Private Linux/CPU launcher for the unchanged stock diag, after probe exits.
// Mirrors game-shot: one small context, blocked SW, container sandbox flags.
import {chromium as realChromium} from '/usr/local/lib/node_modules/playwright-core/index.mjs';
export const chromium={
  async launch(options){
    const browser=await realChromium.launch({...options,args:[...options.args,'--no-sandbox','--disable-dev-shm-usage']});
    const createContext=browser.newContext.bind(browser);
    browser.newContext=options=>createContext({...options,viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'});
    return browser;
  }
};
