// Existing and later gameplay modules share these hooks; no simulated job progress.
import { on } from './gamehooks.js';
import * as audio from './audio.js';
import { installWeatherSfx } from './audio/weather_sfx.js';
installWeatherSfx({audio});
// Existing catalog cues accompany successful player actions; no new recordings.
globalThis.addEventListener?.('hp3d:stamp-added',()=>audio.event('ui.map.marker'));
let wasMounted=false;
on('mount', vehicle=>{if(wasMounted&&!vehicle)audio.event('vehicle.dismount:stop');wasMounted=!!vehicle;});
on('audioEvent', ({ event, position, ideaId, speaker, priority = 1 } = {}) => {
  if (event) audio.event(event,position);
  if (ideaId) audio.narrative(ideaId,position,speaker,priority);
});
on('tutorial', ({ step, phase = 'open', position, speaker = 'guide' } = {}) => {
  if (!Number.isInteger(step) || step < 0 || step > 13 || !['open','confirm'].includes(phase)) return;
  audio.setTask(phase === 'open');
  audio.narrative(`T${step}_${phase}`,position,speaker,3);
});
on('task', ({ phase, position, speaker = 'employer' } = {}) => {
  const ideas = { accept:'I52', delivery:'I53', reward:'I54', level:'I55', decline:'I56', rain:'I57', destination:'I58', help:'I59' };
  if (phase === 'accept') { audio.setTask(true); audio.event('quest.accept',position); }
  if (['delivery','reward','level'].includes(phase)) audio.completeTask();
  if (phase === 'decline') audio.setTask(false);
  if (ideas[phase]) audio.narrative(ideas[phase],position,speaker,2);
});
