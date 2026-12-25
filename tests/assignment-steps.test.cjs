'use strict';
// An assignment's steps and note: a second press while the first is being saved, words typed meanwhile, and a page that goes.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function fixture(initialState,assignment={},personalData={},mountOptions={},pony=false){
 const Core=require('../extension/core.js'),Model=require('../extension/dashboard-model.js');let normalized=0,subscriber,toolboxOptions,widgetOptions;const deckLoads=[],opens=[],studyCalls=[],updates=new Map(),hubLoads=[];
 const events={},docEvents={},saved=new Map(),fields=new Map(),frames=new Map();let frame=0;const flush=()=>{const jobs=[...frames.values()];frames.clear();jobs.forEach(fn=>fn());};let data={settings:{theme:'light'},tasks:{},...personalData};
 const element={className:'',dataset:{},style:{setProperty(){}},setAttribute(){},addEventListener:(k,v)=>events[k]=v,removeEventListener(){},querySelector:selector=>fields.get(selector)||null,remove(){},innerHTML:''};
 const store={owner:{origin:'https://school.instructure.com',accountId:'5'},get:()=>structuredClone(data),subscribe:fn=>{subscriber=fn;return ()=>{};},update:async fn=>{if(store.fail)throw Error('Storage is full');fn(data);subscriber(structuredClone(data));}};
 // media.phone switches the phone layout (max-width: 600px) on for the drawer and sheet tests.
 const media={phone:false};
 const context={URL,Intl,Date,Map,Set,ReserveSite:{origin:()=>'https://school.instructure.com'},location:new URL('https://school.instructure.com/'),matchMedia:q=>({matches:media.phone&&/max-width: 600px/.test(q)}),document:{createElement:()=>element,addEventListener:(k,v)=>docEvents[k]=v,removeEventListener(){}},sessionStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},setInterval:()=>0,clearInterval(){},setTimeout:(fn,ms)=>{if(ms)return 0;const id=++frame;frames.set(id,fn);setImmediate(()=>{if(frames.delete(id))fn();});return id;},clearTimeout:id=>frames.delete(id),ReservePersonalWork:{normalize:(data,courses)=>require('../extension/personal-work.js').normalize(structuredClone(data),structuredClone(courses))},ReserveUI:require('../extension/ui-utils.js'),ReserveCore:{...Core,normalizeAssignment(...args){normalized++;return Core.normalizeAssignment(...args);}},ReserveDashboardModel:Model,ReserveWorkModel:require('../extension/work-model.js'),ReserveSettingsDock:require('../extension/settings-dock.js'),ReserveDashboardView:require('../extension/dashboard-view.js'),ReserveCustomizeUI:require('../extension/customize-ui.js')};
 if(pony)context.ReserveWidgets={create:options=>{widgetOptions=options;return {sync(){},editing:()=>false,planUI:()=>({}),destroy(){}};}};
 context.ReserveCourseHubUI={create:()=>({getCourse:id=>updates.get(String(id))||null,renderHub:course=>'<p>Announcements for '+course?.id+'</p>',loadCourse:id=>hubLoads.push(id),renderDeck:course=>course?`<section class="rd-course-deck" data-course="${course.id}"><h2>${course.name} information</h2><p>Teacher content is visible</p></section>`:"",loadDeck:id=>{deckLoads.push(id);},destroy(){}})};
 context.ReserveToolbox={create:options=>{toolboxOptions=options;return {update(){},destroy(){},close(){},open:(...args)=>opens.push(args),studyAI:(...args)=>{studyCalls.push(args);return true;},isOpen:()=>false};}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../extension/dashboard.js'),'utf8'),context);
 const snapshot={courses:[{id:'7',name:'Chemistry',enrollments:[{type:'student',computed_current_score:93.2}]}],assignments:[{id:'17',course_id:'7',name:'Gas laws',due_at:new Date(Date.now()+86400000).toISOString(),submission_types:['online_upload'],submission:{workflow_state:'unsubmitted'},...assignment}]};
 const view=context.ReserveDashboard.mount({append(){}},{snapshot,store,...mountOptions,initialState:{workspace:'work',...initialState}});
 return {view,element,events,docEvents,flush,saved,fields,store,deckLoads,opens,snapshot,media,updates,hubLoads,studyCalls,get widgetOptions(){return widgetOptions;},get toolboxOptions(){return toolboxOptions;},get data(){return data;},get normalized(){return normalized;}};
}

test('Add checklist step pressed twice while it is saved adds one step, and the next step typed meanwhile stays',async()=>{
 const f=fixture(),input={value:'Read chapter 3',focus(){},dataset:{rdField:'new-step',id:'17'}},update=f.store.update.bind(f.store);let go=[],fail=false;
 f.fields.set('[data-rd-field="new-step"][data-id="17"]',input);f.store.update=async change=>{await new Promise(r=>go.push(r));if(fail)throw Error('Storage is full');return update(change);};
 const add=()=>f.events.click({target:{closest:()=>({dataset:{rdAction:'add-step',id:'17'}})}}),type=v=>{input.value=v;f.events.input({target:input});},settle=async()=>{for(const r of go.splice(0))r();await new Promise(setImmediate);},steps=()=>Array.from(f.data.tasks['17']?.checklist||[],s=>s.text);
 add();add();assert.equal(input.value,'','free at once');type('Write the intro');await settle();
 assert.deepEqual(steps(),['Read chapter 3']);assert.equal(input.value,'Write the intro');
 add();type('Check the units');fail=true;await settle();assert.deepEqual(steps(),['Read chapter 3']);assert.equal(input.value,'Write the intro, Check the units','nothing typed is lost when a save fails');
 fail=false;add();await settle();assert.deepEqual(steps(),['Read chapter 3','Write the intro, Check the units']);assert.equal(input.value,'');f.view.destroy();
});
test('a note that is typed and not saved yet is saved at once when the page goes, one that waits for its save too',async t=>{
 const f=fixture({courseId:'all'},{},{tasks:{'17':{notes:'Old',estimate:20}}});t.after(()=>f.view.destroy());const type=(field,value)=>f.events.input({target:{dataset:{rdField:field,id:'17'},value,matches:()=>false,closest:()=>null}});
 type('notes','Typed last');assert.equal(f.data.tasks['17'].notes,'Old','it waits for the next letter');f.view.keepTyped();assert.deepEqual(f.data.tasks['17'],{notes:'Typed last',estimate:20});
 let waits=0;const update=f.store.update;f.store.update=()=>{waits++;return new Promise(()=>{});};type('notes','Typed later');f.events.change({target:{dataset:{rdField:'notes',id:'17'},value:'Typed later',matches:()=>false,closest:()=>null}});assert.equal(waits,1,'its save is under way and never answered');
 f.store.update=update;f.view.keepTyped();assert.equal(f.data.tasks['17'].notes,'Typed later');
});
