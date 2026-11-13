await import('./register.mjs');
process.env.HP_TIER='3';
const {default:test}=await import('node:test');
const {shortStorageReplay}=await import('./fixtures/trjame/harness.mjs');
test('TRJAME short storage exit accepts (T3 b14)',()=>shortStorageReplay(3));
