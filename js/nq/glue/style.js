const styles = new WeakMap();
export function acquireNqStyle(doc) {
  let row=styles.get(doc);
  if (!row) {
    const previous=doc.querySelector?.('link[data-nq-css]');
    const node=previous ?? doc.createElement('link');
    if (!previous) {node.rel='stylesheet';node.href=new URL('../../../css/nq.css',import.meta.url).href;node.dataset.nqCss='1';doc.head.append(node);}
    row={node,owned:!previous,count:0};styles.set(doc,row);
  }
  row.count++;let released=false;
  return ()=>{if(released)return;released=true;if(--row.count===0){if(row.owned)row.node.remove();styles.delete(doc);}};
}
