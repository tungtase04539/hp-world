// Tour UI acknowledgements are progress hints, never attestations of a photo,
// social interaction, paid job or other server-owned gameplay result.
export const TOUR_STEP_KINDS = Object.freeze(['intro', 'stamp', 'fact', 'postcard', 'event']);
export const isTourStep = step => TOUR_STEP_KINDS.includes(step?.kind);
export const storyStartTarget = q => isTourStep(q?.steps?.[0])||q?.version>32&&q.steps[0]?.marker==='tour.message' ? q.steps[0].target : q?.giver;
const events = {
  intro: ['hp3d:landmark-intro', 'hp3d:landmark-intro-done'],
  stamp: ['hp3d:stamp', 'hp3d:stamp-added'],
  fact: ['hp3d:fact-card', 'hp3d:fact-card-closed'],
  postcard: ['hp3d:postcard-open', null],
};
export function tourStepEvents(step) {
  if (!isTourStep(step)) return null;
  const [request, response] = events[step.kind] ?? [null, step.event];
  return {request, response: step.waitFor ?? response,
    detail: step.kind === 'postcard' ? {} : {id: step.eventId,...(step.force===undefined?{}:{force:step.force}),...(step.shot?{shot:step.shot}:{})}, match: step.match ?? (step.eventId ? {id: step.eventId} : {})};
}
export function validTourStep(step) {
  if (!isTourStep(step)) return !['eventId','event','waitFor','match','force','shot'].some(k => Object.hasOwn(step,k));
  const name = value => typeof value === 'string' && /^hp3d:[a-z][a-z0-9:-]{0,95}$/.test(value);
  const id = value => typeof value === 'string' && /^[a-z0-9_.-]{1,96}$/.test(value);
  if (['intro','stamp','fact'].includes(step.kind) && !id(step.eventId)) return false;
  if (step.kind === 'event' && !name(step.event)) return false;
  if(step.force!==undefined&&(step.kind!=='intro'||typeof step.force!=='boolean'))return false;
  if(step.shot!==undefined&&(step.kind!=='intro'||!id(step.shot)))return false;
  if (step.waitFor !== undefined && !name(step.waitFor)) return false;
  if (step.match !== undefined && (!step.match || Array.isArray(step.match) || typeof step.match !== 'object' || Object.keys(step.match).length > 8 ||
    Object.entries(step.match).some(([k,v]) => !/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(k) || !['string','boolean','number'].includes(typeof v) || typeof v === 'number' && !Number.isFinite(v)))) return false;
  return true;
}
