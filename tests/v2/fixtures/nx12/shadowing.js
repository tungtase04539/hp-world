export function parameters(window, document, fetch, localStorage, Date, Math) {
  return [window, document, fetch(), localStorage, Date(), Math.random()];
}
export function patterns({ window, document: renamed, fetch = () => 2 }, [Date]) {
  return [window, renamed, fetch(), new Date()];
}
export function hoisting() {
  window();
  document;
  function window() { return 1; }
  var document = 2;
  { const fetch = () => 3; fetch(); }
  { let localStorage = 4; localStorage++; }
  return document;
}
export function caught(value) {
  try { throw value; }
  catch ({ window, document, fetch }) { return { window, document, fetch }; }
}
export const named = function Date() { return Date; };
export const className = class window { method(document) { return document; } };
export function localClass() {
  class Date { constructor() {} static now() { return 1; } }
  return [new Date(), Date.now()];
}
export function rest(...fetch) { return fetch; }
