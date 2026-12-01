export const d2SpriteURL = new URL('../../assets/v2/d2-icons.svg', import.meta.url).href;
const sprites = new WeakMap();

export function loadD2Sprite(doc) {
  if (!doc?.defaultView?.DOMParser) return Promise.resolve(null);
  let loaded = sprites.get(doc);
  if (!loaded) {
    loaded = doc.defaultView.fetch(d2SpriteURL).then(async response => {
      if (!response.ok) throw Error('d2_sprite_unavailable');
      const xml = new doc.defaultView.DOMParser().parseFromString(await response.text(), 'image/svg+xml');
      if (xml.documentElement.localName !== 'svg') throw Error('invalid_d2_sprite');
      const sprite = doc.importNode(xml.documentElement, true);
      sprite.setAttribute('aria-hidden', 'true');
      sprite.setAttribute('data-d2-source', d2SpriteURL);
      (doc.body || doc.documentElement).appendChild(sprite);
      return sprite;
    }).catch(() => { sprites.delete(doc); return null; });
    sprites.set(doc, loaded);
  }
  return loaded;
}

export function d2Use(doc, symbol) {
  void loadD2Sprite(doc);
  const use = doc.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', '#' + symbol);
  return use;
}
