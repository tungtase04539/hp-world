import {freezeData} from '../shared/v2/econ.js';
const neutral={legL:[0,0,0],legR:[0,0,0],shinL:[0,0,0],shinR:[0,0,0],torso:[0,0,0],armL:[0,0,.12],armR:[0,0,-.12],head:[0,0,0]};
const key=(t,bones)=>({t,bones:{...neutral,...bones}});
// tickEmote blends for 150 ms. Compensate at +80 ms, then recover gently.
const contact=bones=>Object.fromEntries(Object.entries(bones).map(([k,a])=>[k,a.map(v=>v*1.875)]));
const kick=(duration,bones)=>({loop:false,contactMs:80,keys:[key(0,{}),key(.04,Object.fromEntries(Object.entries(bones).map(([k,a])=>[k,a.map(v=>v*.35)]))),key(.08,contact(bones)),key(.096,Object.fromEntries(Object.entries(bones).map(([k,a])=>[k,a.map(v=>v*.85)]))),key(.16,Object.fromEntries(Object.entries(bones).map(([k,a])=>[k,a.map(v=>v*.45)]))),key(duration,{})]});
export const SHUTTLE_CLIPS=freezeData({
 stance:{loop:true,keys:[key(0,{legL:[-.08,0,0],legR:[-.08,0,0],shinL:[.16,0,0],shinR:[.16,0,0]}),key(.5,{legL:[-.15,0,0],legR:[-.15,0,0],shinL:[.3,0,0],shinR:[.3,0,0]}),key(1,{legL:[-.08,0,0],legR:[-.08,0,0],shinL:[.16,0,0],shinR:[.16,0,0]})]},
 inside:kick(.35,{legR:[-.8,-.25,.25],shinR:[.5,0,0],torso:[.06,0,-.08],armL:[0,0,.55],armR:[0,0,-.45]}),
 outside:kick(.35,{legR:[-.6,.38,-.38],shinR:[.38,0,0],torso:[.04,0,.12],armL:[0,0,.65],armR:[0,0,-.4]}),
 thigh:kick(.4,{legR:[-1.1,0,0],shinR:[1.35,0,0],torso:[-.06,0,0],armL:[-.1,0,.5],armR:[-.1,0,-.5]}),
 heel:kick(.45,{legR:[.55,.2,-.1],shinR:[1.1,0,0],torso:[.12,-.22,0],armL:[0,.1,.65],armR:[0,0,-.35]}),
 high:kick(.4,{legR:[-1.05,0,.12],shinR:[.24,0,0],torso:[-.14,0,0],armL:[0,0,.7],armR:[0,0,-.6]}),
 smash:kick(.6,{legR:[-1.2,0,-.12],shinR:[.2,0,0],torso:[.25,.12,0],armL:[.2,0,1],armR:[.2,0,-.8]}),
 miss:{loop:false,keys:[key(0,{}),key(.22,{head:[.38,0,0],torso:[.12,0,0],armL:[0,0,.06],armR:[0,0,-.06]}),key(.45,{head:[.3,0,0]}),key(.6,{})]},
 celebrate:{loop:false,keys:[key(0,{}),key(.2,{armR:[-1.15,0,-.3],foreR:[-1.1,0,0],head:[-.1,0,0]}),key(.55,{armR:[-1,0,-.25],foreR:[-1.1,0,0]}),key(.8,{})]},
});
export function shuttleClip(kind,tier=3) {return SHUTTLE_CLIPS[kind]||SHUTTLE_CLIPS.inside;}
export function shuttleJump(kind,ageMs,tier) {if(kind!=='smash'||tier<2)return 0;const p=Math.max(0,Math.min(1,ageMs/300));return .26*4*p*(1-p);}
