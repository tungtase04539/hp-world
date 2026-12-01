/** Shared presentation for Wallet, Talents and Club; no gameplay state. */
export function appTabs(nav, selected) {
  nav.classList.add('u3-app-tabs');
  nav.setAttribute('role', 'tablist');
  const items=[...nav.querySelectorAll('button')];
  const focused=items.find(button=>button.dataset.page===selected)||items[0];
  for (const button of items) {
    const active = button.dataset.page === selected;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = button===focused ? 0 : -1;
  }
  nav.onkeydown = event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const buttons = [...nav.querySelectorAll('button')].filter(button => !button.disabled);
    const index = buttons.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
      : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
    event.preventDefault();
    const page = buttons[next]?.dataset.page;
    buttons[next]?.click();
    // Talent/Club redraw the navigation on selection.
    const current = nav.isConnected ? nav : document.querySelector(`[data-app-tabs="${nav.dataset.appTabs}"]`);
    [...(current?.querySelectorAll('button') || [])].find(button => button.dataset.page === page)?.focus();
  };
}
