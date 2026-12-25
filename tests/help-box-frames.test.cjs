'use strict';
// The Help box on Home wears the scene's own panel frame, like the panels under it: same picture, same room inside, the
// same lettering and underline for its name.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const ROOT=path.join(__dirname,'..','extension'),read=file=>fs.readFileSync(path.join(ROOT,file),'utf8').replace(/\r\n/g,'\n');
const SCENES=['christmas','winter','maple','thanksgiving','sea','starry','stars','blueprint'].filter(id=>fs.existsSync(path.join(ROOT,'themes',id,'theme.css')));
test('every scene draws its panel frame round the Help box too',()=>{
 assert.ok(SCENES.length>=8);
 for(const id of SCENES){
  const css=read('themes/'+id+'/theme.css'),lists=[...css.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{}]+)\{/g)].map(m=>m[1].trim()).filter(s=>['course-information','work-column','information','widget'].every(n=>new RegExp('\\.rd-'+n+'(?![\\w-])').test(s)));
  assert.ok(lists.length>=4,id+' frames its panels');
  for(const list of lists)assert.match(list,/\.ch-band-host(?![\w-])/,id+': a panel rule without the Help box: '+list);
  assert.doesNotMatch(css,/data-panel-frame=pen\] \.ch-band-host::after/,id+': the round pen outline is gone');
  assert.match(css,/\.rd\[data-theme-kit\]\{--rd-help-pad:14px 18px 18px\}/,id+': the room inside the frame');
 }
 assert.match(read('refresh.css'),/\.ch-band-host:not\(:has\(\.ch-band-panel\[hidden\]\)\) \{ padding: var\(--rd-help-pad, 6px 14px 10px\) !important; \}/);
});
test('a folded Help box shows no frame at all',()=>{
 for(const side of ['before','after'])assert.ok(read('study-band.css').includes(`.rd .ch-band-host:has(.ch-band-panel[hidden])::${side}{display:none!important}`),side);
});
test('its name is written and underlined like the other panels\' names',()=>{
 for(const id of [...SCENES,'newyear']){
  if(!fs.existsSync(path.join(ROOT,'themes',id,'theme.css')))continue;
  const css=read('themes/'+id+'/theme.css');
  assert.match(css,/:is\(h1,h2,h3,\.rd-rail-name,\.rd-rail-heading,\.ch-band-title\)\{font-family:/,id+' lettering');
  assert.match(css,/:is\(\.rd-sheet-heading h3,\.rd-deck-header h2,\.rd-work-heading h2,\.ch-band-title\)\{padding-bottom:/,id+' underline');
 }
});
test('Starfield\'s live stars go round the Help box and the Home modules, down to a stretched module\'s foot',()=>{
 const js=read('scene-themes.js');
 assert.match(js,/\['\.rd-course-information, \.rd-work-column, \.rd-information, \.rd-widget, \.ch-band-host','panel'\]/);
 assert.match(js,/getPropertyValue\?\.\('--rd-panel-grow'\)/);
});
test('a scene\'s frame has room inside whatever outline was chosen before it',()=>{
 const js=read('dashboard.js');
 assert.match(js,/ownFrames=!!lookParts&&lookParts\.frames!==false&&lookParts\.panel!==false/);
 assert.match(js,/if\(ownFrames&&key==='panelFrame'&&shown==='none'\)shown='pen';/);
});
// an 8-bit RGBA png, not interlaced
function pixels(file){
 const b=fs.readFileSync(path.join(ROOT,file));let at=8,w=0,h=0;const data=[];
 while(at<b.length){const n=b.readUInt32BE(at),type=b.toString('latin1',at+4,at+8),body=b.subarray(at+8,at+8+n);if(type==='IHDR'){w=body.readUInt32BE(0);h=body.readUInt32BE(4);assert.deepEqual([body[8],body[9],body[12]],[8,6,0],file+' is a plain RGBA png');}else if(type==='IDAT')data.push(body);at+=12+n;}
 const raw=zlib.inflateSync(Buffer.concat(data)),row=w*4,out=Buffer.alloc(row*h);
 for(let y=0;y<h;y++){const f=raw[y*(row+1)];for(let x=0;x<row;x++){const v=raw[y*(row+1)+1+x],a=x>=4?out[y*row+x-4]:0,u=y?out[(y-1)*row+x]:0,c=x>=4&&y?out[(y-1)*row+x-4]:0,p=a+u-c,pa=Math.abs(p-a),pb=Math.abs(p-u),pc=Math.abs(p-c);
  out[y*row+x]=(v+(f===0?0:f===1?a:f===2?u:f===3?(a+u)>>1:pa<=pb&&pa<=pc?a:pb<=pc?u:c))&255;}}
 return {w,h,rgba:(x,y)=>[...out.subarray(y*row+x*4,y*row+x*4+4)]};
}
test('Under the Sea: the part of the frame that repeats holds only the rail',()=>{
 // (the coral's arm once stood in it, and the light changed half way: hooks and dashes along every long edge)
 for(const [file,slice]of [['themes/sea/sea-panel.png',100],['themes/sea/sea-card.png',56]]){
  const p=pixels(file),wide=p.w-2*slice;
  for(let y=0;y<slice;y++)for(const line of [y,p.h-slice+y]){
   const row=[];for(let x=slice;x<p.w-slice;x++){const c=p.rgba(x,line);if(c[3]>200&&c[0]>c[1]+20)assert.fail(file+' has something orange or pink in its repeating edge at '+x+','+line);row.push(c);}
   const middle=[0,1,2,3].map(k=>row.map(c=>c[k]).sort((a,b)=>a-b)[row.length>>1]),same=row.filter(c=>c.every((v,k)=>Math.abs(v-middle[k])<=8)).length;
   assert.ok(same>=wide*.6,file+' row '+line+' keeps one colour along the edge but for its bubbles ('+same+' of '+wide+')');
  }
 }
});
