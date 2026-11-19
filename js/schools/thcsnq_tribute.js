// NQTRIBUTE1: event-only dressing, independent of permanent piers and collisions.
import * as THREE from 'three';
import SOURCE from '../../content/lm/thcsnq_signs.json' with { type: 'json' };
import CEREMONY from '../../content/nq/ceremony.json' with { type: 'json' };
import { contentTable } from '../shared/ui_text.js';
import { parseCeremonyTable } from '../nq/shared/ceremony.js';
import { nqEnabled } from '../nq/flag.js';
import { createDecorWindow } from './window.js';
import { NQ_TRIBUTE_GEOMETRY } from '../nq/tex/tribute_faces.js';
import { createTributeFace } from '../nq/tex/banner.js';

const COPY = contentTable(SOURCE, 'content/lm/thcsnq_signs.json');
export function createThcsTribute({ tier, gates, groundY, createCanvas, fontSet,
  doc = globalThis.document, search = globalThis.location?.search ?? '', now = () => Date.now(), lang = 'vi' }) {
  const group = new THREE.Group(); group.name = 'thcsnq_tribute'; group.userData.dyn = true;
  const panels = gates.flatMap(gate => {
    const prefix = gate.id === 'G1' ? 'thcs-a-' : gate.id === 'G2' ? 'thcs-b-' : null;
    if (!prefix) return [];
    return ['left','right','top'].map(part => {
      const variant = prefix + part, piece = NQ_TRIBUTE_GEOMETRY.pieces[variant];
      // B is in front of the old centre pier as well as clear after NQTAIL1 removes it.
      const centre = variant === 'thcs-b-top' ? [piece.centre[0],piece.centre[1],.62] : piece.centre;
      return {variant,centre,size:piece.size,spot:{x:gate.center[0],z:gate.center[1],y:groundY,yaw:gate.yaw*180/Math.PI}};
    });
  });
  const face = createTributeFace({ name:'thcsnq_tribute_sign', atlasKey:'thcs_gates', panels, tier, lang,
    table:COPY, createCanvas, fontSet:fontSet ?? doc?.fonts });
  group.add(face.mesh);
  const enabled = nqEnabled(search);
  const calendar = createDecorWindow({table:parseCeremonyTable(CEREMONY),now,search,flagOn:enabled,doc});
  let on = true, disposed = false;
  function tick() {
    if (disposed) return;
    group.visible = on && enabled && calendar.tick();
    face.mesh.castShadow = false;
    face.setState(doc?.documentElement?.lang === 'en' ? 'en' : doc?.documentElement?.lang === 'vi' ? 'vi' : lang);
  }
  tick();
  return {group,tick,setOn(value){on=value===true;tick();},setLang(value){lang=value;face.setState(value);},
    stats:()=>({...face.stats(),calls:group.visible?1:0}),
    dispose(){if(disposed)return;disposed=true;calendar.dispose();face.dispose();group.removeFromParent();}};
}
