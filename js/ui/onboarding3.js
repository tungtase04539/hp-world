// D3-6 presentation only. D3-7 controller verifies actions; this panel sends skip/continue intents.
import { VI, EN } from '../i18n_dot3q.js';
import { TUTORIAL_IDS } from '../shared/quest3_catalog.js';

const tr = (x, lang) => x?.[lang] ?? x?.vi ?? '';
export function onboardingPanelModel(state, tutorial, lang = 'vi') {
  const dict = lang === 'en' ? EN : VI;
  const steps = Array.isArray(tutorial?.steps) ? tutorial.steps : [];
  const id = state?.step;
  const index = TUTORIAL_IDS.indexOf(id);
  const entry = steps.find(s => s.id === id) ?? null;
  const fullText = entry ? tr(entry.text, lang) : '';
  const dot = fullText.indexOf('. ');
  return { finished: !!state?.finished, stepId: id, index, total: TUTORIAL_IDS.length,
    title: entry ? (dot >= 0 ? fullText.slice(0, dot) : fullText) : dict.tutorialFinished,
    description: entry ? (dot >= 0 ? fullText.slice(dot + 2) : fullText) : dict.tutorialFinished,
    hint: entry ? tr(entry.hint, lang) : '', skippable: entry?.skippable === true,
    labels: { skip: dict.skip, skipAll: dict.skipAll, later: dict.resumeLater, showAll: dict.showAll } };
}

function el(tag, cls, value) {
  const n = document.createElement(tag); if (cls) n.className = cls;
  if (value !== undefined) n.textContent = value;
  return n;
}

export function createOnboardingPanel({ host, onAction = () => {}, onShowAll = () => {}, lang = 'vi' } = {}) {
  if (!host || typeof document === 'undefined') return null;
  const panel = el('section', 'dot3q-onboarding'); panel.setAttribute('aria-live', 'polite');
  host.appendChild(panel);
  let state = null, tutorial = null, currentLang = lang === 'en' ? 'en' : 'vi';
  function render() {
    const m = onboardingPanelModel(state, tutorial, currentLang);
    panel.replaceChildren();
    panel.hidden = m.finished || !m.stepId;
    if (panel.hidden) return;
    const head = el('div', 'dot3q-onboard-head');
    head.appendChild(el('span', 'dot3q-eyebrow', currentLang === 'en' ? 'City introduction' : 'Làm quen phố Cảng'));
    head.appendChild(el('span', 'dot3q-step-count', `${m.index + 1} / ${m.total}`)); panel.appendChild(head);
    panel.appendChild(el('h2', '', m.title));
    panel.appendChild(el('p', '', m.description));
    if (m.hint) panel.appendChild(el('p', 'dot3q-hint', m.hint));
    const progress = el('progress', 'dot3q-progress'); progress.max = m.total; progress.value = m.index + 1; progress.setAttribute('aria-label', currentLang === 'en' ? 'Introduction progress' : 'Tiến độ nhập môn'); panel.appendChild(progress);
    const actions = el('div', 'dot3q-onboard-actions');
    if (m.skippable) {
      const skip = el('button', 'dot3q-primary', m.labels.skip); skip.type = 'button';
      skip.addEventListener('click', () => onAction({ type: 'skip', stepId: m.stepId })); actions.appendChild(skip);
    }
    const later = el('button', 'dot3q-secondary', m.labels.later); later.type = 'button'; later.addEventListener('click', () => { panel.hidden = true; onAction({ type: 'later', stepId: m.stepId }); }); actions.appendChild(later);
    const all = el('button', 'dot3q-text-button', m.labels.skipAll); all.type = 'button'; all.addEventListener('click', () => onAction({ type: 'skipAll' })); actions.appendChild(all);
    panel.appendChild(actions);
    const see = el('button', 'dot3q-text-button dot3q-see-all', m.labels.showAll); see.type = 'button'; see.addEventListener('click', onShowAll); panel.appendChild(see);
  }
  return Object.freeze({
    render(nextState, nextTutorial) { state = nextState; tutorial = nextTutorial; render(); },
    setLanguage(next) { currentLang = next === 'en' ? 'en' : 'vi'; render(); },
    show() { render(); }, hide() { panel.hidden = true; }, destroy() { panel.remove(); },
    get element() { return panel; },
  });
}
