import {v2Requested} from './flag.js';
import {qaAllowed} from '../qagate.js';

// Resolve only when called. Importing the binding never reads location, storage
// or the network, and capability negotiation never probes an optional route.
export function v2BindingEnabled(game={}){
  const options=game?.v2;
  return (options?.getV2Enabled?.()??options?.enabled?.()??
    (options?.buildFlag===true||v2Requested(options?.search??globalThis.location?.search??'')))===true;
}
export function v2Binding(game={}){
  const search=game?.v2?.search??globalThis.location?.search??'';
  const params=new URLSearchParams(search);
  const declared=game?.net?.cfg?.v2===true||
    (params.get('qa')==='1'&&params.get('v2server')==='1'&&qaAllowed());
  const account=game?.net?.online===true?game.net.economyAccountId?.():null;
  return Object.freeze(v2BindingEnabled(game)&&declared&&account!=null?
    {kind:'server',account}:{kind:'device',account:'solo'});
}
export function v2Online(game={}){
  return v2BindingEnabled(game)?v2Binding(game).kind==='server':!!game?.net?.online;
}
export function v2Account(game={}){
  return v2BindingEnabled(game)?v2Binding(game).account:
    game?.net?.online?game.net.economyAccountId?.()??null:'solo';
}

const deviceNpcAccounts=new WeakMap();
// Existing local NPC receipts use the device character's id. Preserve that
// storage namespace once, independently of later guest/account HUD changes.
export function v2NpcAccount(game={}){
  const previous=deviceNpcAccounts.get(game);
  if(previous&&game.net?.online===true&&v2BindingEnabled(game))previous.joined=true;
  if(v2Online(game))return v2Account(game);
  const local=()=>game.net?.hudIdentity?.().playerId??'solo';
  if(!v2BindingEnabled(game))return local();
  let device=deviceNpcAccounts.get(game);
  if(!device){device={account:local(),joined:false};deviceNpcAccounts.set(game,device);}
  // An explicit local character change still retires its NPC receipt lease.
  // Once networking joins, HUD sign-in/out is unrelated to the device save.
  if(game.net?.online===true)device.joined=true;
  if(!device.joined)device.account=local();
  return device.account;
}
