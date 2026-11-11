// D4 concept wording is ported from the owner's trial builder; no reference-code import.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sourceLooks from '../../content/v2/npc_looks.json' with {type:'json'};
import {BANNED} from '../ai/oa_image.mjs';
import {guardText} from '../ai/ds_min.mjs';
import {BRAND_COLORS} from '../../js/shared/roleplay.js';

// JSON modules share a mutable cache with callers; keep trusted metadata private.
const looks=structuredClone(sourceLooks);

const OPEN = 'Original character turnaround sheet for a semi-realistic stylized 3D game, full body, three views side by side on one sheet: front, three-quarter, back, consistent design across the three views.';
const POSE = 'Pose: relaxed A-pose in every view, arms angled down about 35 degrees away from the body with clear gaps between the arms and the torso and between the legs, feet slightly apart; both hands empty and open with relaxed fingers, holding nothing; bare head with no hat or head covering.';
const ENV = 'Plain warm-paper background, soft even studio light, natural proportions, Vietnamese adult.';
const NEG = 'No text, no letters, no numbers, no captions, no labels, no colour swatches, no logos, no badges, no insignia, no emblems, no printed graphics, no props, no accessories in the hands; an original person who does not resemble any real person or celebrity.';
const HEAD = /(?:\b(?:hat|cap|helmet|beret|headscarf|conical|non la|bandana|hood|hard ?hat)\b|(?<![\p{L}\p{N}_])mũ(?![\p{L}\p{N}_]))/iu;
const PROP = /\b(?:holding|carrying|carries|in hand|phone|umbrella|basket|tray|tool|clipboard|pestle|ladle|folder|chart|bouquet|guitar|rod|map)\b/i;
const WORD = /\b(?:uniforms?|badges?|logos?|brands?|celebrit(?:y|ies)|artists?|games?|insignia|emblems?|police|military|army|navy officer|captain)\b/i;
const CNAME = {'c-phuong':'poppy red','c-hivis-lime':'high-visibility lime','c-hivis-orange':'high-visibility orange','c-black-soft':'soft black','c-brown-earth':'earth brown','c-brown-dark':'dark brown','c-grey-ash':'ash grey','c-grey-slate':'slate grey','c-white-pure':'pure white','c-denim-light':'light denim blue','c-purple-deep':'deep purple','c-skyblue':'pale sky blue','c-denim':'denim blue','c-rose':'dusty rose','c-sun':'warm gold'};
const BUILD = {S:'slim build',M:'average build',H:'full-figured, heavier-set build',A:'lean, wiry and strong build'};
const SKIN = {SK1:'light warm',SK2:'light neutral',SK3:'medium neutral',SK4:'light tan',SK5:'tanned',SK6:'deep tan'};
const HC = {HC1:'jet black',HC2:'dark brown-black',HC3:'chestnut brown',HC4:'dyed reddish brown',HC5:'salt-and-pepper grey',HC6:'silver-white',HC7:'dyed golden brown'};
const AGE = {Y:'smooth youthful skin',A:'fine smile lines at the eyes',M:'visible forehead lines and nasolabial folds, clearly middle-aged',E:'deep wrinkles, light age spots, sagging jowls, clearly elderly'};
const FH = {FH0:'clean-shaven',FH1:'short stubble beard',FH2:'a neat moustache',FH3:'a thin grey goatee',FH4:'a full short grey beard and moustache'};
const MK = {MK0:'',MK1:'light freckles across the cheeks',MK2:'a small mole on the left cheek',MK3:'a small mole on the right side of the chin',MK4:'sun-flushed cheeks and nose'};
const PT = {PT0:'plain fabric',PT1:'a narrow two-colour stripe pattern',PT2:'a small two-colour check pattern',PT3:'a small subtle floral print',PT4:'a subtle geometric weave',PT6:'a soft melange heathered fabric'};
const HAIR = {
  HM01:'a very short buzz cut', HM02:'short hair with a side part', HM03:'short hair brushed upward', HM04:'a short crop with a straight fringe above the brows',
  HM05:'shoulder-length hair tied in a short low ponytail', HM06:'short tight curls', HM07:'a balding crown with short sides', HM08:'a mostly bald scalp with a thin side and back fringe',
  HM09:'short hair slicked back', HM10:'a shaggy student mop with the fringe to the brows', HM11:'closely shaved hair with fine stubble', HM12:'jaw-length hair tied back in a short ponytail',
  HF01:'long straight hair tied into a low bun', HF02:'a high ponytail tied short behind the head', HF03:'hair pulled back into a neat low bun at the nape', HF04:'hair tied into a neat high bun',
  HF05:'a chin-length bob with a side part', HF06:'a short pixie cut', HF07:'braided hair tied into a low bun', HF08:'long wavy hair tied into a low bun',
  HF09:'hair twisted up at the back of the head and held with a plain claw clip', HF10:'shoulder-length curled hair tied into a short low ponytail', HF11:'hair tied into a small neat bun',
  HF12:'half-up hair with all remaining shoulder-length hair tied into a short ponytail behind the shoulders, neck visible', HF13:'a short tightly curled perm', HF14:'a low ponytail at the nape, kept behind the back',
};
const FOOT = {F01:'moulded foam sandals',F02:'strap sandals with a heel strap',F03:'knee-height rubber boots',F04:r=>r.sex==='M'?'plain leather derby shoes':'plain leather shoes with a low block heel',F05:'low canvas shoes',F06:'ankle-height safety boots',F07:'plain single-colour trainers with white soles',F08:'thin-strap flip-flops',F09:r=>r.sex==='F'?'flat ballet shoes':'slip-on loafers'};

function textErrors(text) {
  const errors=[];
  if(BANNED.test(text))errors.push('BANNED');
  try {guardText(text,'npcm prompt');}catch{errors.push('guardText: secret-like text');}
  for(const [re,label] of [[HEAD,'headwear'],[PROP,'prop'],[WORD,'word']])if(re.test(text))errors.push(label);
  return errors;
}

function garment(r,c) {
  const top=c(r.palette.top),bot=c(r.palette.bottom),trim=c(r.palette.trim),pt=PT[r.pattern];
  if(!pt)throw Error('Unknown D4 pattern');
  switch(r.garment) {
    case 'G01':return `a ${top} crew-neck short-sleeve cotton tee (${pt}) and straight ${bot} trousers`;
    case 'G02':return `a ${top} crew-neck cotton tee (${pt}) and ${bot} knee-length shorts with ${trim} seams`;
    case 'G03':return `a ${top} short-sleeve collared button shirt (${pt}) tucked into ${bot} slacks with a ${trim} belt`;
    case 'G04':return `a ${top} long-sleeve button shirt (${pt}) with sleeves rolled to mid-forearm, untucked, ${bot} slacks, ${trim} buttons`;
    case 'G05':return `a ${top} short-sleeve polo shirt with a two-button placket (${pt}), ${trim} ribbed collar and cuffs, and ${bot} chino trousers`;
    case 'G06':return r.sex==='F'?`a traditional Vietnamese ba ba blouse in ${top} (${pt}) with long sleeves, five ${trim} buttons, side slits and hem at upper thigh, with loose wide straight ${bot} trousers`:`a collarless short-sleeve ${top} cotton shirt (${pt}) with loose ${bot} trousers`;
    case 'G07':return `a ${top} zip-up windbreaker jacket with a stand collar and two pockets (${pt}), ${trim} zip and cuffs, and ${bot} trousers`;
    case 'G08':return `a ${top} two-piece workwear set: long-sleeve work jacket with four box pockets and ${bot} cargo trousers with knee pads, thin ${trim} reflective bands at the cuffs and shins`;
    case 'G09':return r.variant==='tied'?`a ${top} coverall tied at the waist over a ${trim} cotton tee, with ${bot} straight trouser legs`:`a ${top} long-sleeve one-piece coverall with ${trim} front zip and ${bot} trouser legs`;
    case 'G10':return `a ${top} short sports top and ${bot} above-knee running shorts with ${trim} side panels`;
    case 'G11':return `a ${top} zip track jacket and ${bot} ankle-cuffed track trousers with two ${trim} side bands`;
    case 'G12':return `a ${top} button cardigan over a shirt with ${trim} collar and cuffs and ${bot} trousers`;
    case 'G13':return `a Vietnamese ao dai tunic in ${top} with a mandarin collar edged in ${trim}, long sleeves, front and back panels to mid-calf with side slits from the waist, over ${bot} silk trousers reaching the floor`;
    case 'G14':return r.sex==='F'?`a ${top} short-sleeve blouse with ${trim} edging and a ${bot} below-knee pencil skirt`:`a ${top} waistcoat over a ${trim} shirt and ${bot} slacks`;
    case 'G15':return `a ${top} short-sleeve shift dress reaching below the knee, with ${pt} in ${trim} on the coloured fabric`;
    case 'G16':return `a ${top} thin sweatshirt with its attached fabric folded flat on the back, ${trim} drawstrings and ${bot} denim trousers`;
    case 'G17':return `a ${top} double-breasted cook jacket with three-quarter sleeves, eight ${trim} buttons and piping, and ${bot} trousers`;
    case 'G18':return `${top} dungarees over a ${trim} short-sleeve tee, straight ${bot} trouser legs and small steel buckles`;
    default:throw Error('Unknown D4 garment '+r.garment);
  }
}

function overlay(o,c) {
  const colour=c(o.colour);
  const words={O01:`a long ${colour} bib apron with neck strap and waist ties`,O02:`a short ${colour} waist apron with one pocket`,O03:`a glossy ${colour} rubber bib apron to mid-shin`,O04:`a ${colour} high-visibility safety vest with two plain horizontal reflective bands`,O05:`a ${colour} foam-block life jacket with two buckles`,O06:`a ${colour} leather welding apron and forearm sleeves`,O08:`${colour} sun sleeves from wrist to upper arm`,O09:`a light ${colour} scarf looped around the neck with ends to the chest`,O10:`a long ${colour} sun jacket with its attached fabric folded down on the back`,O11:`a ${colour} vest with eight pockets`,O12:`${colour} cloth work gloves`,O13:`long ${colour} rubber gloves to the elbows`,O16:`a ${colour} lifting belt around the waist`,O17:`a small ${colour} crossbody bag on a strap`,O18:`a ${colour} backpack worn on both shoulders`,O19:`a plain ${colour} box backpack with a single narrow band`,O20:`a plain ${colour} lanyard cord around the neck with a blank unprinted card`,O21:`a small ${colour} waist pouch on a belt`,O22:`a ${colour} belt with three empty pouches and an empty loop`,O23:`a small ${colour} towel draped on the right shoulder`,O24:`a large ${colour} leather satchel worn on a shoulder strap`,O25:`a plain ${colour} measuring tape draped around the neck`,O26:`a small ${colour} bag suspended from the forearm`};
  if(!words[o.id])throw Error('Unknown D4 overlay '+o.id);
  return words[o.id];
}

export function buildConceptPrompt(row,kit) {
  if(!row||!kit||!Number.isInteger(row.age)||row.age<18||!Number.isFinite(row.heightM)||row.heightM<=0||!['F','M'].includes(row.sex)||!BUILD[row.build]||!AGE[row.band])throw Error('Invalid D4 row');
  // Canonical signatures contain omitted accessories. Only that exact source text
  // is trusted as metadata; changed or newly supplied signatures must be checked.
  const original=looks.npcs.find(r=>r.n===row.n&&r.id===row.id);
  if(row.signature!==original?.signature){const errors=textErrors(String(row.signature??''));if(errors.length)throw Error('signature: '+errors.join(', '));}
  guardText(JSON.stringify(row),'npcm row');
  const face=kit.faces?.find(f=>f.id===row.face),hair=kit.hair?.find(h=>h.id===row.hair);
  if(!face||!hair||!HAIR[row.hair]||!HC[row.hairColour]||!SKIN[row.skin]||!FH[row.facialHair])throw Error('Unknown D4 face/hair/skin');
  const tokens=new Map();
  const c=token=>{const hex=kit.cloth?.[token]?.[0];if(!/^#[\da-f]{6}$/i.test(hex))throw Error('Unknown D4 colour '+token);tokens.set(token,hex.toUpperCase());return `${CNAME[token]??token.replace(/^c-/,'').replaceAll('-',' ')} (${hex.toUpperCase()})`;};
  const who=`A ${row.age}-year-old Vietnamese ${row.sex==='F'?'woman':'man'}, about ${row.heightM.toFixed(2)} m tall, ${BUILD[row.build]}${row.band==='E'?', slightly stooped elderly posture':''}.`;
  const faceText=`Face: ${face.desc}; ${AGE[row.band]}${row.sex==='M'?'; '+FH[row.facialHair]:''}${MK[face.mark]?'; '+MK[face.mark]:''}; ${SKIN[row.skin]} skin tone.`;
  const hairText=`Hair: ${HAIR[row.hair]}, ${HC[row.hairColour]}${['HC5','HC6'].includes(row.hairColour)?' with matching grey brows':''}.`;
  const clothes=garment(row,c),overlays=(row.overlays??[]).map(o=>overlay(o,c));
  const foot=FOOT[row.foot?.id];if(!foot)throw Error('Unknown D4 footwear');
  const footwear=`${typeof foot==='function'?foot(row):foot} in ${c(row.foot.colour)}`;
  const description=[who,faceText,hairText,`Outfit: ${clothes}${overlays.length?'; with '+overlays.join(' and '):''}; ${footwear}. Everyday Vietnamese clothing.`].join(' ').replace(/\ba ([aeiou])/g,'an $1');
  const result={prompt:[OPEN,description,POSE,ENV,NEG].join(' '),description,omitted:{head:row.head?.id??row.head??null,prop:row.prop??null,prop2:row.prop2??null,...(row.faceAcc?{faceAcc:row.faceAcc.id??row.faceAcc}:{})},tokens:[...tokens].map(([token,hex])=>({token,hex}))};
  const checked=checkPrompt(result);if(!checked.ok)throw Error(checked.errors.join(', '));
  return result;
}

export function checkPrompt(result) {
  const errors=[];
  if(!result||typeof result.prompt!=='string'||typeof result.description!=='string')return {ok:false,errors:['structure']};
  const {prompt,description}=result;
  const serialized=JSON.stringify(result);
  if(BANNED.test(serialized))errors.push('BANNED');
  try{guardText(JSON.stringify(result),'npcm prompt');}catch{errors.push('guardText: secret-like text');}
  if(prompt!==[OPEN,description,POSE,ENV,NEG].join(' ')||description.length<100)errors.push('structure');
  errors.push(...textErrors(description));
  for(const phrase of ['A-pose','clear gaps between the arms and the torso and between the legs','hands empty and open','bare head','front, three-quarter, back','warm-paper background','No text','no logos','no badges','no insignia','does not resemble any real person'])if(!prompt.includes(phrase))errors.push('missing:'+phrase);
  for(const hex of serialized.match(/#[\da-f]{6}\b/gi)??[]){const v=parseInt(hex.slice(1),16),rgb=[v>>16,(v>>8)&255,v&255];for(const b of BRAND_COLORS){const q=[b>>16,(b>>8)&255,b&255];if(Math.hypot(...rgb.map((x,i)=>x-q[i]))<48)errors.push('brandColour:'+hex);}}
  return {ok:errors.length===0,errors:[...new Set(errors)]};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    const args=process.argv.slice(2);if(args.length!==4||args[0]!=='--rows'||args[2]!=='--out'||!/^\d+(,\d+)*$/.test(args[1]))throw Error('Usage: prompt.mjs --rows n,... --out file.json');
    const kit=JSON.parse(fs.readFileSync(new URL('../../content/v2/look_kit.json',import.meta.url)));
    const output=args[1].split(',').map(Number).map(n=>{try{const r=looks.npcs.find(r=>r.n===n);if(!r)throw Error('Unknown D4 row');const p=buildConceptPrompt(r,kit);return {n,prompt:p.prompt,omitted:p.omitted,check:checkPrompt(p)};}catch(e){return {n,prompt:null,omitted:null,check:{ok:false,errors:[e.message]}};}});
    fs.writeFileSync(args[3],JSON.stringify(output,null,2)+'\n');
    process.exitCode=output.some(p=>!p.check.ok)?1:0;
    console.log(JSON.stringify(output.map(({n,check})=>({n,...check}))));
  }catch(e){console.error(e.message);process.exitCode=1;}
}
