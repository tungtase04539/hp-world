import * as THREE from 'three';
import DATA from '../../../content/nq/rooms/truyen_thong.json' with {type:'json'};
import {contentTable, contentText, uiPlain} from '../../shared/ui_text.js';
import {validateCell} from '../contract.js';
import {buildCellGroup, checkTier, createTracker, materialFor, measure} from '../kit.js';
import {createExhibitAtlas, exhibitEntries, panelGroups, visibleNames} from '../tex/exhibit.js';

const CELL = contentTable(DATA, 'content/nq/rooms/truyen_thong.json');
const verdict = validateCell(CELL);
if (!verdict.ok) throw new TypeError('nq_invalid_tradition_cell: ' + verdict.errors.join('; '));
export const CELL_ID = 'nq_truyen_thong';
export function cellData() { return CELL; }

function tableContent(history, plaques, lang) {
  let entries = [], names = [], dedication = null;
  const strings = plaques?.labels ?? CELL.strings;
  // Bad, absent or unregistered external tables leave the corresponding wood plain.
  try { entries = exhibitEntries(history, strings, lang); }
  catch (error) { if (!(error instanceof TypeError)) throw error; }
  try { names = visibleNames(plaques, lang); }
  catch (error) { if (!(error instanceof TypeError)) throw error; }
  if (plaques?.dedication) {
    try {
      if (plaques.dedication.text != null) contentText(plaques.dedication,'text',lang);
      if (plaques.dedication.signature != null) contentText(plaques.dedication,'signature',lang);
      dedication = plaques.dedication;
    } catch (error) { if (!(error instanceof TypeError)) throw error; }
  }
  return {entries, names, dedication, strings:strings && typeof strings === 'object' ? strings : CELL.strings, lang};
}
function surfaceGeometry(atlas) {
  const positions = [], normals = [], coords = [], colours = [];
  for (const rect of CELL.rects.filter(rect=>rect.o?.tile)) {
    const west = rect.key === 'panel_west', standing = rect.prop === 'reading_stand';
    const w = west ? .77 : 1.23, h = standing ? 1.43 : 1.38;
    const centre = west ? [rect.x+.19,2.05,rect.z+rect.d/2] : [rect.x+rect.w/2,standing ? 1.65 : 2.05,rect.z+(standing ? .02 : .19)];
    const normal = west ? [1,0,0] : [0,0,standing?-1:1];
    const right = west ? [0,0,-1] : [standing?-1:1,0,0];
    const {u0,v0,u1,v1} = atlas.uv(rect.o.tile);
    const corners = [[-1,-1,u0,v0],[1,-1,u1,v0],[1,1,u1,v1],[-1,1,u0,v1]];
    for (const index of [0,1,2,0,2,3]) {
      const [a,b,u,v] = corners[index];
      positions.push(centre[0]+right[0]*a*w/2,centre[1]+b*h/2,centre[2]+right[2]*a*w/2);
      normals.push(...normal);coords.push(u,v);colours.push(1,1,1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  return geometry;
}

export function buildCell({tier = 1, history, plaques, lang = 'vi'} = {}) {
  checkTier(tier);
  const tracker = createTracker();
  let shell, atlas, disposed = false, content = tableContent(history,plaques,lang);
  try {
    shell = buildCellGroup(CELL,{tier});
    atlas = createExhibitAtlas({tier,...content});
    const geometry = tracker.own(surfaceGeometry(atlas)), material = materialFor('paper',{tier,tracker});
    material.map = atlas.texture;
    const surfaces = new THREE.Mesh(geometry,material);
    surfaces.name = 'nq_exhibit_surfaces';surfaces.castShadow=false;surfaces.receiveShadow=false;
    shell.group.add(surfaces);
    // Keep the objects visible through both cases at every tier; a single side
    // avoids a second transparent pass and preserves measure/render agreement.
    shell.group.traverse(object=>{
      if (object.material?.userData.nqMaterialClass === 'glass') {
        object.material.transparent=true;object.material.opacity=.19;
        object.material.depthWrite=false;object.material.side=THREE.FrontSide;
      }
    });
    let groups = panelGroups(content.entries);
    shell.group.updateMatrixWorld(true);
    return {
      group:shell.group, cell:CELL,
      setHistory(nextHistory, nextPlaques) {
        if (disposed) return;
        content = tableContent(nextHistory,nextPlaques,lang);
        atlas.update(content);groups=panelGroups(content.entries);
      },
      entriesFor(pointId) {
        if (disposed) return [];
        if (pointId === 'view_names') return content.names.map(text=>({text}));
        if (pointId === 'view_sources') {
          const domains = new Map();
          for (const entry of content.entries) for (const domain of entry.domains ?? []) domains.set(uiPlain(domain).toLowerCase(),domain);
          return [...domains.values()].map(text=>({text}));
        }
        const point = CELL.pointsOut.find(point=>point.id===pointId && point.act==='view_exhibit');
        if (!point) return [];
        const index = Number(point.o.panel.slice(-2))-1;
        return groups[index].slice();
      },
      stats() { return measure(shell.group); },
      dispose() {
        if (disposed) return;
        disposed=true;content=null;groups=[];
        shell.dispose();tracker.dispose();atlas.dispose();
      }
    };
  } catch (error) {
    shell?.dispose();tracker.dispose();atlas?.dispose();throw error;
  }
}
