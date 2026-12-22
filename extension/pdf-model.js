// PDF mark-up tools adapted from HarryX081125's work, issue #53.
// Adapted from Gary Wu's pull request #47 to Canvas Harness.
/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
(function(root){
 'use strict';
 const MAX_SAVED_BYTES=1024*1024,MAX_TEXT=10000,UNDO_LIMIT=64;
 const clone=value=>JSON.parse(JSON.stringify(value));
 const finite=value=>typeof value==='number'&&Number.isFinite(value);
 function coordinates(value,length,label){
  if(!Array.isArray(value)||value.length!==length||!Array.from(value).every(finite))throw Error(label+' must contain '+length+' finite PDF coordinates.');
  return [...value];
 }
 function clampWidth(width,viewportWidth){
  if(!finite(viewportWidth)||viewportWidth<=0)throw Error('A finite positive viewport width is required.');
  const desired=finite(width)&&width>0?width:viewportWidth*.52;
  // At small viewport widths, the 75vw cap intentionally wins over 380px.
  return Math.min(Math.round(Math.max(desired,380)),Math.floor(viewportWidth*.75));
 }
 function renderWindow(visiblePages,totalPages,residentPages=[]){
  if(!Number.isSafeInteger(totalPages)||totalPages<0)throw Error('Invalid total page count.');
  const valid=pages=>[...new Set((Array.isArray(pages)?pages:[]).filter(page=>Number.isSafeInteger(page)&&page>=0&&page<totalPages))].sort((a,b)=>a-b);
  const visible=valid(visiblePages),render=new Set();
  for(const page of visible)for(let step=-1;step<=1;step++){const index=page+step;if(index>=0&&index<totalPages)render.add(index);}
  const free=valid(residentPages).filter(page=>visible.every(index=>Math.abs(index-page)>3));
  return {render:[...render].sort((a,b)=>a-b),free};
 }
 function legacyStorageKey(origin,fileId){
  let url;try{url=new URL(origin);}catch{throw Error('Expected a valid Canvas origin.');}
  if(url.protocol!=='https:'||url.username||url.password||!/^\d+$/.test(String(fileId)))throw Error('Expected a secure Canvas origin and numeric file ID.');
  return 'reserve:pdf:'+url.origin+':'+String(fileId);
 }
 function storageKey(origin,accountId,fileId){
  if(!/^\d+$/.test(String(accountId)))throw Error('A verified numeric Canvas account ID is required.');
  if(/^cf-[\w-]{4,60}$|^remote-[a-f0-9]{64}$/.test(String(fileId)))return legacyStorageKey(origin,'0').slice(0,-1)+String(accountId)+':'+String(fileId);
  return legacyStorageKey(origin,fileId).replace(/:(\d+)$/,':'+String(accountId)+':$1');
 }
 function migrateAnnotations(saved,legacy){
  const value=createAnnotations(saved).serialise(),records=new Map(value.annotations.map(a=>[a.id,a]));
  const same=(a,b)=>JSON.stringify({...a,id:''})===JSON.stringify({...b,id:''});
  for(const record of createAnnotations(legacy).annotations){
   let id=record.id;
   if(records.has(id)){
    if(same(records.get(id),record))continue;
    let suffix=0;do{id=('legacy-'+record.id).slice(0,90)+(suffix?'-'+suffix:'');suffix++;}while(records.has(id)&&!same(records.get(id),record));
    if(records.has(id))continue;
   }
   const copy={...record,id};value.annotations.push(copy);records.set(id,copy);
  }
  return createAnnotations(value).serialise();
 }
 function mergeAnnotations(saved,before,after){
  const current=new Map(createAnnotations(saved).annotations.map(a=>[a.id,a])),erased=new Map();
  for(const [previousValue,nextValue]of after===undefined?before:[[before,after]]){
  const previous=new Map(createAnnotations(previousValue).annotations.map(a=>[a.id,a])),
    next=createAnnotations(nextValue).annotations,
    nextIds=new Set(next.map(a=>a.id));
  // Keep the merged version so a queued erase/undo cannot restore stale fields.
  for(const id of previous.keys())if(!nextIds.has(id)){if(current.has(id))erased.set(id,current.get(id));current.delete(id);}
  for(const record of next){
    const old=previous.get(record.id);
    if(!old){if(!current.has(record.id))current.set(record.id,erased.get(record.id)||record);continue;}
    const present=current.get(record.id);
    if(!present)continue;
    const keys=new Set([...Object.keys(old),...Object.keys(record)]),
      patch=Object.fromEntries([...keys].filter(k=>JSON.stringify(record[k])!==JSON.stringify(old[k])).map(k=>[k,record[k]]));
    current.set(record.id,{...present,...patch});
  }
  }
  return createAnnotations({version:1,annotations:[...current.values()]}).serialise();
 }
 function theme(value){return value&&typeof value==='object'&&value.theme==='dark'?'dark':'light';}
 function transformed(viewport,point,converter){
  coordinates(point,2,'Point');
  if(typeof viewport?.[converter]!=='function')throw Error('PDF.js viewport conversion is unavailable.');
  return coordinates(viewport[converter](...point),2,'Transformed point');
 }
 function viewportToPdf(viewport,point){return transformed(viewport,point,'convertToPdfPoint');}
 function pdfToViewport(viewport,point){return transformed(viewport,point,'convertToViewportPoint');}
 function rectToPdf(viewport,rect){
  const [x1,y1,x2,y2]=coordinates(rect,4,'Rectangle');
  const a=viewportToPdf(viewport,[x1,y1]),b=viewportToPdf(viewport,[x2,y2]);
  return [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])];
 }
 /* Locate literal quotes with UTF-16 offsets into strings or {text,join,breakBefore} chunks. Only chunk boundaries may supply implicit whitespace. */
 function locateQuote(parts,quote){
  if(!Array.isArray(parts)||parts.length>100000||typeof quote!=='string'||quote.length>300||quote.includes('\0'))return null;
  const needle=quote.replace(/\s+/g,' ').trim();
  if(!needle)return null;
  const chars=[],positions=[],append=(char,position)=>{
    if(/\s/.test(char)){if(chars.at(-1)===' ')return;if(chars.at(-1)==='\0'){chars.pop();positions.pop();}char=' ';}
    chars.push(char);
    positions.push(position);
  };
  for(let index=0;index<parts.length&&chars.length<1000000;index++){
    const part=parts[index],text=typeof part==='string'?part:typeof part?.text==='string'?part.text:'';
    if(!text)continue;
    if(chars.length&&part?.breakBefore)append(' ',null);else if(chars.length&&!part?.join&&![' ','\0'].includes(chars.at(-1))){chars.push('\0');positions.push(null);}
    for(let offset=0;offset<text.length&&chars.length<1000000;offset++)if(text[offset]!=='\0')append(text[offset],{index,offset});
  }
  const escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),
    pattern=needle.split(' ').map(word=>word.split('').map(escape).join('\0*')).join('[ \0]+'),
    match=new RegExp(pattern).exec(chars.join(''));
  if(!match)return null;
  const start=positions[match.index],end=positions[match.index+match[0].length-1];
  return start&&end?{start:{index:start.index,offset:start.offset},end:{index:end.index,offset:end.offset+1}}:null;
 }
 const TYPES=['highlight','underline','strike','note','pen','text','shape'],SHAPES=['rect','ellipse','arrow','line'];
 function normalize(value,retainId=false){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid PDF annotation.');
  const {type,page}=value;
  if(!TYPES.includes(type))throw Error('Invalid annotation type.');
  if(!Number.isSafeInteger(page)||page<0)throw Error('Invalid annotation page.');
  if(value.text!=null&&(typeof value.text!=='string'||value.text.length>MAX_TEXT))throw Error('Annotation text exceeds the 10,000-character limit.');
  const color=value.color??'#f6de7a';
  if(typeof color!=='string'||color.length>32||!/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$|^[a-z]{3,16}$/i.test(color))throw Error('Invalid annotation color.');
  const rects=value.rects??[],points=value.points??[],point=value.point??null;
  if(!Array.isArray(rects)||rects.length>10000||!Array.isArray(points)||points.length>20000)throw Error('Too many PDF coordinates.');
  if((type==='note'||type==='text')&&point==null)throw Error('A note or text box needs a PDF point.');
  if(value.quote!=null&&(typeof value.quote!=='string'||value.quote.length<8||value.quote.length>300||type!=='highlight'))throw Error('Invalid annotation quote.');
  if((type==='highlight'||type==='underline'||type==='strike')&&!rects.length&&!value.quote)throw Error('A text mark needs a PDF rectangle.');
  if(type==='pen'&&points.length<2)throw Error('A pen stroke needs at least two PDF points.');
  if(type==='shape'&&(points.length!==2||!SHAPES.includes(value.shape)))throw Error('A shape needs a kind and two PDF points.');
  const result={
   id:retainId?value.id:(root.crypto?.randomUUID?.()||'pdf-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)),
   type,page,color,rects:Array.from(rects,rect=>coordinates(rect,4,'Rectangle')),
   text:value.text??'',point:point==null?null:coordinates(point,2,'Point'),points:Array.from(points,p=>coordinates(p,2,'Point')),...(value.quote?{quote:value.quote}:{})
  };
  if(value.width!=null){if(!finite(value.width)||value.width<.2||value.width>60)throw Error('Invalid stroke width.');result.width=value.width;}
  if(value.opacity!=null){if(!finite(value.opacity)||value.opacity<.05||value.opacity>1)throw Error('Invalid opacity.');result.opacity=value.opacity;}
  if(value.size!=null){if(!finite(value.size)||value.size<4||value.size>96)throw Error('Invalid font size.');result.size=value.size;}
  if(type==='shape')result.shape=value.shape;
  if(typeof result.id!=='string'||result.id.length<1||result.id.length>100)throw Error('Invalid annotation ID.');
  return result;
 }
 function checkSize(annotations){
  const value={version:1,annotations};
  if(new TextEncoder().encode(JSON.stringify(value)).length>MAX_SAVED_BYTES)
    throw Object.assign(Error('PDF annotations exceed the 1 MiB storage quota. Erase some notes or pen strokes before saving.'),{code:'pdf-quota'});
  return value;
 }
 function createAnnotations(saved){
  if(saved!=null&&(!saved||saved.version!==1||!Array.isArray(saved.annotations)))throw Error('Unsupported PDF annotation version.');
  const annotations=Array.from(saved?.annotations||[],record=>normalize(record,true)),undoStack=[],redoStack=[];
  if(new Set(annotations.map(item=>item.id)).size!==annotations.length)throw Error('Duplicate PDF annotation IDs.');
  checkSize(annotations);
  const remember=action=>{undoStack.push(action);if(undoStack.length>UNDO_LIMIT)undoStack.shift();redoStack.length=0;};
  const find=id=>annotations.findIndex(record=>record.id===id);
  function add(value){
   const record=normalize(value);
   while(find(record.id)!==-1)record.id=normalize(value).id;
   annotations.push(record);
   try{checkSize(annotations);}catch(error){annotations.pop();throw error;}
   remember({kind:'remove',ids:[record.id]});return clone(record);
  }
  function erase(id){
   const index=find(id);if(index<0)return false;
   const [record]=annotations.splice(index,1);remember({kind:'restore',taken:[{record,index}]});return true;
  }
  // A whole eraser drag is one change: one undo puts every mark it took back where it was.
  function eraseMany(ids){
   const taken=[];
   for(const id of new Set(ids)){const index=find(id);if(index<0)continue;taken.push({record:annotations[index],index});annotations.splice(index,1);}
   if(!taken.length)return 0;
   remember({kind:'restore',taken});return taken.length;
  }
  function update(id,patch){
   const index=find(id);if(index<0)return false;
   if(!patch||typeof patch!=='object'||Array.isArray(patch)||'id'in patch||'page'in patch||'type'in patch)throw Error('Only annotation details can be updated.');
   const previous=annotations[index],next=normalize({...previous,...patch},true);
   annotations[index]=next;
   try{checkSize(annotations);}catch(error){annotations[index]=previous;throw error;}
   remember({kind:'patch',id,values:Object.fromEntries(Object.keys(patch).map(k=>[k,previous[k]]))});return true;
  }
  // Replay only the affected records or fields, retaining concurrent changes after replace().
  function invert(action){
   if(action.kind==='remove'){
    const taken=[];
    for(const id of action.ids){const index=find(id);if(index<0)continue;const [record]=annotations.splice(index,1);taken.push({record,index});}
    return {kind:'restore',taken};
   }
   if(action.kind==='restore'){
    const ids=[];
    for(const {record,index}of [...action.taken].reverse())if(find(record.id)<0){annotations.splice(index,0,record);ids.push(record.id);}
    return {kind:'remove',ids};
   }
   const index=find(action.id);if(index<0)return {kind:'remove',ids:[]};
   const record=annotations[index],values=Object.fromEntries(Object.keys(action.values).map(k=>[k,record[k]]));
   annotations[index]=normalize({...record,...action.values},true);return {kind:'patch',id:action.id,values};
  }
  function replay(from,to){
   const action=from.at(-1);if(!action)return false;const previous=annotations.slice();let inverse;
   try{inverse=invert(action);checkSize(annotations);}catch(error){annotations.splice(0,annotations.length,...previous);throw error;}
   from.pop();to.push(inverse);if(to.length>UNDO_LIMIT)to.shift();return true;
  }
  const undo=()=>replay(undoStack,redoStack),redo=()=>replay(redoStack,undoStack);
  return {add,erase,eraseMany,update,undo,redo,get canUndo(){
    return undoStack.length>0;
  },get canRedo(){
    return redoStack.length>0;
  },replace:saved=>{
    const next=createAnnotations(saved).annotations;
    annotations.splice(0,annotations.length,...next);
  },serialise:()=>clone(checkSize(annotations)),get annotations(){return clone(annotations);}};
 }
 // Where the reader stands: on the right (the default; what was there narrows on its left), on the left, along the
 // bottom, or as a window the student moves and sizes. Each place leaves the page a room the reader never covers:
 // pdf-host.js lays Canvas's page out in it and Home lays its cards out in it. "lead" is Canvas's own menu on the window's
 // left, which every place leaves alone. Sizes from the split-view notes: a PDF reads from about 610 px, a text page
 // needs 450 (menu included), a card column 320 to 360, a reader band along the bottom only on a window 700 px tall or more.
 const PLACES=Object.freeze(['right','left','bottom','float']);
 const PLACE=Object.freeze({pdfMin:380,pageMin:450,homeMin:320,tallEnough:700,bandMin:300,floatMinW:380,floatMinH:300,margin:12,snap:14});
 const span=(value,low,high)=>Math.min(Math.max(value,low),Math.max(low,high));
 // A width set at 1707 is not used at 1160: each of three window classes keeps its own.
 function widthClass(width){return width<1280?'s':width<1600?'m':'l';}
 function railWidth(width){return width<1280?320:width<1600?340:360;}
 function sideRange(viewport,{lead=0,home=false}={}){
  const area=Math.max(0,viewport-lead),floor=home?PLACE.homeMin:Math.max(PLACE.homeMin,PLACE.pageMin-lead);
  const max=Math.max(Math.min(PLACE.pdfMin,Math.floor(area*.75)),area-floor);
  return {area,floor,min:Math.min(PLACE.pdfMin,max),max};
 }
 // Beside Home: the card column at its own width (320/340/360), the reader the rest. Beside a page: half the window at
 // 1600 and up, 55 percent under it, 60 percent under 1280, so the PDF reads at about 12 px and the page keeps 450.
 function sideDefault(viewport,{lead=0,home=false}={}){
  const {area,min,max}=sideRange(viewport,{lead,home});
  return Math.round(span(home?area-railWidth(viewport):viewport*(viewport<1280?.6:viewport<1600?.55:.5),min,max));
 }
 // The divider rests at a third, a half and two thirds of the room it shares (within a few pixels of one).
 function snapStops(total){return [total/3,total/2,total*2/3].map(Math.round);}
 function snap(value,total,distance=PLACE.snap){for(const stop of snapStops(total))if(Math.abs(value-stop)<=distance)return stop;return value;}
 // The next stop from a width, for the keyboard (PageUp/PageDown).
 function nextStop(value,total,direction){
   const stops=snapStops(total);
   return direction>0?stops.find(stop=>stop>value+1)??value:[...stops].reverse().find(stop=>stop<value-1)??value;
 }
 const fraction=value=>Number.isFinite(value)&&value>0&&value<=1?value:null;
 const px=value=>Number.isFinite(value)&&value>0&&value<100000?Math.round(value):null;
 // What is remembered (per tab, and the last choice for new tabs): the place, a side width per window class beside Home
 // and beside a page, the bottom band's share of the height, the window's spot as shares of the window.
 function placeState(saved){
  const value=saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:{},
    out={place:PLACES.includes(value.place)?value.place:'right',side:{home:{},page:{}},bottom:fraction(value.bottom),float:null};
  for(const kind of ['home','page'])for(const size of ['s','m','l']){const width=px(value.side?.[kind]?.[size]);if(width)out.side[kind][size]=width;}
  const f=value.float;
  if(f&&typeof f==='object'&&[f.x,f.y].every(n=>Number.isFinite(n)&&n>=0&&n<1)&&[f.w,f.h].every(fraction))out.float={x:f.x,y:f.y,w:f.w,h:f.h};
  return out;
 }
 // The whole geometry for one place: the reader's box, the room left to the page (window coordinates, Canvas's menu
 // not included), and the place actually used (a bottom band on a short window stands on the right instead).
 function placeLayout({place='right',viewport,lead=0,home=false,state}={}){
  const vw=Number(viewport?.width),vh=Number(viewport?.height);
  if(!Number.isFinite(vw)||vw<=0||!Number.isFinite(vh)||vh<=0)throw Error('A finite positive viewport is required.');
  lead=span(Number(lead)||0,0,vw/2);
  const saved=placeState(state),wanted=PLACES.includes(place)?place:saved.place,range=sideRange(vw,{lead,home});
  const bottomAllowed=vh>=PLACE.tallEnough,used=wanted==='bottom'&&!bottomAllowed?'right':wanted;
  const out={place:used,wanted,bottomAllowed,lead,range};
  if(used==='right'||used==='left'){
   const kind=home?'home':'page',set=saved.side[kind][widthClass(vw)],width=Math.round(span(set??sideDefault(vw,{lead,home}),range.min,range.max));
   out.width=width;out.set=set!=null;
   out.panel=used==='right'?{left:vw-width,top:0,width,height:vh}:{left:lead,top:0,width,height:vh};
   out.room=used==='right'?{left:lead,top:0,right:vw-width,bottom:vh}:{left:lead+width,top:0,right:vw,bottom:vh};
  }else if(used==='bottom'){
   const height=Math.round(span((saved.bottom??.5)*vh,PLACE.bandMin,vh-PLACE.bandMin));
   out.height=height;out.panel={left:lead,top:vh-height,width:vw-lead,height};out.room={left:lead,top:0,right:vw,bottom:vh-height};
  }else{
   // The window may stand anywhere, but the page keeps the wider side beside it, never narrower than its floor.
   const m=PLACE.margin,area=range.area,f=saved.float;
   const width=Math.round(span(f?f.w*area:Math.max(PLACE.floatMinW,Math.round(area*.45)),Math.min(PLACE.floatMinW,area),range.max-m*2));
   const height=Math.round(span(f?f.h*vh:vh-m*2,Math.min(PLACE.floatMinH,vh),vh));
   let x=f?lead+f.x*area:vw-width-m,y=f?f.y*vh:m;
   x=span(x,lead,vw-width);y=span(y,0,vh-height);
   const leftRoom=x-m-lead,rightRoom=vw-(x+width)-m;
   if(Math.max(leftRoom,rightRoom)<range.floor){if(leftRoom>=rightRoom)x=Math.min(vw-width,lead+range.floor+m);else x=Math.max(lead,vw-range.floor-m-width);}
   x=Math.round(x);y=Math.round(y);
   const leftSide=x-m-lead>=vw-(x+width)-m;
   out.panel={left:x,top:y,width,height};out.side=leftSide?'left':'right';
   out.room=leftSide?{left:lead,top:0,right:x-m,bottom:vh}:{left:x+width+m,top:0,right:vw,bottom:vh};
  }
  return out;
 }
 // The place's sizes written back into what is remembered: a side width for this window class and page kind, the band's
 // share, or the window's spot.
 function rememberPlace(state,layout,{viewport,home=false}={}){
  const next=placeState(state);next.place=layout.wanted||layout.place;
  const vw=Number(viewport?.width),vh=Number(viewport?.height);
  if((layout.place==='right'||layout.place==='left')&&layout.width)next.side[home?'home':'page'][widthClass(vw)]=layout.width;
  else if(layout.place==='bottom'&&layout.height)next.bottom=Math.round(layout.height/vh*1000)/1000;
  else if(layout.place==='float'&&layout.panel){
    const area=Math.max(1,vw-(layout.lead||0)),p=layout.panel;
    next.float={
      x:Math.round((p.left-(layout.lead||0))/area*1000)/1000,
      y:Math.round(p.top/vh*1000)/1000,
      w:Math.min(1,Math.round(p.width/area*1000)/1000),
      h:Math.min(1,Math.round(p.height/vh*1000)/1000)
    };
  }
  return next;
 }
 // Double-press on the divider: this class's width is forgotten, and the default comes back.
 function forgetSide(state,{viewport,home=false}={}){const next=placeState(state);delete next.side[home?'home':'page'][widthClass(Number(viewport?.width))];return next;}
 const api=Object.freeze({
   clampWidth,
   renderWindow,
   storageKey,
   legacyStorageKey,
   migrateAnnotations,
   mergeAnnotations,
   createAnnotations,
   viewportToPdf,
   pdfToViewport,
   rectToPdf,
   locateQuote,
   theme,
  PLACES,PLACE,widthClass,railWidth,sideRange,sideDefault,snap,snapStops,nextStop,placeState,placeLayout,rememberPlace,forgetSide});
 root.ReservePdfModel=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
