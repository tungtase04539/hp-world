// LMSIGN1: a reader using the game's modal registry and UI3 theme tokens.
import COPY from '../../content/places/info.json' with { type: 'json' };
import { contentTable, contentText, setUiText } from '../shared/ui_text.js';
import { lang, onLangChange } from '../i18n.js';
import { focusText } from './soft_focus.js';
import { drawPlaceSignBadge } from '../lm/place_sign_face.js'; // LMSIGN2
const copy = contentTable(COPY, 'content/places/info.json');

export function createPlaceCard(game, doc = document) {
  const dialog=doc.createElement('dialog'); dialog.className='place-card'; dialog.id='placeCard';
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','placeCardTitle');dialog.setAttribute('data-hud','');
  const closeButton=doc.createElement('button');closeButton.type='button';closeButton.className='place-card-close';
  const body=doc.createElement('article');body.className='place-card-body';dialog.append(closeButton,body);doc.body.append(dialog);
  let current=null, previous=null;
  const render=()=>{
    if(!current)return;
    const entry=copy.places[current];body.replaceChildren();
    setUiText(closeButton,contentText(copy,'ui.close',lang));
    // LMSIGN2: visual grouping only; every fact remains the existing card copy.
    const header=doc.createElement('header');header.className='place-card-header';
    const badge=doc.createElement('canvas');badge.className='place-card-badge';badge.width=96;badge.height=96;badge.setAttribute('aria-hidden','true');
    const badgeCtx=badge.getContext?.('2d');if(badgeCtx)drawPlaceSignBadge(badgeCtx,entry.kindIcon,96);
    const headingText=doc.createElement('div'),kind=doc.createElement('p');kind.className='place-card-kind';setUiText(kind,contentText(copy,['places',current,'kind'],lang));
    const title=doc.createElement('h2');title.id='placeCardTitle';setUiText(title,contentText(copy,['places',current,'name'],lang));headingText.append(kind,title);header.append(badge,headingText);body.append(header);
    const what=doc.createElement('p');what.className='place-card-what';setUiText(what,contentText(copy,['places',current,'what'],lang));body.append(what);
    if(entry.facts.length){const list=doc.createElement('ul');list.className='place-card-facts';for(let i=0;i<entry.facts.length;i++){const item=doc.createElement('li'),icon=doc.createElement('span'),text=doc.createElement('p');icon.className='place-card-fact-icon';icon.setAttribute('aria-hidden','true');setUiText(text,contentText(copy,['places',current,'facts',i],lang));item.append(icon,text);list.append(item);}body.append(list);}
    if(entry.game){const box=doc.createElement('section');box.className='place-card-game';const heading=doc.createElement('h3'),p=doc.createElement('p');setUiText(heading,contentText(copy,'ui.game',lang));setUiText(p,contentText(copy,['places',current,'game'],lang));box.append(heading,p);body.append(box);}
    dialog.lang=lang;
  };
  const close=()=>{if(!dialog.open)return;dialog.close();game.releaseKeys?.();focusText(previous,{preventScroll:true});previous=null;};
  closeButton.addEventListener('click',close);
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('keydown',event=>{if(event.key!=='Escape')event.stopPropagation();});
  const unregister=game.ui.registerModal({isOpen:()=>dialog.open,close,blocking:true});
  const offLang=onLangChange(render);
  return {dialog,close,isOpen:()=>dialog.open,open(id){if(!copy.places[id])return false;if(!dialog.open)previous=doc.activeElement;current=id;game.releaseKeys?.();render();if(!dialog.open)dialog.showModal();body.scrollTop=0;focusText(closeButton,{preventScroll:true});return true;},dispose(){close();unregister();offLang?.();dialog.remove();}};
}
