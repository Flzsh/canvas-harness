'use strict';
// Multitask (the desk): the drawn controls of extension/desk-art.js. The drawings are SVG files kept beside this tree (one
// <svg> per file, written by the art step); desk-art.js carries them as string literals between its GENERATED marks, so
// the extension never loads a file at run time.
//   node scripts/desk-art.cjs                  check the drawings and write the block
//   node scripts/desk-art.cjs --check          check only; exit 1 if a drawing is wrong or the block is stale
//   node scripts/desk-art.cjs --from <dir>     read the drawings from <dir> (default: ../art/svg beside this tree)
// Left out: pdf-*.svg (build-pdf's places) and open-beside*.svg (Open beside's own chip, not a desk control).
// The gate is small because the files are our own: one <svg> root on one line, nothing that runs or reaches out.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),target=path.join(root,'extension','desk-art.js');
const args=process.argv.slice(2),check=args.includes('--check'),at=args.indexOf('--from');
const from=at>=0?path.resolve(args[at+1]||''):path.resolve(root,'..','art','svg');
const LEFT_OUT=/^(?:pdf-|open-beside)/;
const BAD=/<script|<style|foreignObject|<image|<iframe|<!|<\?|\son\w+\s*=|href\s*=|url\(|javascript:|\\/i;
// The art rules of spec §2.1, held here too so the block never carries a drawing that breaks them.
const SOFT=/<linearGradient|<radialGradient|<filter|\sfilter\s*=|blur|<animate|<set\b/i;
const CLAY=/#A9522F/i,INKED='var(--mt-on,#2B2A27)';
const MASK=/^title-strip(?:-wash|-ink)?$/;// the tag: two black masks and the art step's flat preview, not ink
const BEGIN='// GENERATED BEGIN (node scripts/desk-art.cjs)',END='// GENERATED END';
// Ink is var(--mt-on) (spec §2.1). The art step drew lines that sit on the dark ground with var(--mt-ink); the desk
// inks every line the same, so they are re-inked here rather than in the shared files.
const reink=svg=>svg.replace(/var\(--mt-ink,#2B2A27\)/g,INKED);
function drawings(){
 if(!fs.existsSync(from))throw Error('No drawings at '+from);
 const out={};
 for(const file of fs.readdirSync(from).filter(f=>f.endsWith('.svg')&&!LEFT_OUT.test(f)).sort()){
  const id=file.slice(0,-4),svg=reink(fs.readFileSync(path.join(from,file),'utf8').trim());
  if(!/^[a-z][a-z0-9-]*$/.test(id))throw Error(file+': the name must be lower-case words joined by dashes');
  if(!/^<svg\b[^>]*\sviewBox="[\d. -]+"[^>]*>[\s\S]*<\/svg>$/.test(svg)||(svg.match(/<svg\b/g)||[]).length!==1)throw Error(file+': one <svg> root with a viewBox, and nothing after it');
  if(BAD.test(svg))throw Error(file+': scripts, styles, links, outside references and markup declarations are not allowed');
  if(SOFT.test(svg))throw Error(file+': no gradients, filters, blurs or animations (spec §2.1)');
  if(CLAY.test(svg)&&!/-(?:chosen|pressed)$/.test(id))throw Error(file+': clay #A9522F only in a chosen or pressed drawing');
  if(!MASK.test(id)&&/#2B2A27/i.test(svg.split(INKED).join('')))throw Error(file+': ink is '+INKED);
  if(/--(?:mt-ink|cn-ink)\b/.test(svg))throw Error(file+': ink is '+INKED);
  out[id]=svg;
 }
 return out;
}
function block(drawn){
 const lines=Object.entries(drawn).map(([id,svg])=>'  '+JSON.stringify(id)+':'+JSON.stringify(svg));
 return [BEGIN,' const DRAWN={',lines.join(',\n'),' };',' '+END].join('\n');
}
const text=fs.readFileSync(target,'utf8'),a=text.indexOf(BEGIN),b=text.indexOf(END);
if(a<0||b<a)throw Error('extension/desk-art.js has no GENERATED marks');
const next=text.slice(0,a)+block(drawings()).trimStart()+text.slice(b+END.length);
if(check){if(next!==text){console.error('extension/desk-art.js is out of date: run node scripts/desk-art.cjs');process.exit(1);}console.log('desk-art.js is up to date.');}
else{if(next!==text)fs.writeFileSync(target,next);console.log('Wrote '+Object.keys(drawings()).length+' drawings into extension/desk-art.js.');}
