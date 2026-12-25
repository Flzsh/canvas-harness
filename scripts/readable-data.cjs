'use strict';
// readable-data.cjs: Biscuit's drawn frames on short lines. An outline longer than LONG is kept in pieces, which pet-film.js puts
// together again. --check only looks. The drawing itself never changes: every file is read back and compared before it is written.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const folder=path.join(__dirname,'../extension/pets/biscuit'),WIDE=150,LONG=1200,check=process.argv.includes('--check');
const joined=value=>Array.isArray(value)?value.length&&value.every(item=>typeof item==='string')?value.join(''):value.map(joined)
 :value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([key,item])=>[key,joined(item)])):value;
// An outline is cut only where a new command begins, so each piece still reads as drawing commands.
function pieces(text){
 if(text.length<=LONG)return text;
 const out=[];let rest=text;
 while(rest.length>LONG){let at=LONG;while(at>0&&!/[a-zA-Z]/.test(rest[at]))at--;if(!at)throw Error('An outline without commands');out.push(rest.slice(0,at));rest=rest.slice(at);}
 return [...out,rest];
}
const cut=value=>typeof value==='string'?pieces(value):Array.isArray(value)?value.map(cut)
 :value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([key,item])=>[key,cut(item)])):value;
function* tokens(value,end=''){
 if(Array.isArray(value)){yield '[';for(let i=0;i<value.length;i++)yield* tokens(value[i],i<value.length-1?',':'');yield ']'+end;return;}
 if(value&&typeof value==='object'){const keys=Object.keys(value);yield '{';for(let i=0;i<keys.length;i++){yield JSON.stringify(keys[i])+':';yield* tokens(value[keys[i]],i<keys.length-1?',':'');}yield '}'+end;return;}
 yield JSON.stringify(value)+end;
}
function spread(value){
 const lines=[];let line='';
 for(const token of tokens(value)){if(line&&line.length+token.length>WIDE){lines.push(line);line='';}line+=token;}
 return [...lines,line].join('\n')+'\n';
}
let wrong=0;
for(const name of fs.readdirSync(folder).filter(name=>name.endsWith('.json'))){
 const file=path.join(folder,name),before=fs.readFileSync(file,'utf8'),value=joined(JSON.parse(before)),after=spread(cut(value));
 assert.deepEqual(joined(JSON.parse(after)),value,name);
 if(after===before)continue;
 wrong++;if(!check)fs.writeFileSync(file,after);
}
console.log(check?wrong+' files to spread.':'Spread '+wrong+' files; every frame reads back the same.');
if(check&&wrong)process.exitCode=1;
