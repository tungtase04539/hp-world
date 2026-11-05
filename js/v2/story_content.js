import { convertChapter, convertSide, convertTasks } from '../shared/v2/story/convert.js';

// One promise per game content object, including concurrent callers. Nothing is
// fetched on import; dot3q owns the opt-in and the legacy content load order.
const sessions = new WeakMap();
const json = async (url, options) => {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error('v2_story_content_unavailable');
  return response.json();
};
const append = (target, rows) => {
  const ids = new Set(target.map(row => row.id));
  for (const row of rows) if (!ids.has(row.id)) { target.push(row); ids.add(row.id); }
};
export function loadV2Story({ fetchJson = json, content }) {
  if (sessions.has(content)) return sessions.get(content);
  const load = async () => {
    const read = path => fetchJson(`./${path.replace(/^\.\//, '')}`, { signal: AbortSignal.timeout(5000) });
    const manifest = await read('content/v2/origin/story_files.json');
    const names = ['economy', 'jobs', 'ranks', 'npc_index', 'origin/origins'];
    const values = await Promise.all(names.map(name => read(`content/v2/${name}.json`)));
    const tables = Object.fromEntries(names.map((name, i) => [name.split('/').at(-1), values[i]]));
    const [chapters, sides, tasks] = await Promise.all(['chapters', 'sides', 'tasks'].map(key => Promise.all(manifest[key].map(read))));
    // Convert before changing content: a bad input leaves no partial catalog.
    const converted = [
      ...chapters.map(row => convertChapter(row, tables)),
      ...sides.map(row => convertSide(row, tables)),
      ...tasks.map(row => convertTasks(row, tables)),
    ];
    for (const kind of ['main', 'side', 'daily']) {
      content[kind] ??= {};
      content[kind].quests ??= [];
      append(content[kind].quests, converted.flatMap(part => part.quests).filter(q => q.kind === kind));
    }
    content.dialogues ??= {};
    content.dialogues.dialogues ??= [];
    append(content.dialogues.dialogues, converted.flatMap(part => part.dialogues));
    return { chapters, sides, tasks, tables: { ...tables, chapters, sides } };
  };
  const pending = load().catch(error => { sessions.delete(content); throw error; });
  sessions.set(content, pending);
  return pending;
}
