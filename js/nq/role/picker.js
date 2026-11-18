import json from '../../../content/nq/roles.json' with {type:'json'};
import uniformJson from '../../../content/nq/uniform.json' with {type:'json'};
import {L as localize} from '../contract.js';
import {contentTable, contentText, uiFormat, uiJoin, setUiText} from '../../shared/ui_text.js';
import {outfitControl, lookOptions, defaultLook} from './outfit.js';
import {NQ_RULES, parseKhoa} from './identity.js';
import {focusText} from '../../ui/soft_focus.js';

export const ROLES = contentTable(json, 'content/nq/roles.json');
const UNIFORM = contentTable(uniformJson, 'content/nq/uniform.json');
const TOGGLE_STYLE = Object.freeze({display:'block',width:'100%',minWidth:'44px',minHeight:'44px',boxSizing:'border-box',marginBottom:'8px',font:'inherit',fontWeight:'600',whiteSpace:'normal',border:'2px solid',borderRadius:'10px',cursor:'pointer',outline:'none',touchAction:'manipulation'});
const TOGGLE_ON = Object.freeze({background:'#1f4a40',color:'#fffdf5',borderColor:'#1f4a40'});
const TOGGLE_OFF = Object.freeze({background:'#fffdf5',color:'#243531',borderColor:'#1f6f5f'});
const TOGGLE_FOCUS = '0 0 0 3px #e0a21b';
export function shouldPromptOnEnter(identity) { return !identity.get(); }

export function createRolePicker({doc = globalThis.document, L = localize, strings = ROLES, identity, onDone = () => {},
  outfits = () => outfitControl(), rules=NQ_RULES, now=Date.now, pending = () => false} = {}) {
  let root = null, previousFocus = null, disposed = false;
  let selection = null, years, yearsRow, name, nameRow, share, notice, held, clear, liveHint, error, save;
  let shareOn=true;
  let cleanups = [];
  const buttons = [];
  const outfitButtons = [], outfitCleanups = [];
  let outfitRow, ctrl = null, draftLook = null, draftBow = false, gender = 'male';
  function listen(target, type, fn, group = cleanups) {
    target.addEventListener(type, fn);
    group.push(() => target.removeEventListener(type, fn));
  }
  function language(key) {
    const pair = key.split('.').reduce((row, part) => row[part], strings);
    // The injected NQ00 L selects the DOM language; text stays in the registered table.
    return L(pair) === pair.en ? 'en' : 'vi';
  }
  function label(element,key) { setUiText(element,contentText(ROLES,key,language(key))); }
  function cohort() {
    const value=years.value.trim();
    return /^\d{4}$/.test(value)?value+'–'+(Number(value)+rules.gradeSpan):value;
  }
  function updateHint() {
    const value=cohort(),match=/^(\d{4})\s*[–-]\s*(\d{4})$/.exec(value);
    if(!match){liveHint.hidden=true;return;}
    const parsed=parseKhoa(value,now(),selection,rules);
    if(!parsed.ok){liveHint.hidden=true;return;}
    const end=uiFormat(contentText(ROLES,'picker.endYear',language('picker.endYear')),{end:Number(match[2])});
    setUiText(liveHint,selection==='student'&&parsed.ok?uiJoin([end,uiFormat(contentText(ROLES,'picker.grade',language('picker.grade')),{grade:parsed.grade})],''):end);liveHint.hidden=false;
  }
  // FB-NQID: one calm line while the server holds this very name for review (never an alert, never focused).
  function updateHeld() {
    if(!held)return;
    let on=false;
    try{const record=identity.get();on=pending()===true&&!!record?.name&&record.role===selection&&record.role!=='guest'&&(record.role!=='alumni'||shareOn)&&name.value.trim()===record.name;}catch{}
    held.hidden=!on;held.style.display=on?'block':'none';
  }
  function make(tag, parent, key) {
    const element = doc.createElement(tag);
    if (key) label(element, key);
    parent.appendChild(element);
    return element;
  }
  function styleRole(button, on) {
    Object.assign(button.style, on ? TOGGLE_ON : TOGGLE_OFF);
    button.setAttribute('data-selected', on ? 'true' : 'false');
  }
  function setupToggle(button, pressed, group = cleanups) {
    button.type = 'button';
    button.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    Object.assign(button.style, TOGGLE_STYLE);
    styleRole(button, pressed);
    listen(button, 'focus', () => { button.style.boxShadow = TOGGLE_FOCUS; }, group);
    listen(button, 'blur', () => { button.style.boxShadow = 'none'; }, group);
  }
  function uniformLabel(element, key) {
    const pair = key.split('.').reduce((row, part) => row[part], UNIFORM);
    setUiText(element, contentText(UNIFORM, key, L(pair) === pair.en ? 'en' : 'vi'));
  }
  function clearOutfits() {
    for (const cleanup of outfitCleanups.splice(0)) cleanup();
    outfitButtons.length = 0;
    if (outfitRow) {
      for (const child of [...outfitRow.children]) child.remove();
      outfitRow.hidden = true;
    }
  }
  function outfitButton(key, attribute, value, pressed, click) {
    const button = make('button', outfitRow);
    uniformLabel(button, key);
    button.setAttribute(attribute, value);
    setupToggle(button, pressed, outfitCleanups);
    listen(button, 'click', click, outfitCleanups);
    outfitButtons.push(button);
  }
  function renderOutfits() {
    clearOutfits();
    if (!ctrl || !lookOptions(selection).length) return;
    outfitRow.hidden = false;
    const heading = make('h3', outfitRow);
    uniformLabel(heading, 'outfit');
    heading.style.margin = '12px 0 8px';
    for (const token of lookOptions(selection)) {
      const key = 'looks.' + token + (token === 'le' ? (gender === 'female' ? '.label_f' : '.label_m') : '.label');
      outfitButton(key, 'data-outfit', token, draftLook === token, () => {
        draftLook = token;
        renderOutfits();
        outfitButtons.find(button => button.getAttribute('data-outfit') === token)?.focus();
      });
    }
    if (gender === 'female' && draftLook === 'hs') {
      outfitButton('bow', 'data-outfit-bow', '', draftBow, () => {
        draftBow = !draftBow;
        renderOutfits();
        outfitButtons[outfitButtons.length - 1].focus();
      });
    }
  }
  function choose(role) {
    selection = role;
    for (const button of buttons) {
      const on = button.getAttribute('data-role') === role;
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      styleRole(button, on);
    }
    yearsRow.hidden = role === 'guest';
    years.hidden = role === 'guest';
    nameRow.hidden=name.hidden=notice.hidden=role==='guest';
    name.required=years.required=role!=='guest';
    share.hidden=role!=='alumni';
    share.style.display=role==='alumni'?'block':'none';
    error.hidden = true;
    years.setAttribute('aria-invalid', 'false');
    name.setAttribute('aria-invalid','false');updateHint();updateHeld();
    save.disabled = false;
    save.style.opacity = '1';
    ctrl = outfits();
    gender = ctrl?.state().gender === 'female' ? 'female' : 'male';
    const current = ctrl?.look(), base = current === 'hs_bow' ? 'hs' : current;
    const fallback = defaultLook(role, gender);
    draftLook = lookOptions(role).includes(base) ? base : fallback === 'hs_bow' ? 'hs' : fallback;
    draftBow = current === 'hs' || current === 'hs_bow' ? ctrl.state().bow : true;
    renderOutfits();
  }
  function close() {
    if (!root) return;
    for (const cleanup of cleanups.splice(0)) cleanup();
    clearOutfits();
    root.remove();
    root = null;
    buttons.length = 0;
    selection = null;
    years = yearsRow = name = nameRow = share = notice = held = clear = liveHint = error = save = null;
    outfitRow = ctrl = draftLook = null;
    previousFocus?.focus?.();
    previousFocus = null;
  }
  function open(reason = 'first') {
    if (disposed || root || !['first','panel'].includes(reason)) return;
    previousFocus = doc.activeElement;
    root = make('div', doc.body);
    Object.assign(root.style, {position:'fixed',inset:'0',zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'rgba(0,0,0,0.55)'});
    const dialog = make('section', root);
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    Object.assign(dialog.style, {width:'min(100%, 351px)',maxHeight:'calc(100dvh - 24px)',overflowY:'auto',overscrollBehavior:'contain',scrollPaddingBlock:'8px',boxSizing:'border-box',padding:'16px',borderRadius:'12px',background:'#fffdf5',color:'#243531',font:'16px system-ui, sans-serif'});
    const title = make('h2', dialog, 'picker.title');
    title.id = 'nq-role-title';
    dialog.setAttribute('aria-labelledby', title.id);
    title.style.margin = '0 0 8px';
    make('p', dialog, 'picker.help').style.margin = '0 0 12px';
    for (const role of ['student','alumni','guest']) {
      const button = make('button', dialog, 'roles.' + role);
      button.setAttribute('data-role', role);
      setupToggle(button, false);
      listen(button, 'click', () => choose(role));
      buttons.push(button);
    }
    outfitRow = make('div', dialog);
    outfitRow.hidden = true;
    nameRow=make('div',dialog);
    const nameCaption=make('label',nameRow,'picker.name');
    name=make('input',nameRow);name.id='nq-role-name';nameCaption.setAttribute('for',name.id);
    name.setAttribute('data-field','name');name.type='text';name.autocomplete='off';name.autocapitalize='words';name.spellcheck=false;name.maxLength=60;
    Object.assign(nameCaption.style,{display:'block',margin:'12px 0 4px',fontWeight:'600'});
    Object.assign(name.style,{display:'block',width:'100%',minHeight:'44px',boxSizing:'border-box',font:'inherit',padding:'0 10px',border:'2px solid #1f6f5f',borderRadius:'8px',background:'#fffdf5',color:'#243531'});
    // FB-NQID: right under the name it speaks about, so it is seen without scrolling the sheet.
    held=make('p',nameRow,'picker.pending');held.setAttribute('data-nq-pending','');held.hidden=true;
    Object.assign(held.style,{display:'none',margin:'6px 0 0',padding:'8px 10px',borderRadius:'8px',background:'#eef3ea',color:'#243531'});
    yearsRow = make('div', dialog);
    const caption = make('label', yearsRow, 'picker.years');
    years = make('input', yearsRow);
    years.id = 'nq-role-years';
    years.setAttribute('data-field','year');
    caption.setAttribute('for', years.id);
    years.type = 'text';
    years.inputMode = 'numeric';
    years.maxLength = 9;
    years.autocomplete = 'off';
    caption.style.cssText = 'display:block;margin:12px 0 4px;font-weight:600';
    Object.assign(years.style, {display:'block',width:'100%',minHeight:'44px',boxSizing:'border-box',font:'inherit',padding:'0 10px',border:'2px solid #1f6f5f',borderRadius:'8px',background:'#fffdf5',color:'#243531'});
    const hint = make('p', yearsRow, 'picker.yearsHelp');
    hint.style.margin = '4px 0 8px';
    hint.id = 'nq-role-years-help';
    liveHint=make('p',yearsRow);liveHint.setAttribute('data-year-hint','');liveHint.setAttribute('aria-live','polite');liveHint.style.margin='4px 0 8px';
    share=make('button',dialog,'picker.share');share.type='button';share.setAttribute('data-field','share');
    Object.assign(share.style,{display:'block',width:'100%',minHeight:'44px',font:'inherit',border:'2px solid #1f6f5f',borderRadius:'8px',background:'#fffdf5',color:'#243531',cursor:'pointer'});
    const syncShare=()=>{share.setAttribute('aria-pressed',shareOn?'true':'false');styleRole(share,shareOn);};
    listen(share,'click',()=>{shareOn=!shareOn;syncShare();updateHeld();});
    notice=make('p',dialog,'picker.selfDeclared');
    error = make('p', dialog);
    error.id = 'nq-role-error';
    error.setAttribute('role', 'alert');
    error.style.color = '#9b2525';
    error.hidden = true;
    years.setAttribute('aria-describedby', hint.id + ' ' + error.id);
    name.setAttribute('aria-describedby',error.id);
    listen(years, 'input', () => { error.hidden = true; years.setAttribute('aria-invalid','false');updateHint(); });
    listen(name,'input',()=>{error.hidden=true;name.setAttribute('aria-invalid','false');updateHeld();});
    clear=make('button',dialog,'picker.clear');clear.type='button';clear.setAttribute('data-action','clear');
    Object.assign(clear.style,{width:'100%',minHeight:'44px',font:'inherit',border:'2px solid #1f6f5f',borderRadius:'8px',background:'#fffdf5',color:'#243531',cursor:'pointer'});
    clear.hidden=!(identity.get()?.name??identity.draft?.()?.name);
    listen(clear,'click',()=>{identity.clear();name.value='';years.value='';shareOn=true;syncShare();updateHint();updateHeld();clear.hidden=true;label(error,'picker.cleared');error.hidden=false;focusText(name);});
    const actions = make('div', dialog);
    Object.assign(actions.style, {display:'flex',gap:'8px',marginTop:'8px'});
    save = make('button', actions, 'picker.save');
    save.type = 'button';
    save.setAttribute('data-action', 'save');
    save.disabled = true;
    Object.assign(save.style, {flex:'1',minHeight:'44px',font:'inherit',fontWeight:'600',border:'2px solid #1f6f5f',borderRadius:'10px',background:'#1f6f5f',color:'#fffdf5',cursor:'pointer',outline:'none'});
    const syncSave = () => { save.style.opacity = save.disabled ? '0.6' : '1'; };
    syncSave();
    listen(save, 'focus', () => { save.style.boxShadow = '0 0 0 3px #e0a21b'; });
    listen(save, 'blur', () => { save.style.boxShadow = 'none'; });
    listen(save, 'click', () => {
      if (!selection) return;
      const result = identity.set({role:selection,name:name.value,khoa:selection==='guest'?undefined:cohort(),...(selection==='alumni'?{share:shareOn}:{})});
      if (!result.ok) {
        const code=Object.hasOwn(ROLES.errors,result.code)?result.code:'format';
        const vars=code==='range'?{founded:rules.founded}:code==='length'?{span:rules.gradeSpan}:code==='too_old'?{minStart:new Date(now()+7*3600000).getUTCFullYear()-rules.maxAgeYears}:{};
        setUiText(error,uiFormat(contentText(ROLES,'errors.'+code,language('errors.'+code)),vars));
        error.hidden = false;
        const field=code.startsWith('name_')?name:years;
        field.setAttribute('aria-invalid','true');focusText(field);
        return;
      }
      if (ctrl && draftLook && lookOptions(selection).includes(draftLook)) {
        ctrl.setLook(draftLook === 'hs' && gender === 'female' && draftBow ? 'hs_bow' : draftLook);
      }
      const record = identity.get();
      if(record?.name)name.value=record.name;
      close();
      onDone(record);
    });
    const exit = make('button', actions, 'picker.close');
    exit.type = 'button';
    exit.setAttribute('data-action','close');
    Object.assign(exit.style, {minHeight:'44px',padding:'0 16px',font:'inherit',fontWeight:'600',border:'2px solid #1f6f5f',borderRadius:'10px',background:'#fffdf5',color:'#243531',cursor:'pointer',outline:'none'});
    listen(exit, 'focus', () => { exit.style.boxShadow = '0 0 0 3px #e0a21b'; });
    listen(exit, 'blur', () => { exit.style.boxShadow = 'none'; });
    listen(exit,'click',close);
    listen(doc,'keydown',event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation?.(); close(); return; }
      if (event.key !== 'Tab') return;
      const focusable = [...buttons, ...outfitButtons, ...(nameRow.hidden?[]:[name]), ...(yearsRow.hidden ? [] : [years]),...(!share.hidden?[share]:[]),...(!clear.hidden?[clear]:[]), ...(!save.disabled ? [save] : []), exit];
      const index = focusable.indexOf(doc.activeElement);
      if (index < 0 || (event.shiftKey && index === 0) || (!event.shiftKey && index === focusable.length - 1)) {
        event.preventDefault();
        focusable[event.shiftKey ? focusable.length - 1 : 0].focus();
      }
    });
    const record = identity.get();
    const draft=record??identity.draft?.();
    name.value=draft?.name??'';years.value = draft?.khoa ?? '';shareOn=record?.share??true;syncShare();
    // An undecided picker initially shows only the three roles.
    yearsRow.hidden = !record || record.role === 'guest';
    years.hidden = yearsRow.hidden;
    nameRow.hidden=name.hidden=notice.hidden=!record||record.role==='guest';share.hidden=record?.role!=='alumni';
    share.style.display=record?.role==='alumni'?'block':'none';
    if (record) choose(record.role);
    (buttons.find(button => button.getAttribute('data-role') === record?.role) ?? buttons[0]).focus();
  }
  function dispose() { close(); disposed = true; }
  return {open, close, dispose, isOpen: () => root !== null};
}
