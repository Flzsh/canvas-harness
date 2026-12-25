// A small ZIP writer with no dependencies (files-, Save course files). Entries are stored, not compressed: course files
// are mostly PDFs, slides and pictures that are compressed already, and stored entries cost no work. The archive is
// built as Blob parts (a header's bytes, then the file's own Blob, …, then the central directory), so the browser keeps
// the file bytes and the script holds only the headers. Names are UTF-8 (flag bit 11). No ZIP64: an archive stays
// under 4 GiB and 65,535 entries, and the course-zip planner splits a big course well below that.
(function(root){
 'use strict';
 const LOCAL=30,CENTRAL=46,END=22,LIMIT=0xFFFFFFFF,MAX_ENTRIES=65535,UTF8=0x0800;
 // CRC-32 (IEEE 802.3, reflected 0xEDB88320), table-driven. crc32(bytes, previous) continues a running value, so a file
 // read in chunks gets the same CRC as the whole file at once.
 const TABLE=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
 function crc32(bytes,previous=0){
  const view=bytes instanceof Uint8Array?bytes:ArrayBuffer.isView(bytes)?new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength):new Uint8Array(bytes);
  let c=(previous^0xFFFFFFFF)>>>0;
  for(let i=0;i<view.length;i++)c=TABLE[(c^view[i])&255]^(c>>>8);
  return (c^0xFFFFFFFF)>>>0;
 }
 // The CRC of a Blob, read a slice at a time (4 MiB), so a big file never sits whole in the script's memory.
 async function crcOfBlob(blob,{slice=4194304,signal}={}){
  let crc=0;
  for(let at=0;at<blob.size;at+=slice){
   if(signal?.aborted)throw Object.assign(Error('Stopped.'),{name:'AbortError'});
   crc=crc32(new Uint8Array(await blob.slice(at,at+slice).arrayBuffer()),crc);
  }
  return crc;
 }
 // MS-DOS date and time (local time, two-second steps, 1980 to 2107): a file keeps its Canvas date, so "newest first"
 // works in the student's own file manager after the ZIP is opened.
 function dosStamp(value){
  const d=value instanceof Date?value:new Date(value??NaN);
  if(!Number.isFinite(d.getTime())||d.getFullYear()<1980)return {time:0,date:(1<<5)|1};
  if(d.getFullYear()>2107)return {time:(23<<11)|(59<<5)|29,date:(127<<9)|(12<<5)|31};
  return {time:(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),date:((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate()};
 }
 const encoder=new TextEncoder();
 // A name inside the archive: forward slashes, no leading slash, no empty, "." or ".." part, no backslash or control
 // character (extractors must never be able to write outside the folder the student chose).
 function checkName(name,dir){
  if(typeof name!=='string'||!name||name.length>4096)throw Error('Invalid ZIP entry name.');
  const body=dir?name.replace(/\/$/,''):name;
  if(!body||body.startsWith('/')||/[\\\u0000-\u001f\u007f]/.test(body)||/^[A-Za-z]:/.test(body)||body.split('/').some(p=>!p||p==='.'||p==='..'))throw Error('Invalid ZIP entry name: '+name);
  return dir?body+'/':body;
 }
 function create(){
  const parts=[],entries=[],taken=new Set();let offset=0;
  function header(size){const bytes=new Uint8Array(size);return {bytes,view:new DataView(bytes.buffer)};}
  function add(rawName,{blob=null,crc=0,size=0,date=null,dir=false}={}){
   const name=checkName(rawName,dir),key=name.toLowerCase();
   if(taken.has(key))throw Error('Duplicate ZIP entry: '+name);
   if(entries.length>=MAX_ENTRIES)throw Error('Too many files for one ZIP.');
   if(!dir){
    if(!Number.isSafeInteger(size)||size<0)throw Error('Invalid ZIP entry size.');
    if(size>0&&!(blob&&typeof blob.size==='number'))throw Error('Missing ZIP entry data.');
    if(blob&&blob.size!==size)throw Error('ZIP entry data does not match its size.');
    if(!Number.isInteger(crc)||crc<0||crc>LIMIT)throw Error('Invalid ZIP entry CRC.');
   }else{size=0;crc=0;blob=null;}
   const nameBytes=encoder.encode(name);if(nameBytes.length>65535)throw Error('ZIP entry name too long.');
   const used=LOCAL+nameBytes.length+size;
   if(offset+used+central()+CENTRAL+nameBytes.length+END>LIMIT)throw Object.assign(Error('This ZIP would pass 4 GB.'),{code:'zip-full'});
   const stamp=dosStamp(date??Date.now()),{bytes,view}=header(LOCAL+nameBytes.length);
   view.setUint32(0,0x04034b50,true);view.setUint16(4,20,true);view.setUint16(6,UTF8,true);view.setUint16(8,0,true);
   view.setUint16(10,stamp.time,true);view.setUint16(12,stamp.date,true);view.setUint32(14,crc>>>0,true);view.setUint32(18,size,true);view.setUint32(22,size,true);
   view.setUint16(26,nameBytes.length,true);view.setUint16(28,0,true);bytes.set(nameBytes,LOCAL);
   parts.push(bytes);if(blob&&size)parts.push(blob);
   entries.push({nameBytes,crc:crc>>>0,size,stamp,offset,dir});taken.add(key);offset+=used;
   return name;
  }
  function central(){let n=0;for(const e of entries)n+=CENTRAL+e.nameBytes.length;return n;}
  function finish(){
   const size=central(),{bytes,view}=header(size+END);let at=0;
   for(const e of entries){
    view.setUint32(at,0x02014b50,true);view.setUint16(at+4,20,true);view.setUint16(at+6,20,true);view.setUint16(at+8,UTF8,true);view.setUint16(at+10,0,true);
    view.setUint16(at+12,e.stamp.time,true);
    view.setUint16(at+14,e.stamp.date,true);
    view.setUint32(at+16,e.crc,true);
    view.setUint32(at+20,e.size,true);
    view.setUint32(at+24,e.size,true);
    view.setUint16(at+28,e.nameBytes.length,true);view.setUint16(at+30,0,true);view.setUint16(at+32,0,true);view.setUint16(at+34,0,true);view.setUint16(at+36,0,true);
    view.setUint32(at+38,e.dir?0x10:0,true);view.setUint32(at+42,e.offset,true);bytes.set(e.nameBytes,at+CENTRAL);at+=CENTRAL+e.nameBytes.length;
   }
   view.setUint32(at,0x06054b50,true);view.setUint16(at+4,0,true);view.setUint16(at+6,0,true);view.setUint16(at+8,entries.length,true);view.setUint16(at+10,entries.length,true);
   view.setUint32(at+12,size,true);view.setUint32(at+16,offset,true);view.setUint16(at+20,0,true);
   return bytes;
  }
  return {
   addFile:(name,blob,{crc,size,date}={})=>add(name,{blob,crc,size:size??blob?.size??0,date}),
   addDirectory:(name,{date}={})=>add(name,{dir:true,date}),
   has:name=>taken.has(String(name).toLowerCase()),
   get count(){return entries.length;},
   get files(){return entries.filter(e=>!e.dir).length;},
   // the size the archive has if it were finished now
   get size(){return offset+central()+END;},
   toBlob(){return new Blob([...parts,finish()],{type:'application/zip'});}
  };
 }
 // What an entry adds to an archive (both headers and the data): the planner's measure.
 const cost=(name,size)=>{const n=encoder.encode(String(name)).length;return LOCAL+CENTRAL+2*n+size;};
 const api=Object.freeze({create,crc32,crcOfBlob,dosStamp,checkName,cost,LOCAL,CENTRAL,END,LIMIT,MAX_ENTRIES});
 root.ReserveZipWriter=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
