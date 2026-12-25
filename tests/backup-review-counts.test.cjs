'use strict';
// Import backup: what the review says the file holds is what it does hold. The pictures and the add-ons from the Market have
// their own places in the file; counting only the older ones said "0 saved media items" of a file full of pictures.
const {test}=require('node:test'),assert=require('node:assert/strict'),D=require('../extension/settings-dock.js'),S=require('../extension/storage.js');
const owner={origin:'https://school.instructure.com',accountId:'7'};
async function review(t,parts){
 const data=S.validateBackup({format:'reserve-backup',version:1,data:{}});data.tasks['17']={notes:'Keep me'};
 const backup=JSON.stringify({format:'reserve-backup',version:1,owner,data,...parts}),c=D.createPreferences({store:{owner,get:()=>data,importBackup:async()=>{}}});t.after(()=>c.destroy());
 await c.change({size:backup.length,text:async()=>backup});assert.equal(c.state.status,'');
 return D.preferencesPane({customizeTab:'settings',s:{timeZone:'UTC'},personal:{},preferences:c.state}).match(/Review your backup[\s\S]*?This replaces/)[0];
}
test('the review counts the pictures and names the add-ons from the Market',async t=>{
 const text=await review(t,{media:{version:1,assets:[{asset:{mediaId:'a'}},{asset:{mediaId:'b'}}],kits:[]},market:{version:1,rows:{maple:{id:'maple',name:'Maple <pony>',kind:'course-art',installedAt:1}},receipts:{}}});
 assert.match(text,/0 personal tasks, 1 assignment plans and 1 installed packs and 2 saved media items/);assert.match(text,/<li>Maple &lt;pony&gt; · course-art<\/li>/);
});
test('a file with none of them says none, and a row without a name is not listed',async t=>{
 assert.match(await review(t,{}),/0 installed packs and 0 saved media items/);
 assert.match(await review(t,{market:{version:1,rows:{x:null,y:{kind:'kit'}},receipts:{}}}),/0 installed packs and 0 saved media items/);
});
