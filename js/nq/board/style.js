const css = `
.nqBoardOverlay, .nqBoardOverlay * {
  box-sizing: border-box;
}
.nqBoardOverlay {
  position: fixed;
  inset: 0;
  z-index: var(--z-dialog);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  place-items: center;
  padding: max(var(--space-4), env(safe-area-inset-top, 0px)) max(var(--space-4), env(safe-area-inset-right, 0px)) max(var(--space-4), env(safe-area-inset-bottom, 0px)) max(var(--space-4), env(safe-area-inset-left, 0px));
  background: color-mix(in srgb, var(--bg-deep) 76%, transparent);
  color: var(--ink);
  font-family: var(--font-ui);
  font-size: var(--body-size);
  line-height: var(--body-line);
  color-scheme: light;
}
[data-theme="night"] .nqBoardOverlay {
  color-scheme: dark;
}
.nqBoardOverlay [hidden] {
  display: none;
}
.nqBoardPanel {
  width: 100%;
  max-width: 40rem;
  min-width: 0;
  max-height: 100%;
  overflow: auto;
  overscroll-behavior: contain;
  scroll-padding-block-start: calc(var(--space-10) + var(--space-10));
  border: 1px solid var(--line);
  border-radius: var(--radius-panel);
  background: var(--glass-solid);
  color: var(--ink);
  box-shadow: var(--shadow-2);
}
.nqBoardHeader {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-4);
  border-bottom: 1px solid var(--line);
  background: var(--glass-solid);
}
.nqBoardTitle, .nqBoardRecent {
  margin: 0;
  min-width: 0;
  font-family: var(--font-display);
  font-size: var(--title-size);
  line-height: var(--title-line);
  font-weight: var(--title-weight);
  overflow-wrap: anywhere;
}
.nqBoardTitle {
  flex: 1;
}
.nqBoardClose {
  flex-shrink: 0;
}
.nqBoardBody, .nqBoardForm, .nqBoardTemplateFields {
  display: grid;
  gap: var(--space-4);
  min-width: 0;
}
.nqBoardBody {
  padding: var(--space-4);
}
.nqBoardIntro, .nqBoardNotice, .nqBoardHint, .nqBoardStatus {
  margin: 0;
  overflow-wrap: anywhere;
}
.nqBoardNotice, .nqBoardHint, .nqBoardStatus {
  color: var(--ink-2);
  font-size: var(--body-s-size);
  line-height: var(--body-s-line);
}
.nqBoardField {
  display: grid;
  gap: var(--space-2);
  min-width: 0;
}
.nqBoardLabel {
  font-size: var(--body-s-size);
  line-height: var(--body-s-line);
  font-weight: var(--label-weight);
}
.nqBoardControl {
  display: block;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  min-height: 44px;
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--ink-2);
  border-radius: var(--radius-key);
  background: var(--card);
  color: var(--ink);
  font: inherit;
  accent-color: var(--accent);
}
.nqBoardControl option {
  background: var(--card);
  color: var(--ink);
}
textarea.nqBoardControl {
  resize: vertical;
}
.nqBoardButton {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  padding: var(--space-2) var(--space-4);
  border: 1px solid var(--accent-ink);
  border-radius: var(--radius-panel);
  background: var(--accent-soft);
  color: var(--accent-ink);
  font: inherit;
  font-weight: var(--label-weight);
  cursor: pointer;
}
.nqBoardSubmit {
  justify-self: start;
  border-color: var(--accent);
  background: var(--accent);
  color: var(--on-accent);
}
.nqBoardControl:focus-visible, .nqBoardButton:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  box-shadow: var(--focus-ring);
}
.nqBoardPreview {
  margin: 0;
  padding: var(--space-4);
  border-inline-start: var(--space-1) solid var(--accent);
  border-radius: var(--radius-key);
  background: var(--accent-soft);
  color: var(--accent-ink);
  overflow-wrap: anywhere;
}
[data-theme="night"] .nqBoardClose, [data-theme="night"] .nqBoardPreview {
  background: color-mix(in srgb, var(--accent) 10%, var(--glass-solid));
}
.nqBoardList {
  display: grid;
  gap: var(--space-3);
  margin: 0;
  padding-inline-start: var(--space-6);
}
.nqBoardEntry {
  padding: var(--space-3);
  border: 1px solid var(--line);
  border-radius: var(--radius-key);
  background: var(--card);
  color: var(--ink);
  overflow-wrap: anywhere;
}
.nqBoardEntry::marker {
  color: var(--accent-ink);
}
`;

const documents = new WeakMap();

// A document can host multiple boards; the last disposed owner removes its sheet.
export function acquireBoardStyle(doc) {
  let entry = documents.get(doc);
  if (!entry) {
    const node = doc.createElement('style');
    node.className = 'nqBoardStyle';
    node.textContent = css;
    doc.head.append(node);
    entry = { node, owners: 0 };
    documents.set(doc, entry);
  }
  entry.owners++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--entry.owners === 0) {
      entry.node.remove();
      documents.delete(doc);
    }
  };
}
