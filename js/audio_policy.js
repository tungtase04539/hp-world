export const BUDGETS = [8, 16, 32, 48].map((pcm, tier) => ({ pcm: pcm * 1048576, sources: [2,3,5,8][tier], cache: [15,25,60,100][tier] * 1000000 }));
export function settingsFrom(value) {
  const defaults = { master: .8, music: .65, voice: 1, sfx: .8, ambience: .6, muted: false, saveData: false };
  if (!value || typeof value !== 'object') return defaults;
  for (const key of ['master','music','voice','sfx','ambience']) if (typeof value[key] === 'number' && Number.isFinite(value[key])) defaults[key] = Math.max(0, Math.min(1, value[key]));
  for (const key of ['muted','saveData']) if (typeof value[key] === 'boolean') defaults[key] = value[key];
  return defaults;
}
export function musicFor({ hour = 12, task = false, rain = 0, fog = 0 }) {
  if (task) return 'music-quest';
  if (rain > .15) return 'music-rain';
  if (fog > .3) return 'music-mist';
  return hour >= 5 && hour < 10 ? 'music-dawn' : hour >= 10 && hour < 18 ? 'music-afternoon' : hour >= 18 && hour < 23 ? 'music-evening' : 'music-night';
}
export class SpeechPolicy {
  constructor(random = Math.random) { this.random = random; this.last = new Map(); this.cooldowns = new Map(); this.priorities = new Map(); this.active = null; this.nextStreet = 0; }
  choose(pool, key, remember = true) {
    const choices = pool.filter(v => v.id !== this.last.get(key));
    const list = choices.length ? choices : pool;
    if (!list.length) return null;
    const clip = list[Math.floor(this.random() * list.length)]; if (remember) this.last.set(key, clip.id); return clip;
  }
  admit(speaker, priority, now, duration = 3) {
    if (now < (this.cooldowns.get(speaker) || 0) && (priority < 2 || (this.priorities.get(speaker) || 0) >= priority)) return false;
    if (this.active && now < this.active.until && priority <= this.active.priority) return false;
    if (priority < 2 && now < this.nextStreet) return false;
    this.active = { speaker, priority, until: now + duration };
    this.cooldowns.set(speaker, now + (priority >= 2 ? .4 : 20));
    this.priorities.set(speaker, priority);
    if (priority < 2) this.nextStreet = now + 8;
    return true;
  }
}
