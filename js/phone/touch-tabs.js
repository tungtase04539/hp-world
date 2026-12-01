// Source routes matter here: several legacy entries share a single controller.
export const TOUCH_TABS = Object.freeze([
  {id:'map', title:{vi:'Bản đồ',en:'Map'}, icon:'map', apps:['maps']},
  {id:'quest', title:{vi:'Nhiệm vụ',en:'Quests'}, icon:'flag', apps:['quests','resident-guide','tour-stamps','street_news','jobs4','so']},
  {id:'contact', title:{vi:'Liên lạc',en:'Contacts'}, icon:'messages', apps:['contacts','messages','friends','club','calls','groups','chat','npc-contacts']},
  {id:'more', title:{vi:'Thêm',en:'More'}, icon:'grid', apps:['wallet','wheel','garage','wardrobe','home','quan','activities','photo','talents','guide','feedback','settings','shop4','fleet','house','album','rep','origin']},
]);
const primary=new Map(TOUCH_TABS.flatMap(tab=>tab.apps.map(id=>[id,tab.id])));
const aliases={map:'maps',story:'quests','story-messages':'messages',community:'friends','resident-social':'friends','thu-vui':'activities',wheel:'wallet',garage:'wallet'};
export function touchTabFor(id) {return primary.get(aliases[id]||id)||'more';}

// Only route descriptions survive a tab switch. The registry still owns the
// single live app, its back handler and its async unmount/disposal boundary.
export function createTouchNavigation() {
  const stacks=new Map(TOUCH_TABS.map(({id})=>[id,[]]));
  let tab='map';
  const current=()=>stacks.get(tab).at(-1);
  return {
    get tab(){return tab;},get current(){return current();},
    visit(id,params={}){
      tab=touchTabFor(id);
      const stack=stacks.get(tab),entry={id,params:{...params}};
      if(current()?.id===id)stack[stack.length-1]=entry;
      else stack.push(entry);
    },
    select(id){
      if(!stacks.has(id))return current();
      if(tab===id)stacks.get(id).length=0;
      tab=id;return current();
    },
    back(){stacks.get(tab).pop();return current();},
    reset(){for(const stack of stacks.values())stack.length=0;tab='map';},
  };
}

// One same-document entry covers both native Back and the browser edge gesture.
// On an app-internal Back the entry is rearmed; an explicit close removes it.
export function bindTouchHistory(win,isOpen,back) {
  const history=win.history,marker='phocangPhone';
  let armed=false,retiring=false;
  function sync(){
    if(!history||retiring)return;
    if(isOpen()&&!armed){
      if(!history.state?.[marker])history.pushState({...history.state,[marker]:true},'');
      armed=true;
    }else if(!isOpen()&&armed){
      armed=false;
      if(history.state?.[marker]){retiring=true;history.back();}
    }
  }
  win.addEventListener('popstate',()=>{
    if(retiring)retiring=false;
    else if(armed){armed=false;if(isOpen())back();}
    sync();
  });
  return sync;
}
