// GPUHELP1 — static guide section: no probing, session state or graphics imports.
import { helpText, helpPlan } from './gpu_help_copy.js';
import { appendHelpSteps } from './gpu_help_card.js'; // GPUHELP2
import { mountGpuCheck } from './gpu_help_block.js'; // GPUHELP2

export function mountGpuGuide(root, toc, lang) {
  const make = (tag, key, parent) => { const el = document.createElement(tag); if (key) el.textContent = helpText(key, lang); parent.append(el); return el; };
  const card = make('section', null, root); card.id = 'tang-toc-do-hoa'; card.className = 'section';
  make('h2', 'guideTitle', card);
  const link = make('a', 'guideTitle', toc); link.href = '#' + card.id;
  make('h3', 'caseA', card); make('p', 'caseABody', card); make('p', 'benefit', card);
  const steps = (kind, environment, parent) => {
    const plan = helpPlan(kind, environment), list = make('ol', null, parent);
    for (const [i, key] of plan.steps.entries()) {
      const li = make('li', key, list);
      if (!i && plan.address) { const code = make('code', null, li); code.textContent = ' ' + plan.address; }
      if (!i && plan.windows) { const a = make('a', 'windowsLink', li); a.href = 'ms-settings:display-advancedgraphics'; make('p', 'windowsFallback', li); }
    }
    if (plan.windows) make('p', 'charger', parent);
  };
  for (const browser of ['chromium', 'edge', 'firefox', 'safari']) {
    const details = make('details', null, card); make('summary', browser, details);
    appendHelpSteps(details, helpPlan('check', { browser: browser === 'chromium' ? 'chrome' : browser }), lang); // GPUHELP2
    steps('software', { browser: browser === 'chromium' ? 'chrome' : browser, os: browser === 'safari' ? 'macos' : 'windows' }, details);
  }
  make('h3', 'caseB', card); make('p', 'suspect', card); steps('integrated', { os: 'windows' }, card);
  make('h3', 'caseC', card); make('p', 'caseCBody', card); make('p', 'limitation', card);
  mountGpuCheck(card, { lang }); // GPUHELP2: the performance hint that suggests Lite.
  return card;
}
