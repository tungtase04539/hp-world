// Pure story intentions. Authority owns position/time; callers persist choices
// and the matching progress together, so an interrupted conversation can resume.
import { chooseDialogue, eligible, dialogueNodeAllowed } from './quest3.js';
import { setStory2Flag } from './story2.js';
import { hasStoryDeskNotes } from './content4.js';
import { TOUR_STEP_KINDS, isTourStep } from './tour_steps.js';

export const storyBranches = step => step ? [step, ...(step.anyOf ?? [])] : [];
export const storyPlayable = q => q?.kind !== 'job' && Array.isArray(q?.steps) && q.steps.length > 0 &&
  q.steps.every(s => storyBranches(s).some(b => ['goto','talk','collect','deliver','photo','wait','choice', ...TOUR_STEP_KINDS].includes(b.kind)));
export const storyBranchOption = (branch, suffix = '') => `branch.${branch.id}${suffix ? `.${suffix}` : ''}`;
export function pinStoryDialogues(q,dialogues=[]){
  const ids=new Set([q.dialogueId,...q.steps.flatMap(s=>storyBranches(s).map(b=>b.dialogueId))].filter(Boolean));
  return Object.fromEntries(dialogues.filter(d=>ids.has(d.id)).map(d=>[d.id,structuredClone(d)]));
}
export function storyTargets(definitions) {
  return definitions.filter(Boolean).flatMap(q => [q.giver, ...q.steps.flatMap(s => storyBranches(s).map(b => b.target ?? (['talk', 'choice', 'wait'].includes(b.kind) ? q.giver : null)))]).filter(Boolean);
}
export function storyIntent(q, p, intent, dialogues = [], context = {}) {
  const step = q?.steps?.find(s => s.id === p?.stepId);
  if (!step || p.status !== 'active') return null;
  let choices = { ...p.choices };
  choices.flags = { ...context.state?.flags, ...choices.flags };
  const resolveNode = (d, id) => {
    for (let guard=0; id && guard<200; guard++) {
      const n=d.nodes.find(n=>n.id===id);
      if (!n || dialogueNodeAllowed(n, {...context.state,flags:choices.flags}, context.now)) return id;
      id=n.options?.[0]?.next ?? null;
    }
    return id;
  };
  const branches = storyBranches(step);
  let branch = branches.find(s => s.kind === intent.kind && [storyBranchOption(s), storyBranchOption(s, 'read_board'), storyBranchOption(s, 'skip_wait')].includes(intent.optionId));
  if (!branch && !intent.optionId?.startsWith('branch.')) branch = branches.find(s => s.kind === intent.kind);
  const successor = () => step.nextStepId ? q.steps.find(s => s.id === step.nextStepId) : q.steps[q.steps.indexOf(step) + 1];
  const rawEntered = p.choices?.stepStartedAt ?? p.updatedAt;
  const entered = Number.isFinite(rawEntered) ? rawEntered : rawEntered instanceof Date || typeof rawEntered === 'string' ? new Date(rawEntered).getTime() : NaN;
  const cap = branch?.maxWaitS ?? (hasStoryDeskNotes(q) ? 180 : null);
  // A time cap releases only the time-of-day gate, never age/feature gates.
  const clockOnly = branch?.when && Object.keys(branch.when).length === 1 && Array.isArray(branch.when.hourRange);
  const boundedWait = branch?.kind === 'wait' && clockOnly && Number.isFinite(cap) && Number.isFinite(entered) &&
    context.serverAt - entered >= cap * 1000;
  const permitted = (b, skip) => !b?.when || skip || eligible({ ...q, requires: b.when }, context.state ?? {}, context.now ?? {});
  if (intent.kind === 'choice' && choices.dialogue?.stepId === step.id) {
    const state = choices.dialogue, d = choices.dialogueDefinition;
    branch = branches.find(b => b.id === state.branchId) ?? step;
    if (!permitted(branch, false) || !permitted(step, false)) return null;
    const selected = chooseDialogue(d, state.nodeId, intent.optionId, context);
    if (!selected) return null;
    if (selected.effect?.type === 'setLocalFlag') choices.flags = setStory2Flag(choices.flags, selected.effect.value);
    selected.next = resolveNode(d, selected.next);
    choices.dialogue = { ...state, nodeId: selected.next, selected: [...(state.selected ?? []), { nodeId: state.nodeId, optionId: intent.optionId }] };
    if (selected.next !== null) return { target: state.target, branch, choices, dialogueOnly: true };
    // Opening/report shortcuts cannot bypass the physical search objective.
    const next = successor();
    if (next?.kind === 'deliver' && !choices.carried) choices.carried = { id: `${q.id}:${next.id}`, questId: q.id, from: state.target, at: context.serverAt };
    return { target: state.target, branch, choices, kind: branch.kind === 'choice' ? 'choice' : 'talk' };
  }
  if (!branch) return null;
  // No catalog of distinct pickup objects exists for multi-item collection.
  // Repeated request IDs must never turn one public object into many items.
  if (branch.kind === 'collect' && (step.count ?? 1) > 1) return null;
  const skipWait = branch.kind === 'wait' && [ 'skip_wait', storyBranchOption(branch, 'skip_wait') ].includes(intent.optionId);
  if (skipWait && !branch.skippable || !permitted(branch, skipWait || boundedWait) || !permitted(step, (skipWait || boundedWait) && branch === step)) return null;
  const target = q.version>32&&branch.marker==='tour.message' ? undefined : branch.target ?? (['talk', 'wait', 'choice'].includes(branch.kind) ? q.giver : undefined);
  const dialogueId=branch.dialogueId??step.dialogueId??q.dialogueId;
  const definitionForStep=()=>choices.dialogueDefinitions?.[dialogueId]??(choices.dialogueDefinition?.id===dialogueId?choices.dialogueDefinition:undefined)??dialogues.find(d=>d.id===dialogueId);
  if (intent.kind === 'talk') {
    const definition = definitionForStep();
    if (definition && step.kind === 'talk') {
      choices.dialogueDefinition = definition;
      const existing = choices.dialogue;
      if (!existing || existing.stepId !== step.id || existing.nodeId === null) {
        const nodeId = resolveNode(definition, step.id === 'closing' && definition.nodes.some(n => n.id === 'reveal') ? 'reveal' : definition.entry);
        choices.dialogue = { stepId: step.id, branchId: branch.id, nodeId, target, selected: [] };
      }
      return { target, branch, choices, dialogueOnly: true };
    }
  }
  if (intent.kind === 'choice') {
    const d = definitionForStep();
    if (!d) return null;
    choices.dialogueDefinition = d;
    choices.dialogue = { stepId: step.id, branchId: branch.id, nodeId: d.entry, target, selected: [] };
    return { target, branch, choices, dialogueOnly: true };
  }
  if (intent.kind === 'deliver' && choices.carried?.questId !== q.id) return null;
  if (intent.kind === 'collect') choices.carried = { id: `${q.id}:${step.id}`, questId: q.id, from: target, at: context.serverAt };
  if (intent.kind === 'deliver') choices.carried = null;
  if (branch.kind === 'talk' && successor()?.kind === 'deliver' && !choices.carried)
    choices.carried = { id: `${q.id}:${successor().id}`, questId: q.id, from: target, at: context.serverAt };
  const photoFallback = branch.kind === 'photo' && ['read_board', storyBranchOption(branch, 'read_board')].includes(intent.optionId);
  if (branch.kind === 'photo' && !photoFallback) return null;
  return { kind: branch.kind, target, branch, choices, skipWait, boundedWait, photoFallback };
}

// Solo samples the real player pose. The online world separately samples only
// accepted STATEs. No intent supplies coordinates or elapsed time.
export function createStoryPresence({ resolveTarget, now = Date.now }) {
  const entered = new Map();
  return {
    reset() { entered.clear(); },
    sample(position, targets) {
      const t = now();
      for (const target of targets) {
        const key = JSON.stringify(target), point = resolveTarget(target);
        if (!point || Math.hypot(position.x - point.x, position.z - point.z) > 4) entered.delete(key);
        else if (!entered.has(key)) entered.set(key, t);
      }
    },
    verify(position, target, dwell = false) {
      if (!target) return !dwell;
      const point = resolveTarget(target), at = entered.get(JSON.stringify(target));
      return !!point && Math.hypot(position.x - point.x, position.z - point.z) <= 4 && (!dwell || Number.isFinite(at) && now() - at >= 1000);
    },
  };
}
