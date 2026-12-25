// Multitask: the message protocol between the desk and its panes, the rules for where "open beside" goes, and what a click
// in a pane does. No page: the window is a fake that models origin and source the way the browser sets them.
const test=require('node:test'),assert=require('node:assert/strict');
const B=require('../extension/multitask-bus.js');

const O='https://school.instructure.com';
const TA='tokenAAAAAAAAAAAAAAAA',TB='tokenBBBBBBBBBBBBBBBB',TC='tokenCCCCCCCCCCCCCCCC';
const ch=(...codes)=>String.fromCharCode(...codes);
const ITEM={kind:'assignment',path:'/courses/1/assignments/2',title:'Essay 1',course:'1',id:'2',due:1765000000000};
// one good body for every message
const SAMPLES={
 'chd-pane-hello':{path:'/courses/1/assignments/2',title:'Essay 1',kind:'assignment'},
 'chd-pane-nav':{path:'/courses/1/modules',title:'Modules',kind:'modules'},
 'chd-pane-title':{title:'Modules: Unit 2'},
 'chd-pane-counts':{unread:3,due:2,overdue:0},
 'chd-pane-open':{path:'/courses/1/files/9',what:'pdf',side:'right',file:'9',name:'Lab handout.pdf'},
 'chd-pane-select':{item:ITEM},
 'chd-pane-pass':{to:'p2',item:ITEM},
 'chd-pane-drag':{phase:'start',item:ITEM},
 'chd-pane-focus':{},
 'chd-pane-typing':{on:true},
 'chd-pane-submit':{},
 'chd-pane-key':{key:'Escape',ctrl:false,shift:false,alt:false,meta:false},
 'chd-pane-close':{},
 'chd-pane-handin':{path:'/courses/1/assignments/2',title:'Essay 1',how:'click'},
 'chd-pane-full':{path:'/courses/1/quizzes/3/take'},
 'chd-pane-scroll':{x:0,y:640},
 // (a side's own Split, its Make it yours and the paper and ink at its top)
 'chd-pane-split':{x:812,y:12,w:74,h:32},
 'chd-pane-studio':{},
 'chd-pane-look':{paper:'#1c2333',ink:'#f3efe4',dark:true,card:'#2a2925',cardInk:'#f3efe4'},
 'chd-shell-welcome':{pane:'p1',size:'medium',width:683,height:700,focused:true,visible:true,links:'auto'},
 'chd-shell-go':{path:'/courses/1/pages/week-3',replace:true},
 'chd-shell-back':{},
 'chd-shell-focus':{},
 'chd-shell-state':{focused:false,visible:true},
 'chd-shell-size':{size:'narrow',width:577,height:560},
 'chd-shell-settings':{links:'beside'},
 'chd-shell-select':{item:null,from:'desk'},
 'chd-shell-item':{item:ITEM,from:'p2'},
 'chd-shell-flush':{},
 'chd-shell-tab':{home:true},
 'chd-pane-face':{face:'home',tools:false},
 'chd-shell-press':{what:'face'}
};
const env=(type,body,token=TA)=>({ns:'chd-mt',v:1,type,token,body});

// ---------------------------------------------------------------- a fake browser
// post: the browser copies the data (structured clone) and sets origin and source itself; a target origin that does not
// match the target window's origin means the message is never delivered. raw: what a hostile window can do (any data,
// even things a real post could not carry), but still with its own origin and source.
function world(){
 const posts=[];
 function win(origin,name){
  const w={origin,name,listeners:new Set()};
  const deliver=(target,data)=>{for(const l of [...target.listeners])l({origin:w.origin,source:w,data});};
  w.transport={
   post(target,data,targetOrigin){posts.push({from:name,to:target.name,targetOrigin});if(targetOrigin===target.origin)deliver(target,structuredClone(data));},
   listen(fn){w.listeners.add(fn);return ()=>w.listeners.delete(fn);}
  };
  w.raw=(target,data)=>deliver(target,data);
  return w;
 }
 return {posts,win};
}
function desk(){
 const clock={t:1000};const now=()=>clock.t;
 const w=world(),top=w.win(O,'top'),a=w.win(O,'a'),b=w.win(O,'b');
 const host=B.createHost({origin:O,transport:top.transport,now});
 assert.ok(host.add('p1',TA,a));assert.ok(host.add('p2',TB,b));
 const pa=B.createPane({origin:O,token:TA,transport:a.transport,parent:top,now});
 const pb=B.createPane({origin:O,token:TB,transport:b.transport,parent:top,now});
 return {w,top,a,b,host,pa,pb,clock};
}
const got=(end,type='*')=>{const list=[];end.on(type,(body,meta)=>list.push({body,meta}));return list;};
const dropped=(end,why)=>end.stats().why[why];

// ---------------------------------------------------------------- the messages
test('every message has a direction, a body schema and a sample that builds and reads back unchanged',()=>{
 assert.deepEqual(Object.keys(SAMPLES).sort(),Object.keys(B.MESSAGES).sort());
 for(const [type,spec] of Object.entries(B.MESSAGES)){
  assert.ok(['pane','shell'].includes(spec.from),type);
  assert.ok(type.startsWith(spec.from==='pane'?'chd-pane-':'chd-shell-'),type);
  const msg=B.build(type,SAMPLES[type],{token:TA,origin:O});
  assert.ok(msg,type+' builds');
  assert.deepEqual(msg.body,SAMPLES[type],type);
  assert.deepEqual(Object.keys(msg).sort(),['body','ns','token','type','v']);
  const r=B.read(structuredClone(msg),{origin:O,from:spec.from,token:TA});
  assert.ok(r.ok,type+': '+r.why);assert.deepEqual(r.msg,msg);
 }
});

test('a pane and the desk talk through the fake window: every message arrives once, frozen, with the bound pane id',()=>{
 const d=desk(),atHost=got(d.host),atA=got(d.pa),atB=got(d.pb);
 for(const [type,spec] of Object.entries(B.MESSAGES)){
  if(spec.from==='pane')assert.ok(d.pa.send(type,SAMPLES[type]),type);
  else assert.ok(d.host.send('p1',type,SAMPLES[type]),type);
 }
 const paneTypes=Object.keys(B.MESSAGES).filter(t=>B.MESSAGES[t].from==='pane');
 assert.deepEqual(atHost.map(x=>x.meta.type),paneTypes);
 for(const x of atHost){assert.equal(x.meta.pane,'p1');assert.deepEqual(x.body,SAMPLES[x.meta.type]);assert.ok(Object.isFrozen(x.body));}
 assert.ok(Object.isFrozen(atHost.find(x=>x.meta.type==='chd-pane-select').body.item));
 const shellTypes=Object.keys(B.MESSAGES).filter(t=>B.MESSAGES[t].from==='shell');
 assert.deepEqual(atA.map(x=>x.meta.type),shellTypes,'p1 hears the desk, not its own select or pass');
 assert.equal(d.pa.id(),'p1','the welcome names the pane');
 // pane p1's select and pass reached p2 (relay), nothing else did
 assert.deepEqual(atB.map(x=>x.meta.type),['chd-shell-select','chd-shell-item']);
 assert.deepEqual(atB[0].body,{item:ITEM,from:'p1'});assert.deepEqual(atB[1].body,{item:ITEM,from:'p1'});
 assert.equal(d.host.stats().dropped,0);assert.equal(d.pa.stats().dropped,0);
 // every post named the exact origin, never '*'
 assert.ok(d.w.posts.length>0);for(const p of d.w.posts)assert.equal(p.targetOrigin,O);
});

test('the desk relays a selection to every other pane and keeps it; its own selection goes to all; a pass reaches only its target',()=>{
 const d=desk(),c=d.w.win(O,'c');d.host.add('p3',TC,c);
 const pc=B.createPane({origin:O,token:TC,transport:c.transport,parent:d.top});
 const atA=got(d.pa,'chd-shell-select'),atB=got(d.pb,'chd-shell-select'),atC=got(pc,'chd-shell-select');
 d.pa.send('chd-pane-select',{item:ITEM});
 assert.equal(atA.length,0,'not back to the sender');assert.equal(atB.length,1);assert.equal(atC.length,1);
 assert.deepEqual(d.host.selection(),{item:ITEM,from:'p1'});
 d.pb.send('chd-pane-select',{item:null});assert.equal(d.host.selection(),null);
 assert.equal(d.host.select({...ITEM,title:'  From   Home '}),3);
 assert.deepEqual(d.host.selection(),{item:{...ITEM,title:'From Home'},from:'desk'});
 assert.equal(d.host.select({...ITEM,path:'/logout'}),0,'the desk is held to the same checks');
 const itemsA=got(d.pa,'chd-shell-item'),itemsC=got(pc,'chd-shell-item');
 d.pb.send('chd-pane-pass',{to:'p3',item:ITEM});
 assert.equal(itemsA.length,0);assert.deepEqual(itemsC.map(x=>x.body.from),['p2']);
});

test('hostile: only the exact origin counts (other sites, look-alikes, http, opaque origins)',()=>{
 const d=desk(),seen=got(d.host);
 for(const origin of ['https://evil.example','https://school.instructure.com.evil.com','http://school.instructure.com','null','https://school.instructure.co','HTTPS://SCHOOL.INSTRUCTURE.COM','',undefined]){
  const evil=d.w.win(origin,'evil');evil.raw(d.top,env('chd-pane-close',{}));
 }
 assert.equal(seen.length,0);assert.equal(dropped(d.host,'origin'),8);
});

test('hostile: the right origin from the wrong window is dropped (a nested Canvas frame, a stolen token, a removed pane)',()=>{
 const d=desk(),seen=got(d.host);
 const nested=d.w.win(O,'nested');nested.raw(d.top,env('chd-pane-close',{},TA));
 assert.equal(dropped(d.host,'source'),1,'a window the desk never added, even with a real token');
 d.b.raw(d.top,env('chd-pane-close',{},TA));
 assert.equal(dropped(d.host,'token'),1,'pane B using pane A\'s token');
 d.host.remove('p1');d.a.raw(d.top,env('chd-pane-close',{},TA));
 assert.equal(dropped(d.host,'source'),2,'a removed pane');
 assert.equal(seen.length,0);
 // and a pane takes the desk's messages only from its parent, with its own token
 const atA=got(d.pa);
 d.b.raw(d.a,env('chd-shell-go',{path:'/courses/1',replace:true},TA));
 d.top.raw(d.a,env('chd-shell-go',{path:'/courses/1',replace:true},TB));
 d.w.win('https://evil.example','evil').raw(d.a,env('chd-shell-go',{path:'/courses/1',replace:true},TA));
 assert.equal(atA.length,0);assert.equal(dropped(d.pa,'source'),1);assert.equal(dropped(d.pa,'token'),1);assert.equal(dropped(d.pa,'origin'),1);
});

test('Canvas\'s own messages and other junk are counted as foreign and never reach a handler',()=>{
 const d=desk(),seen=got(d.host);
 const junk=['hello',42,null,undefined,true,[],[1,2],{type:'lti.resize'},{subject:'lti.frameResize',height:200},{ns:'other',v:1},{ns:'CHD-MT'},new Date(0),new Map([['ns','chd-mt']])];
 for(const data of junk)d.a.raw(d.top,data);
 assert.equal(seen.length,0);assert.equal(dropped(d.host,'foreign'),junk.length);
});

test('hostile envelopes: an extra or missing key, another version, an unknown type, a desk type from a pane, a bad token',()=>{
 const d=desk(),seen=got(d.host),send=data=>d.a.raw(d.top,data);
 send({...env('chd-pane-close',{}),extra:1});
 const {body,...noBody}=env('chd-pane-close',{});send(noBody);
 assert.equal(dropped(d.host,'shape'),2);
 send({...env('chd-pane-close',{}),v:2});send({...env('chd-pane-close',{}),v:'1'});
 assert.equal(dropped(d.host,'version'),2);
 send(env('chd-pane-explode',{}));send(env('chd-shell-go',{path:'/courses/1',replace:true}));send(env('toString',{}));send(env('__proto__',{}));
 assert.equal(dropped(d.host,'type'),4);
 send(env('chd-pane-close',{},'short'));send(env('chd-pane-close',{},TA+'"><img>'));send(env('chd-pane-close',{},null));
 assert.equal(dropped(d.host,'token'),3);
 assert.equal(seen.length,0);
});

test('hostile bodies: wrong types, extra keys, __proto__, accessors, symbols, class instances, arrays and proxies',()=>{
 const d=desk(),seen=got(d.host),send=(type,body)=>d.a.raw(d.top,env(type,body));
 let getterRan=0;
 const accessor=Object.defineProperty({},'on',{enumerable:true,get(){getterRan++;return true;}});
 class Body{constructor(){this.on=true;}}
 const shapes=[
  ['chd-pane-typing',{on:'true'}],['chd-pane-typing',{on:1}],['chd-pane-typing',{}],['chd-pane-typing',{on:true,more:1}],
  ['chd-pane-typing',JSON.parse('{"on":true,"__proto__":{"admin":true}}')],['chd-pane-typing',accessor],['chd-pane-typing',{on:true,[Symbol('x')]:1}],
  ['chd-pane-typing',new Body()],['chd-pane-typing',[true]],['chd-pane-typing',null],['chd-pane-typing','on'],
  ['chd-pane-counts',{unread:-1}],['chd-pane-counts',{unread:1.5}],['chd-pane-counts',{unread:NaN}],['chd-pane-counts',{unread:Infinity}],['chd-pane-counts',{unread:'3'}],['chd-pane-counts',{unread:10000}],
  ['chd-pane-title',{title:{toString:()=>'x'}}],['chd-pane-title',{title:['x']}],
  ['chd-pane-key',{key:'Enter',ctrl:false,shift:false,alt:false,meta:false}],['chd-pane-key',{key:'Escape'}],
  ['chd-pane-open',{path:'/courses/1',what:'script',side:'right'}],['chd-pane-open',{path:'/courses/1',what:'link',side:'over'}],
  ['chd-pane-select',{item:{...ITEM,kind:'html'}}],['chd-pane-select',{item:{...ITEM,html:'<b>'}}],['chd-pane-select',{item:{...ITEM,title:{a:1}}}],['chd-pane-select',{item:{...ITEM,course:'1a'}}],
  ['chd-pane-select',{item:{...ITEM,due:-5}}],['chd-pane-select',{item:{...ITEM,due:'tomorrow'}}],['chd-pane-select',{item:[ITEM]}],['chd-pane-select',{}],
  ['chd-pane-pass',{to:'P1!',item:ITEM}],['chd-pane-pass',{to:'desk',item:ITEM}],['chd-pane-hello',{path:'/courses/1',title:'x',kind:'evil'}]
 ];
 for(const [type,body] of shapes)send(type,body);
 assert.equal(getterRan,0,'an accessor is never called');
 const throwing=new Proxy({},{ownKeys(){throw Error('boom');},getPrototypeOf(){return Object.prototype;}});
 const lying=new Proxy({on:true},{getPrototypeOf(){throw Error('boom');}});
 assert.doesNotThrow(()=>{send('chd-pane-typing',throwing);send('chd-pane-typing',lying);d.a.raw(d.top,throwing);});
 assert.equal(seen.length,0);
 assert.equal(d.host.stats().dropped,shapes.length+3);
 assert.equal(d.host.stats().errors,0);
});

test('sizes are capped: long text, huge strings, too many keys; text must be clean (no controls, bidi overrides, lone halves)',()=>{
 const d=desk(),seen=got(d.host),send=(type,body)=>d.a.raw(d.top,env(type,body));
 send('chd-pane-title',{title:'x'.repeat(201)});send('chd-pane-title',{title:'x'.repeat(1<<20)});
 send('chd-pane-hello',Object.fromEntries(Array.from({length:9},(_,i)=>['k'+i,i])));
 send('chd-pane-open',{path:'/'+'a'.repeat(2048),what:'link',side:'auto'});
 assert.equal(dropped(d.host,'size'),4);
 for(const bad of ['a'+ch(0)+'b','a'+ch(7)+'b','line'+ch(10)+'break','evil'+ch(0x202E)+'txt.exe','iso'+ch(0x2066)+'late','half'+ch(0xD800),ch(0xDC00)+'half',' padded','two  spaces',ch(0xFEFF)+'bom'])
  send('chd-pane-title',{title:bad});
 assert.equal(dropped(d.host,'text'),10);
 send('chd-pane-title',{title:'x'.repeat(200)});send('chd-pane-title',{title:'Ünïcødé '+ch(0xD83D,0xDCDA)+' مرحبا'});
 assert.equal(seen.length,2,'clean text at the cap passes, any script passes');
});

test('the largest honest message still fits under the byte cap',()=>{
 const path='/courses/1/pages/'+'a'.repeat(2048-17);
 const big=B.build('chd-pane-select',{item:{kind:'page',path,title:'"'.repeat(200),course:'1'.repeat(20),id:'x'.repeat(64),due:4102444800000}},{token:'t'.repeat(64),origin:O});
 assert.ok(big);assert.ok(JSON.stringify(big).length<=B.LIMITS.bytes);
 assert.ok(B.build('chd-pane-open',{path,what:'pdf',side:'right',file:'9'.repeat(20),name:'\\'.repeat(240)},{token:'t'.repeat(64),origin:O}));
});

test('hostile paths in messages: other schemes and origins, protocol-relative tricks, sign-out, the API, downloads, acting as someone',()=>{
 const d=desk(),seen=got(d.host),open=path=>d.a.raw(d.top,env('chd-pane-open',{path,what:'link',side:'auto'}));
 const bad=['javascript:alert(1)',' javascript:alert(1)','JaVaScRiPt:alert(1)','data:text/html,<script>x</script>','blob:https://school.instructure.com/0f0f',
  '//evil.com','/\\evil.com','/.//evil.com/x','/%2e//evil.com','/..//evil.com','/x/../..//evil.com','https://evil.com/courses/1',
  'https://school.instructure.com.evil.com/courses/1','http://school.instructure.com/courses/1','https://user:pw@school.instructure.com/courses/1',
  'https://school.instructure.com/courses/1','/courses/1 2','/courses/1'+ch(9),'/courses/1'+ch(10),'courses/1','',
  '/logout','/LOGOUT/','/%6Cogout','/a/%2e%2e/logout','/login/canvas','/login_sessions/1','/saml2','/users/5/masquerade','/courses/1?become_user_id=7','/courses/1?Become_User_Id=7',
  '/courses/1/student_view','/api/v1/users/self','/graphql','/files/5/download','/courses/1/files/5/download?download_frd=1','/courses/1/files/5?download_frd=1',
  '/courses/1/assignments/2/submissions?zip=1','/courses/%E0%A4%A','/courses/1/quizzes/3/take','/courses/1/quizzes/3/resume','/courses/1/assessment_sessions/2','/?split=1',
  '/courses/1/pages/a"b','/courses/1/pages/a<b>'];
 for(const path of bad)open(path);
 assert.equal(seen.length,0);assert.equal(dropped(d.host,'url'),bad.length);assert.equal(d.host.stats().dropped,bad.length);
 // a report of where a pane is may name a quiz being taken (the desk shows "Open full"); still never a sign-out
 d.a.raw(d.top,env('chd-pane-nav',{path:'/courses/1/quizzes/3/take',title:'Quiz 3',kind:'quiz'}));
 d.a.raw(d.top,env('chd-pane-nav',{path:'/logout',title:'Bye',kind:'other'}));
 assert.equal(seen.length,1);
 // the pane will not be sent anywhere it should not go either
 const atA=got(d.pa);
 for(const path of ['/logout','/courses/1/quizzes/3/take','/?split=1','//evil.com','/files/5/download'])d.top.raw(d.a,env('chd-shell-go',{path,replace:true}));
 assert.equal(atA.length,0);assert.equal(dropped(d.pa,'url'),5);
});

test('canvasPath: one canonical same-origin form, idempotent, and never readable as another host',()=>{
 const good={
  '/':'/','/courses/1/assignments/2':'/courses/1/assignments/2','/courses/1/pages/week-3?module_item_id=4#notes':'/courses/1/pages/week-3?module_item_id=4#notes',
  'https://school.instructure.com/courses/1/modules':'/courses/1/modules','/courses/1/files/9':'/courses/1/files/9','/files?preview=9':'/files?preview=9',
  '/courses/1/pages/a"b':'/courses/1/pages/a%22b','/courses/1/./modules':'/courses/1/modules','/courses/1/quizzes/3':'/courses/1/quizzes/3'
 };
 for(const [raw,want] of Object.entries(good)){
  const path=B.canvasPath(raw,O,{load:true});
  assert.equal(path,want,raw);
  assert.equal(B.canvasPath(path,O,{load:true}),path,'idempotent: '+raw);
  assert.equal(new URL(path,O+'/').origin,O,raw);
  assert.equal(new URL(path,O+'/x/y').origin,O,raw);
 }
 assert.equal(B.canvasPath('/courses/1/quizzes/3/take',O),'/courses/1/quizzes/3/take','a report may name it');
 assert.equal(B.canvasPath('/courses/1/quizzes/3/take',O,{load:true}),null,'never loaded into a pane');
 assert.equal(B.canvasPath('/courses/1','https://school.instructure.com/'),null,'the origin itself is checked');
 assert.equal(B.canvasPath('/courses/1','*'),null);
 assert.equal(B.canvasPath('/courses/1','http://localhost:8080'),'/courses/1','the local preview');
 assert.equal(B.canvasPath('/courses/1','http://evil.com'),null,'plain http only for localhost');
 assert.equal(B.canvasPath('/courses//1',O),null,'no empty path segment anywhere (the first line of defence; re-parsing is the second)');
 assert.equal(B.canvasPath('x'.repeat(3000),O),null);assert.equal(B.canvasPath(new String('/courses/1'),O),null);
});

test('a flood is capped per pane, and strangers cannot spend a pane\'s budget',()=>{
 const d=desk(),seen=got(d.host,'chd-pane-focus');
 const evil=d.w.win('https://evil.example','evil'),nested=d.w.win(O,'nested');
 for(let i=0;i<1000;i++){evil.raw(d.top,env('chd-pane-focus',{}));nested.raw(d.top,env('chd-pane-focus',{},TA));}
 for(let i=0;i<B.LIMITS.rate+5;i++)d.pa.send('chd-pane-focus',{});
 assert.equal(seen.length,B.LIMITS.rate);assert.equal(dropped(d.host,'rate'),5);
 d.pb.send('chd-pane-focus',{});assert.equal(seen.length,B.LIMITS.rate+1,'each pane has its own budget');
 d.clock.t+=B.LIMITS.ratePer;d.pa.send('chd-pane-focus',{});assert.equal(seen.length,B.LIMITS.rate+2,'the next second is open again');
});

test('a pane names itself only as the id the desk bound to its window; a pass goes only to another live pane',()=>{
 const d=desk(),hello=got(d.host,'chd-pane-hello'),items=got(d.pb,'chd-shell-item');
 d.pa.send('chd-pane-hello',{...SAMPLES['chd-pane-hello'],pane:'p2'});
 assert.equal(hello.length,0);assert.equal(dropped(d.host,'id'),1);
 d.pa.send('chd-pane-hello',{...SAMPLES['chd-pane-hello'],pane:'p1'});d.pa.send('chd-pane-hello',SAMPLES['chd-pane-hello']);
 assert.deepEqual(hello.map(x=>x.meta.pane),['p1','p1']);
 d.pa.send('chd-pane-pass',{to:'p1',item:ITEM});d.pa.send('chd-pane-pass',{to:'p9',item:ITEM});
 assert.equal(dropped(d.host,'route'),2);assert.equal(items.length,0);
 // a second welcome naming another pane is refused by the pane
 d.host.send('p1','chd-shell-welcome',SAMPLES['chd-shell-welcome']);
 d.top.raw(d.a,env('chd-shell-welcome',{...SAMPLES['chd-shell-welcome'],pane:'p2'}));
 assert.equal(d.pa.id(),'p1');assert.equal(dropped(d.pa,'id'),1);
});

test('handlers get frozen copies; a handler that throws does not stop the others; stats are a copy; close stops listening',()=>{
 const d=desk();let second=0;
 d.host.on('chd-pane-select',body=>{assert.throws(()=>{body.item.title='changed';});throw Error('handler bug');});
 d.host.on('chd-pane-select',()=>second++);
 d.pa.send('chd-pane-select',{item:ITEM});
 assert.equal(second,1);assert.equal(d.host.stats().errors,1);
 const s=d.host.stats();s.why.origin=99;s.dropped=99;assert.equal(d.host.stats().why.origin,0);assert.equal(d.host.stats().dropped,0);
 assert.throws(()=>d.host.on('chd-pane-nope',()=>{}),TypeError);
 d.host.close();d.pa.send('chd-pane-select',{item:ITEM});assert.equal(second,1);
 assert.equal(d.host.send('p2','chd-shell-focus',{}),false,'closed');
});

test('build cleans what it is given and refuses what it cannot vouch for',()=>{
 const make=(type,body,token=TA,origin=O)=>B.build(type,body,{token,origin});
 assert.equal(make('chd-pane-title',{title:'  Week'+ch(10)+'3 '+ch(0x202E)+'notes '}).body.title,'Week 3 notes');
 const long=make('chd-pane-title',{title:'a'.repeat(199)+ch(0xD83D,0xDCDA)});
 assert.equal(long.body.title,'a'.repeat(199),'cut before a pair, never through it');
 assert.equal(make('chd-pane-nav',{path:O+'/courses/1/modules/',title:'M',kind:'modules'}).body.path,'/courses/1/modules/');
 assert.equal(make('chd-pane-title',{title:'x',titel:'typo'}),null,'an unknown key is a bug, not a field');
 assert.equal(make('chd-pane-open',{path:'https://evil.com/x',what:'link',side:'auto'}),null);
 assert.equal(make('chd-pane-open',{path:'/logout',what:'link',side:'auto'}),null);
 assert.equal(make('chd-pane-title',{title:'x'},'bad token'),null);
 assert.equal(make('chd-pane-title',{title:'x'},TA,'*'),null);
 assert.equal(make('chd-nope',{}),null);
 const d=desk();
 assert.equal(d.pa.send('chd-shell-go',{path:'/courses/1',replace:true}),false,'a pane cannot send the desk\'s messages');
 assert.equal(d.host.send('p1','chd-pane-close',{}),false,'nor the desk a pane\'s');
 assert.equal(d.host.send('p9','chd-shell-focus',{}),false);
 assert.equal(d.pa.stats().unsent,1);
});

test('the ends refuse a loose setup: no exact origin, no transport, no token, a duplicate or reserved pane',()=>{
 const w=world(),top=w.win(O,'top'),a=w.win(O,'a');
 for(const origin of ['*','null','https://school.instructure.com/','http://school.instructure.com','javascript:alert(1)','https://school.instructure.com:443',undefined])
  assert.throws(()=>B.createHost({origin,transport:top.transport}),TypeError,String(origin));
 assert.throws(()=>B.createHost({origin:O}),TypeError);
 assert.throws(()=>B.createPane({origin:O,token:'short',transport:a.transport,parent:top}),TypeError);
 assert.throws(()=>B.createPane({origin:O,token:TA,transport:a.transport}),TypeError);
 const host=B.createHost({origin:O,transport:top.transport});
 assert.equal(host.add('desk',TA,a),false);assert.equal(host.add('-p1',TA,a),false);assert.equal(host.add('p'.repeat(41),TA,a),false);assert.equal(host.add('p1','short',a),false);
 assert.ok(host.add('p1',TA,a));
 assert.equal(host.add('p1',TB,w.win(O,'x')),false,'same id');assert.equal(host.add('p2',TA,w.win(O,'y')),false,'same token');assert.equal(host.add('p3',TC,a),false,'same window');
 assert.deepEqual(host.ids(),['p1']);
 assert.throws(()=>B.windowTransport({addEventListener(){},removeEventListener(){}}).post({postMessage(){}},{},'*'),TypeError);
});

test('tokens come only from a real random source',()=>{
 assert.equal(B.newToken({randomUUID:()=>'0f8fad5b-d9cb-469f-a165-70867728950e'}),'0f8fad5b-d9cb-469f-a165-70867728950e');
 const t=B.newToken({getRandomValues:a=>{a.fill(7);return a;}});assert.match(t,/^[A-Za-z0-9_-]{24}$/);
 assert.equal(B.newToken({}),null);assert.equal(B.newToken(null),null);
 assert.match(B.newToken(require('node:crypto').webcrypto),/^[A-Za-z0-9_-]{16,64}$/);
});

test('check() looks at the event origin first, then the data',()=>{
 const msg=B.build('chd-pane-close',{},{token:TA,origin:O});
 assert.deepEqual(B.check({origin:O,data:msg},{origin:O,from:'pane'}).ok,true);
 assert.equal(B.check({origin:'https://evil.example',data:msg},{origin:O,from:'pane'}).why,'origin');
 assert.equal(B.check(null,{origin:O,from:'pane'}).why,'origin');
 assert.equal(B.check({origin:O,data:msg},{origin:O,from:'shell'}).why,'type');
 assert.equal(B.check({origin:O,data:msg},{origin:O,from:'pane',token:TB}).why,'token');
});

// ---------------------------------------------------------------- pages
test('pageKind names Canvas\'s pages; list pages are the ones that send items beside',()=>{
 const kinds={'/':'dashboard','/dashboard':'dashboard','/courses/1':'course','/courses/1/modules':'modules','/courses/1/modules/items/5':'module-item',
  '/courses/1/assignments':'assignments','/courses/1/assignments/syllabus':'syllabus','/courses/1/assignments/2':'assignment','/courses/1/assignments/2/submissions/3':'assignment',
  '/courses/1/quizzes':'quizzes','/courses/1/quizzes/3':'quiz','/courses/1/announcements':'announcements','/courses/1/announcements/4':'discussion',
  '/courses/1/discussion_topics':'discussions','/courses/1/discussion_topics/4':'discussion','/courses/1/pages':'pages','/courses/1/wiki':'pages','/courses/1/pages/week-3':'page',
  '/courses/1/files':'files','/courses/1/files/folder/unit%201':'files','/courses/1/files/9':'file','/files/9/preview':'file','/files?preview=9':'file',
  '/grades':'grades','/courses/1/grades':'grades','/courses/1/users':'people','/conversations':'inbox','/calendar':'calendar','/profile/settings':'other'};
 for(const [path,kind] of Object.entries(kinds))assert.equal(B.pageKind(path),kind,path);
 for(const k of B.LIST)assert.ok(B.KIND_NAMES.includes(k));
 assert.ok(!B.LIST.has('assignment')&&!B.LIST.has('page')&&B.LIST.has('modules'));
});

test('size classes: wide from 1000 px, medium from 640, narrow below',()=>{
 assert.deepEqual([1707,1000,999,683,640,639,577,0].map(B.sizeClass),['wide','wide','medium','medium','medium','narrow','narrow','narrow']);
 assert.equal(B.sizeClass(NaN),'medium');
});

test('samePage ignores the hash, a trailing slash and module_item_id, but not other queries; files match by id',()=>{
 assert.ok(B.samePage('/courses/1/pages/a','/courses/1/pages/a/?module_item_id=7#top'));
 assert.ok(!B.samePage('/courses/1/discussion_topics/4?page=2','/courses/1/discussion_topics/4'));
 assert.ok(B.samePage('/files/9','/courses/1/files/9/preview'));assert.ok(B.samePage('/files?preview=9','/courses/2/files/9'));
 assert.ok(!B.samePage('/courses/1/files/9','/courses/1/files/10'));
});

// ---------------------------------------------------------------- routing
const P=(id,path,more={})=>({id,path,...more});
const R=(layout,request)=>{const r=B.route(layout,request);return [r.rule,r.action,r.pane,r.side];};

test('the rule table, in order',()=>{
 // (A1: 'linked' after 'reuse')
 assert.deepEqual(B.RULES.map(r=>r.id),['reuse','linked','empty','last-used','new','replace-lru','tab']);
 assert.deepEqual(B.RULES.map(r=>r.action),['focus','load','load','load','new','replace','tab']);
 for(const r of B.RULES){assert.ok(Object.isFrozen(r));assert.equal(typeof r.says,'string');}
});

test('with plain panes (no kinds, typing or pins) the rules are exactly: reuse, last used, new on the hinted side, replace the least recently used',()=>{
 const two={panes:[P('a','/courses/1/modules'),P('b','/courses/1/assignments/2')],focused:'a',last:'a',max:3};
 assert.deepEqual(R(two,{from:'a',path:'/courses/1/assignments/2/?module_item_id=9#rubric'}),['reuse','focus','b',null]);
 const three={panes:[P('a','/courses/1/modules'),P('b','/courses/1/pages/x'),P('c','/courses/1/pages/y')],used:['a','c','b'],max:3};
 assert.deepEqual(R(three,{from:'a',path:'/courses/1/pages/z'}),['last-used','load','c',null]);
 const one={panes:[P('a','/courses/1/modules')],focused:'a',max:2};
 assert.deepEqual(R(one,{from:'a',path:'/courses/1/pages/z',side:'bottom'}),['new','new',null,'bottom']);
 assert.deepEqual(R(one,{from:'a',path:'/courses/1/pages/z',side:'diagonal'}),['new','new',null,'auto']);
 assert.deepEqual(R(one,{from:'a',path:'/courses/1/pages/z'}),['new','new',null,'auto']);
 // the sender alone at the maximum: it is the least recently used, so it is replaced (the link opens where it was clicked)
 assert.deepEqual(R({...one,max:1},{from:'a',path:'/courses/1/pages/z'}),['replace-lru','replace','a',null]);
});

test('reuse never picks the sender; a busy pane may be brought forward, never loaded or replaced',()=>{
 const layout={panes:[P('a','/courses/1/pages/x'),P('b','/courses/1/modules')],used:['a','b'],max:2};
 assert.deepEqual(R(layout,{from:'a',path:'/courses/1/pages/x'}),['last-used','load','b',null]);
 const busy={panes:[P('a','/courses/1/modules'),P('b','/courses/1/assignments/2',{busy:true})],used:['a','b'],max:2};
 assert.deepEqual(R(busy,{from:'a',path:'/courses/1/assignments/2'}),['reuse','focus','b',null]);
 assert.deepEqual(R(busy,{from:'a',path:'/courses/1/assignments/3'}),['replace-lru','replace','a',null],'b keeps its typing; a is free');
 const allBusy={panes:[P('a','/courses/1/modules',{busy:true}),P('b','/courses/1/assignments/2',{busy:true})],max:2};
 assert.deepEqual(R(allBusy,{from:'a',path:'/courses/1/assignments/3'}),['tab','tab',null,null]);
});

test('an empty pane (the Picker) is filled before anything is replaced',()=>{
 const layout={panes:[P('a','/courses/1/modules',{kind:'page'}),P('b','/courses/1/pages/x',{kind:'page'}),P('c','',{kind:'picker'})],used:['a','b','c'],max:3};
 assert.deepEqual(R(layout,{from:'a',path:'/courses/1/pages/z'}),['empty','load','c',null]);
 assert.deepEqual(R(layout,{from:'c',path:'/courses/1/pages/z'}),['last-used','load','a',null],'the Picker asking does not fill itself');
});

test('pinned panes, Home and Tools keep their place; a kind only takes what it can show',()=>{
 const layout={panes:[P('a','/courses/1/modules',{kind:'page'}),P('h','/',{kind:'home'}),P('t','',{kind:'tools'}),P('p','/courses/1/files/9',{kind:'pdf'})],used:['a','p','h','t'],max:4};
 assert.deepEqual(R(layout,{from:'a',path:'/courses/1/pages/z'}),['replace-lru','replace','t',null],'a link: not into the PDF pane; Home never; Tools is the least recent');
 assert.deepEqual(R({...layout,panes:layout.panes.map(p=>p.id==='t'?{...p,pinned:true}:p)},{from:'a',path:'/courses/1/pages/z'}),['replace-lru','replace','p',null]);
 assert.deepEqual(R({...layout,max:5},{from:'a',path:'/courses/1/pages/z',side:'right'}),['new','new',null,'right']);
 assert.deepEqual(R(layout,{from:'a',path:'/courses/1/files/12',what:'pdf',file:'12'}),['last-used','load','p',null],'another PDF replaces the PDF pane\'s file');
 const reading={panes:[P('a','/courses/1/modules',{kind:'page'}),P('r','/courses/1/assignments/5',{kind:'reading'})],used:['a','r'],max:2};
 assert.deepEqual(R(reading,{from:'a',path:'/courses/1/assignments/6',what:'assignment'}),['last-used','load','r',null]);
 assert.deepEqual(R(reading,{from:'a',path:'/courses/1/pages/z'}),['replace-lru','replace','r',null]);
});

test('a PDF is found again by its file id, whatever path form; a Canvas preview of it does not count as the PDF pane',()=>{
 const layout={panes:[P('a','/courses/1/modules',{kind:'page'}),P('p','/courses/1/files/9',{kind:'pdf'})],used:['a','p'],max:3};
 assert.deepEqual(R(layout,{from:'a',path:'/files/9',what:'pdf'}),['reuse','focus','p',null]);
 assert.deepEqual(R(layout,{from:'a',path:'/courses/1/modules/items/77',what:'pdf',file:'9'}),['reuse','focus','p',null]);
 const preview={panes:[P('a','/courses/1/modules',{kind:'page'}),P('c','/courses/1/files/9',{kind:'page'})],used:['a','c'],max:2};
 assert.deepEqual(R(preview,{from:'a',path:'/courses/1/files/9',what:'pdf',file:'9'}),['replace-lru','replace','c',null]);
});

test('recency: used first; else last, then focused, then pane order; the desk itself may be the sender',()=>{
 const panes=[P('a','/x/a'),P('b','/x/b'),P('c','/x/c')];
 assert.deepEqual(R({panes,last:'c',focused:'a',max:3},{from:'a',path:'/x/z'}),['last-used','load','c',null]);
 assert.deepEqual(R({panes,max:3},{from:'a',path:'/x/z'}),['last-used','load','b',null]);
 assert.deepEqual(R({panes,used:['b','zz','a'],max:3},{from:'b',path:'/x/z'}),['last-used','load','a',null],'unknown ids in used are ignored');
 assert.deepEqual(R({panes,focused:'b',max:3},{path:'/x/a'}),['reuse','focus','a',null]);
 assert.deepEqual(R({panes,focused:'b',max:3},{path:'/x/z'}),['last-used','load','b',null]);
});

test('the layout engine\'s own state goes in as it is (url, focus, recent, limit, kind page), and a new pane\'s side is one its open() takes',()=>{
 // the shape multitask-layout.js documents: {v, limit, panes:[{id,kind,url,ref,title}], root, focus, recent, wide, next}
 const state={v:1,limit:3,panes:[{id:'p1',kind:'page',url:'/courses/1/modules',ref:null,title:'Modules'},{id:'p2',kind:'pdf',url:'/courses/1/files/9',ref:null,title:'Lab.pdf'}],
  root:{t:'row',kids:[{t:'slot',ids:['p1'],on:'p1'},{t:'slot',ids:['p2'],on:'p2'}],sizes:[.5,.5]},focus:'p1',recent:['p1','p2'],wide:false,next:3};
 assert.deepEqual(R(state,{from:'p1',path:'/courses/1/files/9',what:'pdf'}),['reuse','focus','p2',null]);
 assert.deepEqual(R(state,{from:'p1',path:'/courses/1/assignments/2',what:'assignment',side:'right'}),['new','new',null,'right'],'the PDF pane does not take a page; under the limit');
 assert.deepEqual(R({...state,limit:2},{from:'p1',path:'/courses/1/assignments/2'}),['replace-lru','replace','p2',null]);
 assert.deepEqual(R({...state,recent:['p2','p1'],focus:'p2'},{from:'p2',path:'/courses/1/pages/a'}),['last-used','load','p1',null]);
 for(const side of ['left','right','top','bottom','tab'])assert.equal(B.route(state,{from:'p1',path:'/x',side}).side,side);
 assert.deepEqual(B.SIDES,['auto','left','right','top','bottom','tab']);
});

test('route is pure and total: input untouched, odd input gives a safe answer',()=>{
 const layout=JSON.parse(JSON.stringify({panes:[P('a','/x/a'),P('b','/x/b',{busy:true})],used:['a','b'],max:2}));
 const frozen=JSON.parse(JSON.stringify(layout));const deep=o=>{Object.freeze(o);for(const v of Object.values(o))if(v&&typeof v==='object')deep(v);return o;};
 deep(layout);
 const first=B.route(layout,{from:'a',path:'/x/z'});assert.deepEqual(B.route(layout,{from:'a',path:'/x/z'}),first);
 assert.deepEqual(layout,frozen);
 assert.deepEqual(R(null,null),['tab','tab',null,null]);
 assert.deepEqual(R({panes:[null,{},{id:'a'},{id:'a'}],max:'4'},{from:'a',path:5}),['replace-lru','replace','a',null],'bad panes skipped, a bad max allows no new pane');
});

// ---------------------------------------------------------------- clicks
const click=(href,more={})=>({href:/^\/(?!\/)/.test(href)?O+href:href,origin:O,button:0,...more});
const A=(c,settings={})=>{const r=B.linkAction(c,settings);return r.action==='browser'?['browser',r.reason,r.tab]:[r.action,r.reason,r.what||''];};
const all=[];const seen=(c,s)=>{const r=B.linkAction(c,s);all.push(r);return r;};

test('auto: a list page sends the items it shows beside; a detail page and moves between lists stay in place',()=>{
 const from=path=>({from:path});
 assert.deepEqual(A(click('/courses/1/assignments/2',from('/courses/1/modules'))),['beside','list','assignment']);
 assert.deepEqual(A(click('/courses/1/modules/items/5',from('/courses/1/modules'))),['beside','list','link']);
 assert.deepEqual(A(click('/courses/1/pages/week-3',from('/'))),['beside','list','link']);
 assert.deepEqual(A(click('/courses/1/assignments',from('/courses/1/modules'))),['in-place','auto',''],'list to list: the pane changes section');
 assert.deepEqual(A(click('/courses/1',from('/dashboard'))),['in-place','auto','']);
 assert.deepEqual(A(click('/courses/1/assignments/3',from('/courses/1/assignments/2'))),['in-place','auto',''],'detail to detail');
 assert.deepEqual(A(click('/courses/1/assignments/3')),['in-place','auto',''],'no page known: in place');
 const r=seen(click('/courses/1/assignments/2?module_item_id=4',from('/courses/1/modules')));
 assert.equal(r.path,'/courses/1/assignments/2?module_item_id=4');assert.equal(r.side,'auto');
});

test('files go beside; the pane setting and the desk\'s own document decide the rest',()=>{
 assert.deepEqual(A(click('/courses/1/files/9',{from:'/courses/1/pages/a'})),['beside','file','file']);
 assert.deepEqual(A(click('/courses/1/files/9',{from:'/courses/1/pages/a'}),{links:'in-place'}),['in-place','setting','']);
 assert.deepEqual(A(click('/courses/1/assignments/3',{from:'/courses/1/assignments/2'}),{links:'beside'}),['beside','setting','assignment']);
 assert.deepEqual(A(click('/courses/1/assignments/3',{from:'/courses/1/modules'}),{links:'in-place'}),['in-place','setting','']);
 assert.deepEqual(A(click('/courses/1/assignments',{from:'/courses/1/modules'}),{top:true}),['beside','top','link'],'the desk itself never navigates');
 assert.deepEqual(A(click('/courses/1/assignments/3'),{links:'sideways'}),['in-place','auto',''],'an unknown setting is auto');
 assert.deepEqual(A(click('/courses/1/assignments/3'),{off:true}),['browser','off',false]);
});

test('the browser keeps: modifier and middle clicks, handled clicks, downloads, non-GET links, named targets',()=>{
 const c=click('/courses/1/assignments/2',{from:'/courses/1/modules'});
 for(const key of ['ctrl','meta','shift','alt'])assert.deepEqual(A({...c,[key]:true}),['browser','modifier',false],key);
 assert.deepEqual(A({...c,button:1}),['browser','button',false]);
 assert.deepEqual(A({...c,defaultPrevented:true}),['browser','handled',false]);
 assert.deepEqual(A({...c,download:true}),['browser','download',false]);
 assert.deepEqual(A({...c,method:'delete'}),['browser','method',false]);assert.deepEqual(A({...c,method:'POST'}),['browser','method',false]);
 assert.deepEqual(A({...c,method:'get'}),['beside','list','assignment']);
 assert.deepEqual(A({...c,target:'_blank'}),['browser','target',false]);assert.deepEqual(A({...c,target:'reader'}),['browser','target',false]);
 for(const target of ['_top','_parent','_self',' _TOP '])assert.deepEqual(A({...c,target}),['beside','list','assignment'],'kept in the pane: '+target);
});

test('the browser keeps: other schemes, other sites (in a new tab), sign-out, the API, downloads, quiz taking, the desk itself',()=>{
 const from={from:'/courses/1/modules'};
 for(const href of ['javascript:void(0)','JAVASCRIPT:alert(1)',' javascript:alert(1)','mailto:a@b.c','tel:123','data:text/html,x','blob:https://school.instructure.com/0f0f'])
  assert.deepEqual(A(click(href,from)),['browser','scheme',false],href);
 for(const href of ['https://evil.com/courses/1','https://school.instructure.com.evil.com/courses/1','http://school.instructure.com/courses/1','https://u:p@school.instructure.com/courses/1','//evil.com/x'])
  assert.deepEqual(A(click(href,from)),['browser','external',true],href);
 const kept={'/logout':'auth','/LOGOUT':'auth','/%6Cogout':'auth','/login/canvas':'auth','/users/3/masquerade':'auth','/courses/1?become_user_id=3':'auth',
  '/api/v1/users/self':'api','/files/9/download':'download','/courses/1/files/9?download_frd=1':'download'};
 for(const [href,reason] of Object.entries(kept))assert.deepEqual(A(click(href,from)),['browser',reason,false],href);
 assert.deepEqual(A(click('/courses/1/quizzes/3/take',from)),['browser','full-page',true]);
 assert.deepEqual(A(click('/courses/1/quizzes/3',from)),['beside','list','link'],'the quiz page itself is fine');
 assert.deepEqual(A(click('/?split=1',from)),['browser','desk',true]);
 assert.deepEqual(A(click('/.//evil.com/x',from)),['browser','invalid',false]);
 for(const href of ['','   ','http://[',null,42,'x'.repeat(3000)])assert.deepEqual(A({...click('/'),href}),['browser','invalid',false],String(href).slice(0,20));
 assert.deepEqual(A({...click('/courses/1'),origin:'*'}),['browser','origin',false]);
 assert.deepEqual(A(null),['browser','origin',false]);
});

test('an anchor on the same page scrolls; a hash on another page is an ordinary link',()=>{
 assert.deepEqual(A(click('/courses/1/pages/a#part-2',{from:'/courses/1/pages/a'})),['browser','anchor',false]);
 assert.deepEqual(A(click('/courses/1/pages/b#part-2',{from:'/courses/1/pages/a'})),['in-place','auto','']);
 assert.deepEqual(A(click('/courses/1/pages/a?x=1#p',{from:'/courses/1/pages/a'})),['in-place','auto','']);
 // href="#" (Canvas's script-driven controls) and a link to the page itself: never a reload, never a copy beside
 const self={from:'/courses/1/modules'};
 for(const settings of [{},{links:'beside'},{top:true}])assert.deepEqual(A(click('/courses/1/modules#',self),settings),['browser','same-page',false],JSON.stringify(settings));
 assert.deepEqual(A(click('/courses/1/modules',self),{links:'beside'}),['browser','same-page',false]);
 assert.deepEqual(A(click('/courses/1/modules#top',self),{top:true}),['browser','anchor',false]);
});

test('every click answer is one of three actions, and every path it gives can go straight into a pane',()=>{
 const hrefs=['/courses/1/assignments/2','/courses/1/files/9','/logout','https://evil.com','javascript:x','/courses/1/quizzes/3/take','/courses/1/pages/a#b','/courses/1/modules','/','/courses/1/pages/a%20b','/courses/1/pages/'+'é'];
 const froms=['/courses/1/modules','/courses/1/pages/a','/',undefined];
 const settings=[{},{links:'beside'},{links:'in-place'},{top:true}];
 for(const h of hrefs)for(const from of froms)for(const s of settings)for(const extra of [{},{ctrl:true},{target:'_top'}])seen(click(h,{from,...extra}),s);
 for(const r of all){
  assert.ok(['in-place','beside','browser'].includes(r.action),r.action);
  if(r.action!=='browser'){assert.equal(B.canvasPath(r.path,O,{load:true}),r.path,r.path);assert.equal(r.tab,undefined);}
  else assert.equal(typeof r.tab,'boolean');
 }
 assert.ok(all.length>500);
});

// ---------------------------------------------------------------- the desk build's amendments (spec 7.2, A1-A4)
test('A1: a lead sends to its follower (its clip), while the follower is free and shows that kind',()=>{
 const panes=[P('t','/courses/1/modules',{kind:'page',pinned:true}),P('f','/courses/1/pages/a',{kind:'page'}),P('o','/courses/1/pages/b',{kind:'page'})];
 const layout={panes,used:['o','t','f'],links:[{lead:'t',follower:'f'}],max:4};
 assert.deepEqual(R(layout,{from:'t',path:'/courses/1/pages/z'}),['linked','load','f',null],'not the more recent o: the clip decides');
 assert.deepEqual(R(layout,{from:'t',path:'/courses/1/assignments/9',what:'assignment'}),['linked','load','f',null]);
 assert.deepEqual(R(layout,{from:'t',path:'/courses/1/files/9',what:'file'}),['linked','load','f',null]);
 assert.deepEqual(R(layout,{from:'t',path:'/courses/1/pages/a'}),['reuse','focus','f',null],'reuse still comes first');
 assert.deepEqual(R(layout,{from:'o',path:'/courses/1/pages/z'}),['last-used','load','f',null],'only the lead\'s own sends follow the clip');
 // a reading or picker follower takes links too (the desk turns it into a page); a PDF follower takes only PDFs
 for(const kind of ['reading','picker'])assert.deepEqual(R({...layout,panes:[panes[0],P('f','',{kind}),panes[2]]},{from:'t',path:'/courses/1/pages/z'}),['linked','load','f',null],kind);
 const pdf={...layout,panes:[panes[0],P('f','/courses/1/files/5',{kind:'pdf'}),panes[2]]};
 assert.deepEqual(R(pdf,{from:'t',path:'/courses/1/files/12',what:'pdf',file:'12'}),['linked','load','f',null]);
 assert.deepEqual(R(pdf,{from:'t',path:'/courses/1/pages/z'}),['last-used','load','o',null],'a page does not go into the PDF follower');
 assert.deepEqual(R({...layout,panes:[panes[0],P('f','/',{kind:'home'}),panes[2]]},{from:'t',path:'/courses/1/pages/z'}),['last-used','load','o',null],'Home never');
 assert.deepEqual(R({...layout,panes:[panes[0],P('f','',{kind:'tools'}),panes[2]]},{from:'t',path:'/courses/1/pages/z'}),['last-used','load','o',null],'Tools shows no page');
});

test('A1: a pinned or busy follower is skipped, and so is a clip that names a missing pane or the sender',()=>{
 const base=[P('t','/courses/1/modules',{kind:'page',pinned:true}),P('o','/courses/1/pages/b',{kind:'page'})];
 for(const more of [{pinned:true},{busy:true}]){
  const layout={panes:[...base,P('f','/courses/1/pages/a',{kind:'page',...more})],used:['t','f','o'],links:[{lead:'t',follower:'f'}],max:3};
  assert.deepEqual(R(layout,{from:'t',path:'/courses/1/pages/z'}),['last-used','load','o',null],JSON.stringify(more));
 }
 const odd=[[{lead:'t',follower:'gone'}],[{lead:'t',follower:'t'}],[null,{lead:1,follower:'o'},'t>o'],'not a list'];
 for(const links of odd)assert.deepEqual(R({panes:[...base,P('f','/x/f',{kind:'page'})],used:['f','o','t'],links,max:3},{from:'t',path:'/courses/1/pages/z'}),['last-used','load','f',null],JSON.stringify(links));
});

test('A1: the tab pane, passed pinned, is never replaced; with every other pane busy or pinned the link opens in a browser tab',()=>{
 const layout={panes:[P('t','/courses/1/modules',{kind:'page',pinned:true}),P('f','/courses/1/pages/a',{kind:'page',busy:true})],used:['f','t'],links:[{lead:'t',follower:'f'}],max:2};
 assert.deepEqual(R(layout,{from:'t',path:'/courses/1/pages/z'}),['tab','tab',null,null]);
 assert.deepEqual(R({...layout,max:3},{from:'t',path:'/courses/1/pages/z'}),['new','new',null,'auto'],'under the limit: a new pane');
 for(const from of ['t','f',null])assert.notEqual(B.route(layout,{from,path:'/courses/1/pages/q'}).pane,'t');
});

test('A2: the hand-in, quiz and scroll messages, and the welcome\'s scroll, are checked like every other body',()=>{
 const d=desk(),seen=got(d.host),send=(type,body)=>d.a.raw(d.top,env(type,body));
 for(const how of ['click','landed'])send('chd-pane-handin',{path:'/courses/1/assignments/2',title:'Essay 1',how});
 send('chd-pane-handin',{path:'/courses/1/assignments/2/submissions/7',title:'',how:'landed'});
 send('chd-pane-full',{path:'/courses/1/quizzes/3/take'});send('chd-pane-full',{path:'/courses/1/quizzes/3'});
 send('chd-pane-scroll',{x:0,y:0});send('chd-pane-scroll',{x:12,y:B.LIMITS.scroll});
 assert.equal(seen.length,7);assert.equal(d.host.stats().dropped,0);
 const bad=[['chd-pane-handin',{path:'/courses/1/assignments/2',title:'x',how:'post'}],['chd-pane-handin',{path:'/courses/1/assignments/2',how:'click'}],
  ['chd-pane-handin',{path:'https://evil.com/x',title:'x',how:'click'}],['chd-pane-handin',{path:'/logout',title:'x',how:'landed'}],
  ['chd-pane-full',{}],['chd-pane-full',{path:'/api/v1/courses'}],['chd-pane-full',{path:'/courses/1/quizzes/3/take',more:1}],
  ['chd-pane-scroll',{x:-1,y:0}],['chd-pane-scroll',{x:0,y:1.5}],['chd-pane-scroll',{x:0,y:B.LIMITS.scroll+1}],['chd-pane-scroll',{y:4}],['chd-pane-scroll',{x:'0',y:0}]];
 for(const [type,body] of bad)send(type,body);
 assert.equal(seen.length,7);assert.equal(d.host.stats().dropped,bad.length);
 // a long page: far beyond a pane's own size cap, still reported
 assert.ok(B.LIMITS.scroll>B.LIMITS.px*100);assert.ok(B.build('chd-pane-scroll',{x:0,y:250000},{token:TA,origin:O}));
 // the welcome's scroll is optional, exact in shape, and frozen with the rest
 const atA=got(d.pa,'chd-shell-welcome'),w={...SAMPLES['chd-shell-welcome']};
 assert.ok(d.host.send('p1','chd-shell-welcome',{...w,scroll:{x:0,y:640}}));
 assert.deepEqual(atA[0].body.scroll,{x:0,y:640});assert.ok(Object.isFrozen(atA[0].body.scroll));
 for(const scroll of [{x:0},{x:0,y:640,z:1},{x:0,y:-1},[0,640],null])assert.equal(B.build('chd-shell-welcome',{...w,scroll},{token:TA,origin:O}),null,JSON.stringify(scroll));
 d.top.raw(d.a,env('chd-shell-welcome',{...w,scroll:JSON.parse('{"x":0,"y":1,"__proto__":{"a":1}}')}));
 assert.equal(atA.length,1);assert.equal(dropped(d.pa,'shape'),1);
});

test('A3: the chords are in KEYS, and DESK_KEYS names them; every forwarded key builds',()=>{
 assert.deepEqual(JSON.parse(JSON.stringify(B.DESK_KEYS)),{split:{alt:true,key:'w'},next:{alt:true,key:'q'}});
 assert.ok(Object.isFrozen(B.DESK_KEYS)&&Object.isFrozen(B.DESK_KEYS.split)&&Object.isFrozen(B.DESK_KEYS.next));
 for(const k of ['w','W','q','Q','Escape','k','K'])assert.ok(B.build('chd-pane-key',{key:k,ctrl:false,shift:k!==k.toLowerCase(),alt:true,meta:false},{token:TA,origin:O}),k);
 for(const {key} of Object.values(B.DESK_KEYS))assert.ok(B.KEYS.includes(key)&&B.KEYS.includes(key.toUpperCase()));
});

test('A4: linkAction reads its preferences as before (the parameter is only renamed), and ACCEPTS and LIST are unchanged',()=>{
 assert.deepEqual(A(click('/courses/1/pages/a',{from:'/courses/1/modules'}),{off:true}),['browser','off',false]);
 assert.deepEqual(A(click('/courses/1/pages/a',{from:'/courses/1/pages/b'}),{top:true}),['beside','top','link']);
 assert.deepEqual(A(click('/courses/1/pages/a',{from:'/courses/1/modules'}),{links:'in-place'}),['in-place','setting','']);
 assert.deepEqual(JSON.parse(JSON.stringify(B.ACCEPTS)),{page:['link','assignment','file'],reading:['assignment'],pdf:['pdf'],picker:['link','assignment','file','pdf'],home:[],tools:[]});
 assert.equal(B.LIST.size,14);
 // (the source keeps no "settings." read: Biscuit's control scanner would take each one for an account setting)
 assert.doesNotMatch(require('node:fs').readFileSync(require('node:path').join(__dirname,'../extension/multitask-bus.js'),'utf8'),/\bsettings\??\.[A-Za-z]/);
});

// a side's look reaches the desk only as two plain colours: it paints the side's strap, so
// nothing a page could put in a style (a url, an expression, a variable) passes; Split's box is plain pixels
test('Split revamp: a side\'s look is two #rrggbb colours and a flag; its Split box is plain pixels; anything else is dropped',()=>{
 const d=desk(),seen=got(d.host),send=(type,body)=>d.a.raw(d.top,env(type,body));
 const look={paper:'#fbf7ee',ink:'#141413',dark:false,card:'#fffdf8',cardInk:'#2b2a27'};
 send('chd-pane-look',look);send('chd-pane-split',{x:0,y:0,w:80,h:32});send('chd-pane-studio',{});
 assert.equal(seen.length,3);assert.equal(d.host.stats().dropped,0);
 // (a scene that draws everything square says the colour of its wire too, and only a colour)
 send('chd-pane-look',{...look,mark:'#e9b246'});assert.equal(seen.length,4);assert.equal(d.host.stats().dropped,0);
 const bad=[['chd-pane-look',{...look,mark:'gold'}],['chd-pane-look',{...look,mark:''}],['chd-pane-look',{...look,mark:'url(x)'}],['chd-pane-look',{...look,paper:'red'}],['chd-pane-look',{...look,paper:'url(https://evil.com/x)'}],
  ['chd-pane-look',{...look,paper:'#FBF7EE'}],['chd-pane-look',{...look,ink:'var(--x)'}],['chd-pane-look',{paper:'#fbf7ee',ink:'#141413',dark:false}],
  ['chd-pane-look',{...look,dark:'yes'}],['chd-pane-look',{...look,paper:'#fbf7ee;x'}],['chd-pane-look',{...look,card:'#fff'}],['chd-pane-look',{...look,cardInk:'currentColor'}],['chd-pane-look',{...look,more:1}],
  ['chd-pane-split',{x:-1,y:0,w:80,h:32}],['chd-pane-split',{x:0,y:0,w:80}],['chd-pane-split',{x:'0',y:0,w:80,h:32}],['chd-pane-studio',{open:true}],
  ['chd-shell-tab',{home:true}]];
 for(const [type,body] of bad)send(type,body);
 assert.equal(seen.length,4,'a pane cannot send the desk\'s chd-shell-tab either');
 assert.equal(d.host.stats().dropped,bad.length);
 // and a pane hears the desk's word on what the tab shows, nothing else in it
 const atA=got(d.pa,'chd-shell-tab');assert.ok(d.host.send('p1','chd-shell-tab',{home:false}));assert.equal(atA.length,1);
 assert.equal(d.host.send('p1','chd-shell-tab',{home:'no'}),false);
});
