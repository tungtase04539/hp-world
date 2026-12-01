// DOM getters here read attributes/inline state only, never computed geometry.
export function setText(node, value) { if (node.textContent !== value) node.textContent = value; }
export function setAttr(node, name, value) { if (node.getAttribute(name) !== value) node.setAttribute(name, value); }
export function setProp(node, name, value) { if (node[name] !== value) node[name] = value; }
export function setClass(node, name, value) { if (node.classList.contains(name) !== value) node.classList.toggle(name, value); }
export function setStyle(node, name, value) { if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value); }
