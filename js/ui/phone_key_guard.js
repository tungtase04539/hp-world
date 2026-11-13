// Gameplay surfaces own B/P/M until their visible run has ended.
export function isPhoneKeyBlocked({document:doc=globalThis.document,window:win=globalThis.window,isModalOpen=()=>false}={}) {
  if(isModalOpen()||doc?.querySelector?.('dialog.act-overlay[open]')||doc?.body?.classList?.contains('d4-photograph')||win?.__cine?.active)return true;
  const selector='[data-job],[data-service-job],.pc-port,.g5t-frame';
  const roots=doc?.querySelectorAll?.(selector)??[doc?.querySelector?.(selector)];
  return [...roots].some(root=>root&&!root.hidden&&root.isConnected!==false&&(!root.getClientRects||root.getClientRects().length>0));
}
