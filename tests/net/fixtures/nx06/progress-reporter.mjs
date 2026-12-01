// test:dequeue arrives before a scenario finishes, including a hung first test.
export default async function* progress(events) {
  for await (const {type, data} of events) {
    if (!['test:dequeue', 'test:pass', 'test:fail', 'test:summary'].includes(type)) continue;
    yield `NX06_PROGRESS ${JSON.stringify({type, name: data.name, nesting: data.nesting,
      isSkip: data.skip, isTodo: data.todo, counts: data.counts})}\n`;
  }
}
