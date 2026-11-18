// FBSALUTE — standing at attention during the flag ceremony, seen by other players.
// Carrier: the existing per-entity state byte. On foot (MODE.WALK, not mounted) SFLAG.CARGO
// was never used: the server keeps it (validatedN1Flags) and the release-2 web client reads
// CARGO only for MOTO/CYCLO, so an old client simply draws a standing walker. No new packet,
// no new byte, no server change; the bit rides the normal STATE cadence (2 Hz standing).
import {MODE, SFLAG} from './constants.js';

// Arms straight at the sides, chin raised towards the flag; a slow loop only breathes.
export const NQ_ATTENTION = Object.freeze({nqAttention: true, loop: true, keys: Object.freeze([
  Object.freeze({t: 0, bones: Object.freeze({armL: [0, 0, .03], armR: [0, 0, -.03], foreL: [0, 0, 0], foreR: [0, 0, 0], torso: [-.03, 0, 0], head: [-.2, 0, 0]})}),
  Object.freeze({t: 2, bones: Object.freeze({armL: [0, 0, .03], armR: [0, 0, -.03], foreL: [0, 0, 0], foreR: [0, 0, 0], torso: [-.04, 0, 0], head: [-.22, 0, 0]})}),
  Object.freeze({t: 4, bones: Object.freeze({armL: [0, 0, .03], armR: [0, 0, -.03], foreL: [0, 0, 0], foreR: [0, 0, 0], torso: [-.03, 0, 0], head: [-.2, 0, 0]})}),
])});

// Sender: the bit to OR into the state flags. Only a standing walker may carry it —
// MOTO/CYCLO + CARGO means car/bicycle, PILLION + CARGO is a seat number.
export const attentionFlag = (mode, saluting, mounted) => saluting === true && mode === MODE.WALK && !mounted ? SFLAG.CARGO : 0;
// The sender (js/net/net.js) also drops the bit indoors/at home, while the phone is open and when the tab is hidden
// (one last STATE on visibilitychange: a hidden tab keeps its socket, so the server never marks it AWAY).
// Receiver: is this replicated walker standing at attention? (AWAY = server-owned limbo/takeover, never saluting.)
export const attentionOf = (mode, flags) => mode === MODE.WALK && (flags & (SFLAG.CARGO | SFLAG.AWAY)) === SFLAG.CARGO;
