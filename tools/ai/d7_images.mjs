// Task-scoped runner: uses the approved bulk tool; raw images stay outside git.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const root = 'C:/Users/Admin/hp-world-work/phaseD/art-source';
const scene = 'Original cinematic illustrated Vietnamese northern port city, warm painterly 3D realism, scarlet Delonix regia flower clusters with fern-like leaves (never cherry blossoms), ochre French-era houses and terracotta roofs, river embankment, distant container cranes and an arch bridge, scooters and a cyclo. No text, letters, logos, watermarks, brand names or imitation of existing artwork. Leave left 43 percent visually quiet dark teal for later typography. ';
const jobs = [
  ...[
    'Circular harbor seal: five asymmetrical scarlet flamboyant petals with long stamens and a simple ivory anchor, deep teal disk, bold balanced flat shapes, restrained golden outline.',
    'Dynamic expressive scarlet flamboyant petal sweeping above three ivory river waves, strong handmade brush silhouette, energetic diagonal composition.',
    'Minimal terracotta tiled old-town roof above a teal river wave and small scarlet flamboyant flower, strong distinctive compact silhouette.'
  ].map((prompt,i)=>({id:`d7-mark-${i+1}`,prompt:`Original emblem design, isolated centered on pure black background, no text or letters. ${prompt} No existing brands, no artist imitation.`,size:'1024x1024',quality:'high'})),
  ...[
    'Golden sunset on the Cam river, glowing clouds, welcoming and lived-in. Two young adult friends in the right third, wearing the exact ivory and navy jackets, red cuffs, navy trousers and white shoes of the reference. Natural relaxed stance, full figures, looking toward the harbor. Wide cinematic vista.',
    'Blue hour along Tam Bac river, amber shop lamps reflected in rippling water, old streets and red flowers framing the top, intimate local evening. The two reference adults walking together on the right, exact jackets and trousers. Cinematic luminous night.',
    'Sunlit city square with an originally illustrated French neoclassical opera house, a cyclo, scooters and shade under flamboyant trees, distant harbor skyline. Two reference adults on the right in the exact ivory/navy jackets and navy trousers. Joyful everyday discovery.'
  ].map((prompt,i)=>({id:`d7-art-${i+1}`,prompt:scene+prompt,size:'1536x1024',quality:'high',references:[`${root}/n1-reference.jpg`]}))
];
fs.writeFileSync(`${root}/prompts.jsonl`,jobs.map(j=>JSON.stringify(j)).join('\n'));
const r=spawnSync(process.execPath,['tools/ai/oa_image_bulk.mjs','--in',`${root}/prompts.jsonl`,'--out',root,'--conc','1','--cap-usd','10','--ledger',`${root}/spend.jsonl`],{stdio:'inherit'});
process.exitCode=r.status;
