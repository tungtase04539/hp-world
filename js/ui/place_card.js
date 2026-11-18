// LMSIGN1: a reader using the game's modal registry and UI3 theme tokens.
import COPY from '../../content/places/info.json' with { type: 'json' };
import { contentTable, contentText, setUiText } from '../shared/ui_text.js';
import { lang, onLangChange } from '../i18n.js';
import { focusText } from './soft_focus.js';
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
    const title=doc.createElement('h2');title.id='placeCardTitle';setUiText(title,contentText(copy,['places',current,'name'],lang));body.append(title);
    const what=doc.createElement('p');setUiText(what,contentText(copy,['places',current,'what'],lang));body.append(what);
    if(entry.facts.length){const list=doc.createElement('ul');for(let i=0;i<entry.facts.length;i++){const item=doc.createElement('li');setUiText(item,contentText(copy,['places',current,'facts',i],lang));list.append(item);}body.append(list);}
    if(entry.game){const heading=doc.createElement('h3'),p=doc.createElement('p');setUiText(heading,contentText(copy,'ui.game',lang));setUiText(p,contentText(copy,['places',current,'game'],lang));body.append(heading,p);}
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
