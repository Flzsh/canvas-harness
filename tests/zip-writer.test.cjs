// files- (Save course files): the dependency-free ZIP writer, checked by reading every archive back with an independent
// reader (below, written from the ZIP specification) and Node's own CRC-32.
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),zlib=require('node:zlib');
const Z=require('../extension/zip-writer.js');

// A small reader: end record, central directory, local headers, data; every field the writer sets.
function readZip(bytes){
 const buf=Buffer.from(bytes),dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength);
 let end=-1;for(let i=buf.length-22;i>=Math.max(0,buf.length-22-65535);i--)if(dv.getUint32(i,true)===0x06054b50){end=i;break;}
 assert.ok(end>=0,'end of central directory');
 const count=dv.getUint16(end+10,true),cdSize=dv.getUint32(end+12,true),cdAt=dv.getUint32(end+16,true);
 assert.equal(dv.getUint16(end+4,true),0);assert.equal(dv.getUint16(end+6,true),0);assert.equal(dv.getUint16(end+8,true),count);assert.equal(dv.getUint16(end+20,true),0);
 assert.equal(cdAt+cdSize,end,'central directory ends where the end record starts');
 const entries=[];let at=cdAt;
 for(let n=0;n<count;n++){
  assert.equal(dv.getUint32(at,true),0x02014b50,'central header '+n);
  const flags=dv.getUint16(at+8,true),method=dv.getUint16(at+10,true),time=dv.getUint16(at+12,true),date=dv.getUint16(at+14,true),crc=dv.getUint32(at+16,true),csize=dv.getUint32(at+20,true),size=dv.getUint32(at+24,true);
  const nlen=dv.getUint16(at+28,true),xlen=dv.getUint16(at+30,true),clen=dv.getUint16(at+32,true),attrs=dv.getUint32(at+38,true),offset=dv.getUint32(at+42,true);
  const name=buf.subarray(at+46,at+46+nlen).toString('utf8');
  assert.equal(xlen,0);assert.equal(clen,0);assert.equal(method,0,'stored');assert.equal(flags&0x0800,0x0800,'UTF-8 names');assert.equal(csize,size);
  // the local header says the same
  assert.equal(dv.getUint32(offset,true),0x04034b50,'local header for '+name);
  assert.equal(dv.getUint16(offset+6,true),flags);assert.equal(dv.getUint16(offset+8,true),0);assert.equal(dv.getUint16(offset+10,true),time);assert.equal(dv.getUint16(offset+12,true),date);
  assert.equal(dv.getUint32(offset+14,true),crc);assert.equal(dv.getUint32(offset+18,true),size);assert.equal(dv.getUint32(offset+22,true),size);
  const lnlen=dv.getUint16(offset+26,true),lxlen=dv.getUint16(offset+28,true);assert.equal(lxlen,0);
  assert.equal(buf.subarray(offset+30,offset+30+lnlen).toString('utf8'),name);
  const data=buf.subarray(offset+30+lnlen,offset+30+lnlen+size);
  assert.equal(zlib.crc32(data)>>>0,crc,'CRC of '+name);
  entries.push({name,data:Buffer.from(data),crc,size,time,date,dir:!!(attrs&0x10),offset});
  at+=46+nlen;
 }
 return entries;
}
const bytesOf=async blob=>new Uint8Array(await blob.arrayBuffer());
const blobOf=text=>new Blob([text]);
async function add(zip,name,text,date){const blob=blobOf(text);zip.addFile(name,blob,{crc:await Z.crcOfBlob(blob),size:blob.size,date});}

test('crc32 matches Node, also when read in pieces',async()=>{
 const data=Buffer.from('The quick brown fox jumps over the lazy dog');
 assert.equal(Z.crc32(data),0x414FA339);assert.equal(Z.crc32(data),zlib.crc32(data)>>>0);
 assert.equal(Z.crc32(data.subarray(10),Z.crc32(data.subarray(0,10))),Z.crc32(data));
 assert.equal(Z.crc32(new Uint8Array(0)),0);
 const big=Buffer.alloc(300000);for(let i=0;i<big.length;i++)big[i]=(i*31+7)&255;
 assert.equal(await Z.crcOfBlob(new Blob([big]),{slice:4096}),zlib.crc32(big)>>>0);
});

test('an archive with folders, a non-ASCII name and an empty file reads back exactly',async()=>{
 const zip=Z.create(),when=new Date(2026,8,14,13,37,42);
 zip.addDirectory('Chem 101/',{date:when});zip.addDirectory('Chem 101/Unit 1',{date:when});
 await add(zip,'Chem 101/Unit 1/Lab sheet.pdf','%PDF-1.4 tiny',when);
 await add(zip,'Chem 101/Unit 1/Résumé — 化学.txt','unicode body ✓',when);
 zip.addFile('Chem 101/empty.txt',null,{crc:0,size:0,date:when});
 assert.equal(zip.count,5);assert.equal(zip.files,3);assert.ok(zip.has('chem 101/unit 1/LAB SHEET.pdf'));
 const blob=zip.toBlob(),out=readZip(await bytesOf(blob));
 assert.equal(blob.type,'application/zip');assert.equal(blob.size,zip.size,'size known before finishing');
 assert.deepEqual(out.map(e=>e.name),['Chem 101/','Chem 101/Unit 1/','Chem 101/Unit 1/Lab sheet.pdf','Chem 101/Unit 1/Résumé — 化学.txt','Chem 101/empty.txt']);
 assert.deepEqual(out.map(e=>e.dir),[true,true,false,false,false]);
 assert.equal(out[2].data.toString(),'%PDF-1.4 tiny');assert.equal(out[3].data.toString(),'unicode body ✓');assert.equal(out[4].size,0);
 const stamp=Z.dosStamp(when);for(const e of out){assert.equal(e.time,stamp.time);assert.equal(e.date,stamp.date);}
 // 13:37:42 on 14 Sep 2026
 assert.equal(stamp.time,(13<<11)|(37<<5)|21);assert.equal(stamp.date,((2026-1980)<<9)|(9<<5)|14);
 // an empty archive is still a valid one
 const none=await bytesOf(Z.create().toBlob());assert.equal(none.length,22);assert.deepEqual(readZip(none),[]);
});

test('the planner cost is what an entry adds to the archive',async()=>{
 const zip=Z.create(),before=zip.size,name='Course/Unit 1/Notes é.pdf';
 await add(zip,name,'x'.repeat(1000));
 assert.equal(zip.size-before,Z.cost(name,1000));
});

test('names that could write outside the chosen folder are refused',()=>{
 const zip=Z.create();
 for(const bad of ['/etc/passwd','../up.txt','a/../../b.txt','a//b.txt','./a.txt','a\\b.txt','C:/x.txt','c:x.txt','a/\u0000.txt','bell\u0007.txt','',null,'a/b/'])
  assert.throws(()=>zip.addFile(bad,blobOf('x'),{crc:0,size:1}),/Invalid ZIP entry name/,String(bad));
 assert.throws(()=>zip.addDirectory('../x/'),/Invalid ZIP entry name/);
 assert.equal(Z.checkName('a/b',true),'a/b/');assert.equal(Z.checkName('a/b/',true),'a/b/');
 assert.equal(zip.count,0);
});

test('a second entry with the same name (any case) is refused; bad sizes and CRCs too',async()=>{
 const zip=Z.create();await add(zip,'A/notes.txt','one');
 await assert.rejects(add(zip,'a/NOTES.txt','two'),/Duplicate ZIP entry/);
 assert.throws(()=>zip.addFile('b.txt',blobOf('abc'),{crc:1,size:5}),/does not match its size/);
 assert.throws(()=>zip.addFile('c.txt',null,{crc:0,size:5}),/Missing ZIP entry data/);
 assert.throws(()=>zip.addFile('d.txt',blobOf('abc'),{crc:-1,size:3}),/Invalid ZIP entry CRC/);
 assert.throws(()=>zip.addFile('e.txt',blobOf('abc'),{crc:0x100000000,size:3}),/Invalid ZIP entry CRC/);
 assert.equal(zip.files,1);
});

test('an archive that would pass 4 GB is refused before it is made',()=>{
 const zip=Z.create(),huge={size:0xFFFFFFF0};
 assert.throws(()=>zip.addFile('huge.bin',huge,{crc:0,size:0xFFFFFFF0}),e=>e.code==='zip-full');
 assert.equal(zip.count,0);
});

test('DOS dates: before 1980, after 2107 and missing dates stay valid',()=>{
 assert.deepEqual(Z.dosStamp('1975-01-01T00:00:00Z'),{time:0,date:(1<<5)|1});
 assert.deepEqual(Z.dosStamp(null),{time:0,date:(1<<5)|1});
 assert.deepEqual(Z.dosStamp('nonsense'),{time:0,date:(1<<5)|1});
 assert.equal(Z.dosStamp(new Date(2200,0,1)).date>>9,127);
});
