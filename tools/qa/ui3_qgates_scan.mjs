// Source inventory supplements actual browser text/cascade checks; legacy data
// mappings are reported separately and are not mistaken for visible emoji.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const out=path.resolve(process.argv[2]||'C:/Users/Admin/hp-world-work/phaseD/ui3/q-gates-r1/source-scan.json');
const base=process.argv[3]||'4fb24f502debfa02ff80b90a5749619c3bdc5269';
const files=execFileSync('git',['ls-files','-z','--','js','css','assets/ui3','index.html','terms.html','privacy.html','download.html','cam-nang'],{maxBuffer:16*1024**2}).toString().split('\0').filter(f=>/\.(?:js|css|svg|html)$/.test(f));
const report={base,head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),sourceEmoji:[],svgVietnamese:[],newCanvasOrSvgText:[],newEmoji:[],addedEmojiGlyphs:[]};
const emoji=/[\p{Emoji_Presentation}\uFE0F]/u,vietnamese=/[ĂăÂâĐđÊêÔôƠơƯư\u1EA0-\u1EF9]/u;
for(const file of files){
 const source=fs.readFileSync(file,'utf8');
 if(emoji.test(source)){
  let previous='';try{previous=execFileSync('git',['show',`${base}:${file}`],{encoding:'utf8',stdio:['ignore','pipe','ignore'],maxBuffer:8*1024**2});}catch{}
  const counts=text=>{const map=new Map();for(const glyph of text.match(/[\p{Emoji_Presentation}\uFE0F]/gu)||[])map.set(glyph,(map.get(glyph)||0)+1);return map;};
  const old=counts(previous);
  for(const [glyph,count]of counts(source))if(count>(old.get(glyph)||0))report.addedEmojiGlyphs.push({file,glyph,added:count-(old.get(glyph)||0)});
 }
 for(const [i,line]of source.split(/\r?\n/).entries())if(emoji.test(line))report.sourceEmoji.push({file,line:i+1,excerpt:line.trim().slice(0,220)});
 if(file.endsWith('.svg'))for(const match of source.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g))if(vietnamese.test(match[1]))report.svgVietnamese.push({file,text:match[1].slice(0,200)});
}
const diff=execFileSync('git',['diff','--no-ext-diff','--unified=0',base,'HEAD','--','js','assets/ui3','index.html','terms.html','privacy.html','download.html','cam-nang'],{encoding:'utf8',maxBuffer:32*1024**2});
let file='',line=0;
for(const row of diff.split('\n')){
 if(row.startsWith('+++ b/'))file=row.slice(6);
 else if(row.startsWith('@@'))line=Number(/\+(\d+)/.exec(row)?.[1]||0);
 else if(row.startsWith('+')&&!row.startsWith('+++')){
  const text=row.slice(1);
  if(emoji.test(text))report.newEmoji.push({file,line,excerpt:text.trim().slice(0,220)});
  if(/\b(?:fillText|strokeText)\s*\(|<text\b/.test(text))report.newCanvasOrSvgText.push({file,line,excerpt:text.trim().slice(0,300),containsVietnamese:vietnamese.test(text)});
  line++;
 }else if(!row.startsWith('-')&&!row.startsWith('\\'))line++;
}
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2));
console.log(JSON.stringify({files:files.length,sourceEmojiLines:report.sourceEmoji.length,changedLinesContainingEmoji:report.newEmoji.length,addedEmojiGlyphs:report.addedEmojiGlyphs.length,svgVietnamese:report.svgVietnamese.length,newCanvasOrSvgText:report.newCanvasOrSvgText.length}));
