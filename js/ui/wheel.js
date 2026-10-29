import { on, emit } from "../gamehooks.js";
import { EMOTES, emoteById, emoteAllowed } from "../shared/emotes.js";
import { phraseText } from "../shared/quickchat.js";
import { MODE } from "../shared/constants.js";
import { t, lang, onLangChange } from "../i18n.js";
import { txt, emoteIcons, quick, decorate, chrome, positionChrome, drawQuick, focusNext, quickAt as pickQuick } from "./wheel-view.js";
export const RECENT_KEY = "hp3d.recent", RECENT_MAX = 8;
const DEAD = 28, HOLD = 400, DWELL = 150, R = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), S = (k, vi, en, p, e, r) => ({ key: k, vi, en, phrases: p, emotes: !!e, recent: !!r });
export const WHEEL_SECTORS = [
  S("greet", "Chào hỏi", "Greetings", R(1, 8)),
  S("along", "Đi cùng", "Come along", R(9, 16)),
  S("food", "Ăn uống", "Food & drink", R(17, 20)),
  S("feel", "Cảm xúc", "Feelings", R(21, 30)),
  S("outing", "Đi chơi", "Going out", R(31, 34)),
  S("help", "Giúp nhau", "Helping out", R(35, 38)),
  S("emotes", "Cử chỉ", "Gestures", null, 1),
  S("recent", "Gần đây", "Recent", null, 0, 1)
];
export function sectorAt(dx, dy, n = 8, dead = DEAD) {
  if (!(Math.hypot(dx, dy) > dead) || !(n > 0)) return -1;
  let a = Math.atan2(dy, dx) + Math.PI / 2;
  return a < 0 && (a += Math.PI * 2), Math.floor(a / (Math.PI * 2 / n)) % n;
}
export function pushRecent(l, it) {
  const o = Array.isArray(l) ? l.filter((x) => typeof x == "string" && x) : [];
  return typeof it != "string" || !it ? o.slice(0, RECENT_MAX) : [it, ...o.filter((x) => x !== it)].slice(0, RECENT_MAX);
}
export function itemFrom(c, lng = "vi", wp = !0) {
  const s = typeof c == "string" ? c : "", id = Number(s.slice(1));
  if (!Number.isInteger(id) || id < 1) return null;
  if (s[0] === "p") {
    const l = wp ? phraseText(id, lng) : "";
    return l ? { kind: "p", id, label: l } : null;
  }
  const e = s[0] === "e" ? emoteById(id) : null;
  return e ? { kind: "e", id, label: lng === "en" ? e.en : e.vi, icon: e.icon } : null;
}
let G = null, rt = null, ri = null, gd = null, cX = 0, cY = 0, rad = 110, ss = [], bt = [], its = [], st = 0, hs = -1, hi = -1, ti = null, ht = 0, dt = 0, ds = -1, sw = !1, hd = !1, bd = !1, bb = !1, ph = null, pb = [], dn = !1;
const hasDom = () => typeof document < "u" && !!document && typeof document.createElement == "function" && !!document.body, byId = (id) => {
  try {
    return globalThis.document?.getElementById?.(id) || null;
  } catch {
    return null;
  }
}, lab = (e) => lang === "en" ? e.en : e.vi, chatNow = () => {
  try {
    return G?.net?.chat?.() || null;
  } catch {
    return null;
  }
}, hasChat = () => typeof chatNow()?.sendPhrase == "function";
let centre, note, dismiss, backFocus, quickMode = !1;
const quickAt = (x, y, n) => pickQuick(x, y, n, sectorAt);
function curMode() {
  const ps = G && G.pState, v = ps && ps.mounted;
  return v ? v.type === "boat" ? MODE.BOAT : v.type === "cyclo" ? MODE.CYCLO : MODE.MOTO : ps && ps.sit ? MODE.SIT : MODE.WALK;
}
function remember(c) {
  try {
    if (typeof localStorage > "u") return;
    localStorage.setItem(RECENT_KEY, JSON.stringify(pushRecent(JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"), c)));
  } catch {
  }
}
function recentItems() {
  let raw = null;
  try {
    raw = typeof localStorage < "u" ? JSON.parse(localStorage.getItem(RECENT_KEY) || "[]") : null;
  } catch {
    raw = null;
  }
  const o = [];
  for (const c of Array.isArray(raw) ? raw : []) {
    const it = itemFrom(c, lang, hasChat());
    if (it && o.push(it), o.length >= RECENT_MAX) break;
  }
  return o;
}
function sendPhrase(id) {
  try {
    const ok = !!chatNow()?.sendPhrase?.(id);
    return ok && remember("p" + id), ok;
  } catch {
    return !1;
  }
}
function sendEmote(id) {
  if (!emoteAllowed(id, curMode())) return !1;
  emit("emote", id);
  const s = G && G.net && G.net.social;
  let live = !1;
  try {
    live = !!(s && typeof s.enabled == "function" && s.enabled() && typeof s.emote == "function");
  } catch {
    live = !1;
  }
  if (live)
    try {
      s.emote(id);
    } catch {
    }
  return remember("e" + id), !0;
}
const sendItem = (it) => it ? it.kind === "p" ? sendPhrase(it.id) : sendEmote(it.id) : !1;
function mkBtn(cls, txt2) {
  const b = document.createElement("button");
  return b.type = "button", b.className = cls, b.textContent = txt2, b;
}
function stopEv(e) {
  e && e.preventDefault && e.preventDefault(), e && e.stopPropagation && e.stopPropagation();
}
function clearEl(el) {
  el?.replaceChildren();
}
function place(b, i, n, r) {
  const a = -Math.PI / 2 + i * Math.PI * 2 / n;
  b.style.left = Math.round(r * Math.cos(a)) + "px", b.style.top = Math.round(r * Math.sin(a)) + "px";
}
function mark(i) {
  for (let k = 0; k < bt.length; k++) bt[k] && bt[k].classList.toggle("on", k === i);
}
function stopDwell() {
  dt && (clearTimeout(dt), dt = 0), ds = -1;
}
function cell(e, cls) {
  const off = !emoteAllowed(e.id, curMode()), b = mkBtn(cls + (off ? " off" : ""), "");
  return decorate(b, emoteIcons[e.id - 1] || "smile", lab(e)), b.dataset.emote = String(e.id), b.disabled = off, b.addEventListener("click", () => {
    sendEmote(e.id) && closeWheel();
  }), b;
}
function ensureRoot() {
  return rt || (hasDom() ? (rt = document.createElement("div"), rt.id = "wheel", rt.className = "wheelRoot hidden", rt.setAttribute("data-hud", "1"), ri = document.createElement("div"), ri.id = "wheelRing", ri.className = "wheelRing", gd = document.createElement("div"), gd.id = "wheelGrid", gd.className = "wheelGrid hidden", rt.appendChild(ri), rt.appendChild(gd), { centre, note, dismiss } = chrome(rt, () => {
    showSectors(), bt[0]?.focus();
  }, closeWheel), document.body.appendChild(rt), rt.addEventListener("contextmenu", (e) => {
    e && e.preventDefault && e.preventDefault();
  }), rt) : null);
}
function draw() {
  if (!ri) return;
  stopDwell(), clearEl(ri), ri.style.display = "", gd && gd.classList.add("hidden"), bt = [], quickMode = !1, rt.classList.remove("wheelQuick"), centre.hidden = !1, centre.textContent = txt("Tất cả câu và cử chỉ", "All phrases and gestures");
  const list = st === 2 ? its : ss, n = list.length;
  if (st === 2 && !n) {
    st = 1, draw();
    return;
  }
  for (let i = 0; i < n; i++) {
    const it = st === 2 ? list[i] : null, off = !!it && it.kind === "e" && !emoteAllowed(it.id, curMode()), b = mkBtn(
      "wheelBtn " + (it ? "wheelItem" : "wheelSec") + (off ? " off" : ""),
      it ? it.label : t("wheelSector_" + list[i].key)
    );
    decorate(b, it?.kind === "e" ? emoteIcons[it.id - 1] || "smile" : ["chat-smile", "follow", "quan", "heart", "camera", "lifebuoy", "wave", "clock"][i % 8], b.textContent), b.disabled = off, place(b, i, n, it ? rad * 0.8 : rad), off || b.addEventListener("click", (e) => {
      stopEv(e), it ? (sendItem(it), closeWheel()) : showItems(i);
    }), ri.appendChild(b), bt.push(b);
  }
}
function showSectors() {
  st = 1, its = [], hs = -1, hi = -1, ss = hasChat() ? WHEEL_SECTORS.slice() : WHEEL_SECTORS.filter((s) => !s.phrases), draw();
}
function showItems(i) {
  const s = ss[i];
  if (s) {
    if (s.emotes) {
      showGrid();
      return;
    }
    its = s.recent ? recentItems() : (s.phrases || []).map((id) => itemFrom("p" + id, lang, hasChat())).filter(Boolean), st = 2, hs = i, hi = -1, draw();
  }
}
function showGrid() {
  if (gd) {
    stopDwell(), st = 3, hs = -1, hi = -1, bt = [], centre.hidden = !0, rt.classList.remove("wheelQuick"), quickMode = !1, clearEl(ri), ri.style.display = "none", clearEl(gd), gd.classList.remove("hidden");
    for (const e of EMOTES) gd.appendChild(cell(e, "wheelBtn wheelCell"));
  }
}
function showQuick() {
  st = 4, quickMode = !0, rt.classList.add("wheelQuick"), centre.hidden = !1, clearEl(ri), gd.classList.add("hidden"), bt = [], its = quick.map(([code, vi, en, glyph]) => {
    const it = itemFrom(code, lang, hasChat());
    return it && { ...it, label: txt(vi, en), glyph };
  }).filter(Boolean), centre.ariaLabel = txt("Tất cả câu và cử chỉ", "All phrases and gestures"), centre.textContent = txt("Câu nói nhanh", "Quick phrases"), bt = drawQuick(ri, its, rad, (it) => it.kind !== "e" || emoteAllowed(it.id, curMode()), (it) => {
    sendItem(it) && closeWheel();
  });
}
export function openWheel(x, y, categories = !1) {
  if (!ensureRoot()) return !1;
  prepare();
  rt.onkeydown = (e) => e.stopPropagation();
  document.dispatchEvent?.(new Event('hp3d:wheel-open'));
  byId("touchQuickT")?.setAttribute("aria-expanded", !0);
  const w = typeof window < "u" ? window : null, vw = w && w.innerWidth || 640, vh = w && w.innerHeight || 480;
  return rad = Math.max(66, Math.min(118, Math.min(vw, vh) / 2 - 56)), cX = vw / 2, cY = vh / 2 + (vh > 600 ? 8 : 0), ri.style.left = Math.round(cX) + "px", ri.style.top = Math.round(cY) + "px", positionChrome({ centre, note, dismiss }, cX, cY, rad, vh, hasChat()), backFocus = document.activeElement, rt.classList.remove("hidden"), categories ? showSectors() : showQuick(), bt[0]?.focus(), !0;
}
export function closeWheel() {
  byId("touchQuickT")?.setAttribute("aria-expanded", !1);
  ht && (clearTimeout(ht), ht = 0), stopDwell(), st = 0, its = [], bt = [], ss = [], hs = -1, hi = -1, ti = null, rt && rt.classList.add("hidden"), ri && (ri.style.display = "", clearEl(ri)), gd && (gd.classList.add("hidden"), clearEl(gd)), backFocus?.focus?.(), backFocus = null;
}
function btnOf(el) {
    for (let n = el; n; n = n.parentNode) if (["btnChat", "chatPhraseBtn", "hud-emotes", "touchQuickT", "touchChatT"].includes(n.id)) return n;
  return null;
}
function onDown(e) {
  if (sw = !1, dn = !!st, st && e && rt && !rt.contains(e.target) && closeWheel(), !e || !btnOf(e.target)) return;
  prepare();
  const p = e.pointerId;
  ht && clearTimeout(ht), ht = setTimeout(() => {
    ht = 0, openWheel() && (ti = p, sw = !0);
  }, HOLD);
}
function onMove(e) {
  if (ti === null || !e || e.pointerId !== ti || !st || st === 3) return;
  const dx = e.clientX - cX, dy = e.clientY - cY;
  if (st === 4) {
    hi = quickAt(dx, dy, its.length), mark(hi);
    return;
  }
  if (st === 2) {
    if (Math.hypot(dx, dy) <= DEAD) {
      showSectors();
      return;
    }
    const ii = sectorAt(dx, dy, its.length);
    ii !== hi && (hi = ii, mark(ii));
    return;
  }
  const si = sectorAt(dx, dy, ss.length);
  if (si === ds) {
    si >= 0 && hs !== si && (hs = si, mark(si));
    return;
  }
  stopDwell(), hs = si, mark(si), si >= 0 && (ds = si, dt = setTimeout(() => {
    dt = 0, st === 1 && ti !== null && ds === si && showItems(si);
  }, DWELL));
}
function onUp(e) {
  if (ht) {
    clearTimeout(ht), ht = 0;
    return;
  }
  if (!(ti === null || !e || e.pointerId !== ti)) {
    if (st === 3) {
      ti = null;
      return;
    }
    if ((st === 2 || st === 4) && its.length) {
      const it = its[(quickMode ? quickAt : sectorAt)(e.clientX - cX, e.clientY - cY, its.length)];
      it && sendItem(it);
    }
    closeWheel();
  }
}
function onCancel(e) {
  ht && (clearTimeout(ht), ht = 0), ti !== null && e && e.pointerId === ti && closeWheel();
}
function onClickCapture(e) {
  if (!sw && e && !hasChat() && (btnOf(e.target) || {}).id === "btnChat") {
    stopEv(e), dn || openWheel(0, 0, !0);
    return;
  }
  sw && (sw = !1, !(!e || !btnOf(e.target)) && (e.preventDefault && e.preventDefault(), e.stopImmediatePropagation && e.stopImmediatePropagation()));
}
function typing(el) {
  if (!el) return !1;
  const tag = String(el.tagName || "").toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!el.isContentEditable;
}
function onKey(e) {
  if (!e || e.ctrlKey || e.altKey || e.metaKey) return;
  if (!st) {
    (e.key === "g" || e.key === "G" || e.code === "KeyG") && !typing(document.activeElement) && openWheel() && stopEv(e);
    return;
  }
  if (e.key === "Escape" || e.key === "Esc") {
    stopEv(e), closeWheel();
    return;
  }
  if (e.key === "Tab" || e.key.startsWith("Arrow")) {
    stopEv(e), focusNext(e, [...st === 3 ? gd.children : bt, centre, dismiss]);
    return;
  }
  const k = String(e.key || ""), d = k === "0" ? 9 : k.length === 1 && k >= "1" && k <= "9" ? k.charCodeAt(0) - 49 : -1;
  d < 0 || (stopEv(e), st === 1 ? d < ss.length && showItems(d) : (st === 2 || st === 4) && its[d] && (sendItem(its[d]), closeWheel()));
}
function labelPhraseEmotes() {
  ph && (ph.textContent = t("wheelSector_emotes"));
  for (const it of pb) {
    const e = emoteById(it.id);
    e && (decorate(it.el, emoteIcons[e.id - 1] || "smile", lab(e)), it.el.classList.toggle("off", it.el.disabled = !emoteAllowed(it.id, curMode())));
  }
}
function prepare() {
  if (!bb) {
    const a = byId("btnChat"), b = byId("chatPhraseBtn");
    if (a || b) {
      bb = !0;
      for (const el of [a, b]) el && el.addEventListener && el.addEventListener("contextmenu", (e) => {
        e && e.preventDefault && e.preventDefault();
      });
    }
  }
  if (!hasDom() || byId("wheelEmotes") || !byId("chatPhrases")) return labelPhraseEmotes();
  const body = byId("chatPhrasesBody");
  if (body) {
    const wrap = document.createElement("div");
    wrap.className = "chatPhraseGroup", wrap.id = "wheelEmotes", ph = document.createElement("h4"), wrap.appendChild(ph);
    const g = document.createElement("div");
    g.className = "chatPhraseGrid";
    for (const e of EMOTES) {
      const b = cell(e, "chatPhraseBtn wheelEmoteBtn");
      g.appendChild(b), pb.push({ el: b, id: e.id });
    }
    wrap.appendChild(g), body.appendChild(wrap);
  }
  return labelPhraseEmotes();
}
function chatHintWatch() {
  if (hd) return;
  const c = chatNow();
  let isOpen = !1;
  try {
    isOpen = !!(c && c.isOpen);
  } catch {
    isOpen = !1;
  }
  if (!isOpen) return;
  hd = !0;
  try {
    typeof localStorage < "u" && localStorage.setItem("hp3d.wheelHint", "1");
  } catch {
  }
  let touch = !1;
  try {
    touch = typeof G.isTouch == "function" ? !!G.isTouch() : !!G.isTouch;
  } catch {
    touch = !1;
  }
  const ui = G && G.ui;
  if (ui && typeof ui.toast == "function")
    try {
      ui.toast(t(touch ? "wheelOpenHint" : "wheelKeyHint"), 5e3);
    } catch {
    }
}
export function init(ctx) {
  G = ctx || {};
  if (!bd) window.addEventListener('keydown', onKey, true);
  try {
    hd = typeof localStorage < "u" && localStorage.getItem("hp3d.wheelHint") === "1";
  } catch {
    hd = !1;
  }
  hasDom() && !bd && (bd = !0, document.addEventListener("pointerdown", onDown, !0), document.addEventListener("pointermove", onMove, !0), document.addEventListener("pointerup", onUp, !0), document.addEventListener("pointercancel", onCancel, !0), document.addEventListener("click", onClickCapture, !0), document.addEventListener("keydown", onKey, !0), onLangChange(() => {
    labelPhraseEmotes(), st === 4 ? showQuick() : st === 1 ? showSectors() : st === 2 && hs >= 0 && showItems(hs);
  })), on("frame", chatHintWatch);
}
