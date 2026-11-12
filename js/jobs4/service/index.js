import {createV2Kit} from '../../ui/v2kit.js';
import {mountMusician} from './musician.js';
import {mountPhoto} from './photo.js';
import {mountGuide} from './guide.js';
import {mountMechanic} from './mechanic.js';
import {mountMarket} from './market.js';
import {mountFisher} from './fishing.js';
import {createJobSfx} from '../../audio/job_sfx.js';

export const serviceMiniGames = Object.freeze({
  nghe_si: mountMusician,
  chup_anh: mountPhoto,
  huong_dan: mountGuide,
  sua_xe: mountMechanic,
  ban_hang_cho: mountMarket,
  ngu_dan_song: mountFisher,
});

// Adapt the published D5 slots to G14's bodyElement port. All components,
// models, updates and glyphs still come from the supplied real kit.
function frameKit(kit, doc) {
  if (!doc.head.querySelector('[data-g6-kit-composition]')) {
    const style = doc.createElement('style');
    style.setAttribute('data-g6-kit-composition', '');
    style.textContent = `
.v2k-mini-game-frame.g6-service-frame{max-width:none;padding:0;border:0;border-radius:0}
.g6-service-frame .g6-timer{width:auto;max-width:none;min-width:132px}
.g6-service-frame .g6-quality{display:flex;flex-direction:column;gap:4px;width:144px;max-width:none;min-height:0;padding:8px}
.g6-service-frame .g6-quality .v2k-body{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px}
.g6-service-frame .g6-quality .v2k-heading{gap:4px}
.g6-service-frame .g6-quality .v2k-title{font:600 12px/16px var(--font-ui)}
.g6-service-frame .g6-quality .v2k-data{font-size:13px;line-height:18px}
.g6-service-frame .g6-quality .v2k-bar{grid-column:1/-1}
.g6-service-frame .g6-quality .v2k-state{margin:0;font-size:11px;line-height:14px}
@media(max-width:600px) and (orientation:portrait){.g6-service-frame .g6-timer{min-width:112px}.g6-service-frame .g6-quality{width:112px;padding:4px}.g6-service-frame .g6-feedback{left:12px;transform:none;max-width:calc(100% - 148px);box-sizing:border-box}.g6-service-frame .g6-feedback-word{font-size:20px}}
@media(max-height:500px) and (orientation:landscape){.g6-service-frame .g6-quality{top:68px;width:112px;padding:4px}}
`;
    doc.head.append(style);
  }
  return Object.freeze({...kit, render: Object.freeze({...kit.render,
    MiniGameFrame(props) {
      const element = kit.render.MiniGameFrame({...props, bodyElement: props.body});
      // The D5 frame supplies its own header, footer and wired cancel button.
      element.replaceChildren(props.header, props.body, props.footer);
      return element;
    },
  }), update(element, props) {
    const classes = element.className.split(/\s+/).filter(name => name.startsWith('g6-'));
    const result = kit.update(element, props);
    for (const name of classes) if (!element.className.split(/\s+/).includes(name)) element.className += ' ' + name;
    return result;
  }});
}

export function mountServiceJob({enabled, jobId, hobbyActive, openCamera, kit, ...ports} = {}) {
  if (enabled !== true) return Object.freeze({ok: false, code: 'disabled'});
  if (hobbyActive?.() === true) return Object.freeze({ok: false, code: 'hobby_active'});
  const mount = Object.hasOwn(serviceMiniGames, jobId) ? serviceMiniGames[jobId] : null;
  if (!mount) return Object.freeze({ok: false, code: 'unknown_job'});
  const realKit = kit ?? createV2Kit({doc: ports.root?.ownerDocument, tables: ports.tables, lang: ports.lang ?? 'vi', tier: ports.tier});
  // The camera port owns capture lifetime/restoration; G6 never opens photo4
  // until an accepted task explicitly invokes its supplied capture action.
  const camera = openCamera ? {...ports.camera, capture: openCamera} : ports.camera;
  return mount({...ports, sfx: ports.sfx ?? createJobSfx(), kit: frameKit(realKit, ports.root.ownerDocument), camera});
}
