await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs'),{createHash}=await import('node:crypto'),{fileURLToPath}=await import('node:url');
const root=process.env.TEST_TARGET_ROOT||fileURLToPath(new URL('../',import.meta.url)); // Windows: a URL pathname is not a file path.
const sha=s=>createHash('sha256').update(s).digest('hex');
test('NQFENCE1 city generator changes only its two reviewed lot-exclusion lines',()=>{
 let s=fs.readFileSync(root+'/js/citygen.js','utf8');
 const pin=JSON.parse(fs.readFileSync(root+'/tests/fixtures/SENS1_preservation.json')).files['js/citygen.js'];assert.equal(sha(s),pin);
 for(const added of ["import { lotFootprintBlocked } from './lot_clearance.js'; // NQFENCE1: exact lot exclusion.\n", "    if (lotFootprintBlocked(pts)) { D.dead[b] = 1; st.deadClaim++; continue; } // NQFENCE1: even a narrow intrusion blocks N1.\n"]){assert.equal(s.split(added).length,2);s=s.replace(added,'');}
 assert.equal(sha(s),'744eecfbcb569b1afc3352d43399d5060c1c9aefd382ee66e566e2e9bf4f094c','pinned 32ef7417 source, with all unrelated hotfixes retained');
});
