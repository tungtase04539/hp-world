import defaults from './thresholds.json' with {type:'json'};
const DIGITS=['không','một','hai','ba','bốn','năm','sáu','bảy','tám','chín'];
const SCALES=['','nghìn','triệu','tỷ','nghìn tỷ','triệu tỷ'];
export const withoutTone=s=>s.normalize('NFD').replace(/[\u0300\u0301\u0303\u0309\u0323]/g,'').normalize('NFC');
function three(n,full){const h=Math.floor(n/100),t=Math.floor(n/10)%10,u=n%10,a=[];if(h||full)a.push(DIGITS[h],'trăm');if(t===1)a.push('mười');else if(t>1)a.push(DIGITS[t],...(u?[]:['mươi']));else if(u&&(h||full))a.push('linh');if(u)a.push(u===1&&t>1?'mốt':u===5&&t>0?'lăm':DIGITS[u]);return a.join(' ');}
export function integerWords(token,thresholds=defaults){if(!/^\d+$/.test(token)||token.length>thresholds.normalization.integerMax.length||BigInt(token)>BigInt(thresholds.normalization.integerMax))return null;let n=BigInt(token);if(n===0n)return 'không';const groups=[];while(n){groups.push(Number(n%1000n));n/=1000n;}const a=[];for(let i=groups.length-1;i>=0;i--)if(groups[i])a.push(three(groups[i],i<groups.length-1&&groups[i]<100),SCALES[i]);return a.join(' ').replace(/\s+/g,' ').trim();}
function numericContext(words){const a=[...words];for(let i=0;i<a.length;i++){
  // Only grammatical numeric frames allow alternate units. Lexical năm/tư/mốt remain distinct.
  if(a[i]==='mươi'&&['hai','ba','bốn','năm','sáu','bảy','tám','chín'].includes(a[i-1])&&['mốt','một','tư','bốn','lăm','năm','hai','ba','sáu','bảy','tám','chín'].includes(a[i+1])){if(a[i+1]==='năm')a[i+1]='lăm';if(a[i+1]==='tư')a[i+1]='bốn';a.splice(i,1);i--;}
  if(['hai','ba','bốn','năm','sáu','bảy','tám','chín'].includes(a[i-1])&&['một','mốt','tư','lăm'].includes(a[i]))a[i]=({một:'mốt',mốt:'mốt',tư:'bốn',lăm:'lăm'})[a[i]];
  if(a[i-1]==='mười'&&a[i]==='năm')a[i]='lăm';
  if(a[i-1]==='mười'&&a[i]==='tư')a[i]='bốn';
  if(a[i-1]==='trăm'&&a[i]==='lẻ')a[i]='linh';
  if(['linh','lẻ'].includes(a[i-1])&&a[i-2]==='trăm'&&a[i]==='tư')a[i]='bốn';
}return a;}
export function normalizeText(text,{reference=false,nl_intentional=[],thresholds=defaults}={}){
  if(typeof text!=='string')throw TypeError('text must be string');let s=text.normalize('NFC').toLocaleLowerCase('vi');const tags=[],diagnostics=[];
  if(reference)s=s.replace(/\[([^\[\]]*)\]/gu,(tag,inner,offset)=>{tags.push({tag,tokens:inner.normalize('NFC').toLocaleLowerCase('vi').replace(/[\p{P}\p{S}]/gu,' ').trim().split(/\s+/u).filter(Boolean),offset,referenceBoundary:null});return ' '.repeat(tag.length);});
  // Digit-bearing ambiguous tokens survive punctuation stripping, with a diagnostic.
  const protectedTokens=[];
  s=s.replace(/(?:[+\-.,](?=\d))?[\p{L}\p{M}\p{N}]+(?:[.,:/_\-][\p{L}\p{M}\p{N}]+)*/gu,(token,offset)=>{
    if(!/\d/.test(token))return token;
    const grouped=/^\d{1,3}(?:\.\d{3})+$/.test(token),plain=/^\d+$/.test(token),digits=grouped?token.replaceAll('.',''):token;
    const words=(plain||grouped)&&!/^0\d/.test(digits)?integerWords(digits,thresholds):null;
    if(words!==null)return words;
    diagnostics.push({code:plain||grouped?'unsupported_integer':'ambiguous_numeric_token',token,offset});let key=`qzpreserved${'q'.repeat(protectedTokens.length+1)}zq`;while(s.includes(key)||protectedTokens.some(([k])=>k===key))key='q'+key;protectedTokens.push([key,token]);return key;
  });
  s=s.replace(/[\p{P}\p{S}]/gu,' ').replace(/\s+/gu,' ').trim();
  for(const [key,token] of protectedTokens)s=s.replace(key,token);
  const tokens=numericContext(s?s.split(' '):[]);s=tokens.join(' ');
  if(reference){for(const tag of tags){const before=text.normalize('NFC').slice(0,tag.offset).replace(/\[[^\[\]]*\]/gu,' ');tag.referenceBoundary=normalizeText(before,{reference:false,thresholds}).tokens.length;}}
  if(!Array.isArray(nl_intentional)||nl_intentional.some(w=>typeof w!=='string'||!tokens.includes(w.normalize('NFC').toLocaleLowerCase('vi'))))throw Error('nl_intentional words must occur exactly in reference');
  return {text:s,tokens,tags,diagnostics};
}
function onset(s){
  // gi + i represents a shared i: gì/gìa must retain the vowel; giếng retains iê.
  if(s.startsWith('ch'))return 'tr'+s.slice(2);
  if(s.startsWith('gi')){const rest=s.slice(2);if(!rest)return 'd'+s.slice(1);const first=withoutTone(rest[0]);return 'd'+(first==='ê'?'i':'')+rest;}
  if(s.startsWith('g')&&withoutTone(s[1]||'')==='i')return 'd'+s.slice(1);
  if(s.startsWith('r'))return 'd'+s.slice(1);
  if(s.startsWith('s'))return 'x'+s.slice(1);
  return s;
}
export function equivalent(a,b,nl=[]){if(a===b)return true;const particles={nhá:'nhé',nhể:'nhỉ'};if((particles[a]||a)===(particles[b]||b))return true;
  if(onset(a)===onset(b))return true;
  if(nl.includes(a)&&/^[nl]/u.test(a)&&/^[nl]/u.test(b)&&a.slice(1)===b.slice(1))return true;
  return false;
}
export function align(reference,hypothesis,isEqual=(a,b)=>a===b,{maxCells=defaults.normalization.alignmentMaxCells}={}){
  const n=reference.length,m=hypothesis.length;
  if((n+1)*(m+1)>maxCells)return {decidable:false,error:'alignment_limit',distance:null,ops:[]};
  // Suffix DP with a forward trace chooses the earliest matching reference pair
  // among equal-cost alignments. Repeated final syllables cannot pull a match
  // into appended speech merely because backtracking began at the end.
  const d=Array.from({length:n+1},()=>new Uint32Array(m+1));
  for(let i=0;i<=n;i++)d[i][m]=n-i;
  for(let j=0;j<=m;j++)d[n][j]=m-j;
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)
    d[i][j]=Math.min(d[i+1][j+1]+(isEqual(reference[i],hypothesis[j])?0:1),d[i+1][j]+1,d[i][j+1]+1);
  const ops=[];let i=0,j=0;
  while(i<n||j<m){
    if(i<n&&j<m&&d[i][j]===d[i+1][j+1]+(isEqual(reference[i],hypothesis[j])?0:1)){
      ops.push({op:isEqual(reference[i],hypothesis[j])?'equal':'substitute',refIndex:i,refEnd:i+1,hypIndex:j,reference:reference[i],transcript:hypothesis[j]});i++;j++;
    }else if(i<n&&d[i][j]===d[i+1][j]+1){
      ops.push({op:'delete',refIndex:i,refEnd:i+1,reference:reference[i],transcript:''});i++;
    }else{
      ops.push({op:'insert',refIndex:i,refEnd:i,hypIndex:j,reference:'',transcript:hypothesis[j]});j++;
    }
  }
  return {decidable:true,distance:d[0][0],ops};
}
function ratio(a,n){return n?a/n:a?1:0;}
function deviationSpans(ops,n){const bad=ops.filter(x=>x.op!=='equal'),result=[];for(const o of bad){let c;if(o.op==='delete')c=o.refIndex===0?'head_deletion':o.refEnd===n?'tail_deletion':'internal_deletion';else if(o.op==='insert')c=o.refIndex===0?'leading_insertion':o.refIndex===n?'trailing_insertion':'internal_insertion';else c=withoutTone(o.reference)===withoutTone(o.transcript)?'tone_only':'internal_substitution';result.push({class:c,refStart:o.refIndex,refEnd:o.refEnd,reference:o.reference,transcript:o.transcript});}
  // Consecutive edge deletions belong to the same span class, not transcript offsets.
  for(let i=0;i<result.length;i++){const r=result[i];if(r.class==='head_deletion'){let end=r.refEnd;for(let k=i+1;k<result.length&&result[k].class==='internal_deletion'&&result[k].refStart===end;k++){result[k].class='head_deletion';end=result[k].refEnd;}}}
  for(let i=result.length-1;i>=0;i--){const r=result[i];if(r.class==='tail_deletion'){let start=r.refStart;for(let k=i-1;k>=0&&result[k].class==='internal_deletion'&&result[k].refEnd===start;k--){result[k].class='tail_deletion';start=result[k].refStart;}}}return result;
}
export function scoreText(reference,transcript,{nl_intentional=[],thresholds=defaults}={}){
  const ref=normalizeText(reference,{reference:true,nl_intentional,thresholds}),hyp=normalizeText(transcript,{thresholds});
  const raw=align(ref.tokens,hyp.tokens,undefined,{maxCells:thresholds.normalization.alignmentMaxCells});
  const comparison=align(ref.tokens,hyp.tokens,(a,b)=>equivalent(a,b,nl_intentional),{maxCells:thresholds.normalization.alignmentMaxCells});
  const chars=[...ref.text.replaceAll(' ','')],hchars=[...hyp.text.replaceAll(' ','')];const cer=align(chars,hchars,undefined,{maxCells:thresholds.normalization.alignmentMaxCells}),toneless=align([...withoutTone(ref.text).replaceAll(' ','')],[...withoutTone(hyp.text).replaceAll(' ','')],undefined,{maxCells:thresholds.normalization.alignmentMaxCells});
  const deviations=comparison.decidable?deviationSpans(comparison.ops,ref.tokens.length):[];
  for(const tag of ref.tags){if(!tag.tokens.length)continue;for(let i=0;i<=hyp.tokens.length-tag.tokens.length;i++){if(tag.tokens.every((v,k)=>v===hyp.tokens[i+k])){const op=comparison.ops.find(x=>x.hypIndex===i);if(op&&op.op!=='equal')deviations.push({class:'spoken_tag',refStart:tag.referenceBoundary,refEnd:tag.referenceBoundary,tag:tag.tag,reference:'',transcript:tag.tokens.join(' ')});}}}
  return {status:!comparison.decidable?'NEEDS_LISTEN':deviations.length?'SOFT':'PASS',reference:ref,transcript:hyp,wer:comparison.decidable?ratio(comparison.distance,ref.tokens.length):null,rawWer:raw.decidable?ratio(raw.distance,ref.tokens.length):null,tonedCer:cer.decidable?ratio(cer.distance,chars.length):null,tonelessCer:toneless.decidable?ratio(toneless.distance,[...withoutTone(ref.text).replaceAll(' ','')].length):null,toneOnlySubstitutions:raw.ops.filter(o=>o.op==='substitute'&&withoutTone(o.reference)===withoutTone(o.transcript)).length,alignment:comparison,rawAlignment:raw,deviations};
}
export function textConsensus(primary,secondary){if(!primary?.alignment?.decidable||!secondary?.alignment?.decidable)return [];return primary.deviations.filter(a=>secondary.deviations.some(b=>a.class===b.class&&a.refStart===b.refStart&&a.refEnd===b.refEnd)).map(d=>({...d,evidence:'two-model-reference-span-consensus'}));}
