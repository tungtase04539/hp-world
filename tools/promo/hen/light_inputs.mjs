import fs from 'node:fs';
import path from 'node:path';
import {sharedRoot} from './session.mjs';
import {inputs} from './session_b.mjs';
import {certifiedParentFrames,lightCut} from './light_cut.mjs';
export const v4=path.join(inputs,'v4'),job=path.join(sharedRoot,'jobs-out/HENEP2C');
export const previous=path.join(sharedRoot,'jobs-out/HENEP2B');
export const scratch=path.resolve('E/light'),read=f=>JSON.parse(fs.readFileSync(f));
const lines=['m13','m13b'];
export const timeline=read(path.join(v4,'timeline.json'));
export const parentFrames=certifiedParentFrames(fs.readFileSync(path.resolve('docs/HENEP2B_REPORT.md'),'utf8'));
export const beats=lightCut(timeline,parentFrames,
  Object.fromEntries(lines.map(id=>{const w=read(path.join(v4,'vo',id+'.words.json'));return [id,w.words??w];})));
