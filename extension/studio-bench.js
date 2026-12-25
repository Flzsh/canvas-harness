/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// "Make it yours" in the studio: what stands on the bench for each of its six drawers.
// Nothing here keeps a setting. Each thing on the bench stands for a control of the settings panel itself, which is
// built whole and unseen while the studio is up (customize-ui.js): a thing reads what its control says (chosen, ticked,
// not to be had) and a press on it is a press on that control, so every rule the panel has is kept.
//   DRAWERS            the six drawers, in the bench's order, and the things each holds (the common ones first)
//   build(drawer,set,panel,art)  one set's things as drawings, for the panel as it is now; a thing whose control is not
//                      there is left out
//   PANEL_ONLY         what has no place on the bench yet (it is still in the settings as a list)
//   reach(panel)       every control of the panel the bench stands for (the inventory check)
// The stage (studio-desk.js) sets them out for the window it is in.
(function(root){
 'use strict';
 const Kit=root.ReserveStudioKit||(typeof module==='object'&&module.exports?require('./studio-kit.js'):null);
 if(!Kit)return;
 const {pen,C,R,S,F,Wa,SH,HI,G,K,P,rc,wl,wr,TXT,E,card,easel,slab,note,UI}=Kit;

 // ---------------------------------------------------------------- small pictures: a page, and what a choice does to it
 // Each is drawn 60 x 40 (the card draws its edge). Washes are sky, sage, gold and slate: clay is kept for what is chosen.
 const part=(p,x,y,w,h,c,o=1)=>Wa(rc(x,y,w,h),c,.7,.8,o)+S(wr(p,x,y,w,h,.25),1.1,.85);
 const lines=(x,y,w,n,gap=5,o=.42)=>S(Array.from({length:n},(_,i)=>`M${R(x)} ${R(y+i*gap)}h${R(w*(i===n-1&&n>1?.6:1))}`).join(''),1,o);
 const pic=(seed,draw)=>{let made=null;return ()=>made??=draw(pen(seed));};
 const cols=(p,a)=>a.map(([x,w,c,n])=>part(p,x,6,w,28,c)+(n?lines(x+3,11,w-6,n):'')).join('');
 const PIC={
  // a layout to start from
  studio:pic(301,p=>cols(p,[[5,13,C.sky,0],[21,17,C.sheet,4],[41,14,C.sheet,3]])),
  study:pic(302,p=>cols(p,[[5,17,C.sheet,4],[25,14,C.sheet,3],[42,13,C.sky,0]])),
  focus:pic(303,p=>part(p,5,6,50,6,C.sky)+part(p,5,15,28,19,C.sheet)+lines(8,20,22,3)+part(p,36,15,19,19,C.sheet)+lines(39,20,13,3)),
  // the order of the three panels
  'context-first':pic(311,p=>cols(p,[[5,14,C.gold,0],[22,16,C.sheet,4],[41,14,C.sheet,3]])+S('M9 13h6M9 18h6M9 23h4',1,.55)),
  'work-first':pic(312,p=>cols(p,[[5,16,C.sheet,4],[24,14,C.sheet,3],[41,14,C.gold,0]])+S('M45 13h6M45 18h6M45 23h4',1,.55)),
  stacked:pic(313,p=>part(p,14,5,32,8,C.gold)+part(p,14,16,32,8,C.sheet)+part(p,14,27,32,8,C.sheet)+S('M18 9h12M18 20h20M18 31h16',1,.5)),
  // where the courses are
  sidebar:pic(321,p=>part(p,5,6,13,28,C.sage)+S('M9 12h5M9 18h5M9 24h5',2.2,.7,C.sageD)+part(p,21,6,34,28,C.sheet)+lines(25,12,26,4)),
  topbar:pic(322,p=>part(p,5,6,50,8,C.sage)+S('M10 10h6M20 10h6M30 10h6',2.2,.7,C.sageD)+part(p,5,17,50,17,C.sheet)+lines(9,22,42,3)),
  dock:pic(323,p=>part(p,5,6,50,19,C.sheet)+lines(9,11,42,3)+part(p,14,28,32,7,C.sage)+S('M19 31.5h4M28 31.5h4M37 31.5h4',2.2,.7,C.sageD)),
  // spacing
  comfortable:pic(331,p=>part(p,9,6,42,7,C.sheet)+part(p,9,17,42,7,C.sheet)+part(p,9,28,42,7,C.sheet)),
  compact:pic(332,p=>[5,11,17,23,29].map(y=>part(p,9,y,42,4.5,C.sheet)).join('')),
  // Canvas's own pages, as Canvas draws them and in the dark (dark-pages.js); the teacher's picture is the same in both
  'pages-light':pic(345,p=>part(p,5,6,11,28,C.oat)+S('M8 11h5M8 16h5M8 21h5',1.2,.6)+part(p,19,6,36,28,C.sheet)+S('M23 11.5h17',1.8,.8)+lines(23,17,17,3)+part(p,43,15,8,10,C.sky)),
  'pages-dark':pic(346,p=>part(p,5,6,11,28,'#30302E')+S('M8 11h5M8 16h5M8 21h5',1.2,.8,'#D2C8B2')+part(p,19,6,36,28,'#1F1E1D')+S('M23 11.5h17',1.8,.95,'#E8E6DC')+S('M23 17h17M23 22h17M23 27h10',1,.85,'#D2C8B2')+part(p,43,15,8,10,C.sky)),
  // Canvas's own menu bar
  drawn:pic(341,p=>part(p,9,6,46,28,C.sheet)+lines(14,12,36,4)+S('M5 7v26',3.4,.9,C.slate)+S('M5 20h7M9.500 17l3 3l-3 3',1.2,.8)),
  shown:pic(342,p=>part(p,5,6,9,28,C.slate)+S('M9.500 11h.01M9.500 17h.01M9.500 23h.01',2.4,.9,C.paper)+part(p,17,6,38,28,C.sheet)+lines(21,12,30,4)),
  top:pic(343,p=>part(p,5,6,50,7,C.slate)+S('M10 9.500h.01M17 9.500h.01M24 9.500h.01M31 9.500h.01',2.4,.9,C.paper)+part(p,5,16,50,18,C.sheet)+lines(9,21,42,3)),
  original:pic(344,p=>part(p,5,6,11,28,C.oat)+S('M8 11h5M8 16h5M8 21h5M8 26h5',1.2,.6)+part(p,19,6,36,28,C.sheet)+lines(23,12,28,4)),
  // the banner's height
  ...Object.fromEntries([['compact',7],['standard',12],['large',18]].map(([k,h],i)=>
    [
      `banner-${k}`,
      pic(
        351+i,
        p=>
          part(p,5,6,50,h,C.sky)+S(`M8 ${R(6+h-2)}q8 ${R(-h*.55)} 15 -1q6 ${R(-h*.4)} 12 -1q7 ${R(-h*.3)} 16 0`,1.1,.7,C.slateD)+part(p,5,8+h,50,26-h,C.sheet)+lines(9,13+h,42,Math.max(1,Math.floor((22-h)/5))))
    ])),
  // a course's card
  sketch:pic(
    361,
    p=>
      Wa(p.path([[8,8],[52,7],[53,32],[7,33]],true,1.4),C.sheet,.9,1)+
        S(p.path([[8,8],[52,7],[53,32],[7,33]],true,1.4),1.5)+
        Wa(rc(12,12,14,12),C.sky,.7,.8)+
        S(wr(p,12,12,14,12,.4),1.1)+
        S('M30 14h18M30 19h14M12 28h30',1.1,.5)+
        S('M44 26l4 5M47 25l4 5',1,.5)),
  rounded:pic(362,()=>F('M12 7h36q5 0 5 5v16q0 5 -5 5h-36q-5 0 -5 -5v-16q0 -5 5 -5z',C.sheet)+S('M12 7h36q5 0 5 5v16q0 5 -5 5h-36q-5 0 -5 -5v-16q0 -5 5 -5z',1.5)+F('M12 12h14v12h-14z',C.sky)+S('M12 12h14v12h-14zM30 14h18M30 19h14M12 28h30',1.1,.5)),
  minimal:pic(363,()=>F('M8 12h10v10h-10z',C.sky)+S('M8 12h10v10h-10z',1.1,.5)+S('M22 14h28M22 19h20',1.1,.5)+S('M7 30h46',1.3,.75)),
  // the outline round a module
  pen:pic(371,p=>F(rc(8,8,44,24),C.sheet)+S(p.path([[8,8],[52,7.500],[52.500,32],[7.500,32.500]],true,1.6),1.8)+lines(14,15,32,3)),
  stitch:pic(372,()=>F(rc(8,8,44,24),C.sheet)+`<path d="M8 8h44v24h-44z" fill="none" stroke="${C.ink}" stroke-width="1.5" stroke-dasharray="4 3.2" stroke-linecap="round"/>`+lines(14,15,32,3)),
  card:pic(373,()=>F(rc(10.500,10.500,44,24),C.shade,.2)+F(rc(8,8,44,24),C.sheet)+S(rc(8,8,44,24),1.2,.7)+lines(14,15,32,3)),
  line:pic(374,()=>S('M8 9h44',1.5,.85)+lines(14,16,32,3)),
  none:pic(375,()=>lines(14,13,32,4)),
  // the paper everything lies on
  'paper-paper':pic(381,p=>F(rc(7,6,46,28),'#FAF4E6')+S(wr(p,7,6,46,28,.4),1.3)+S('M14 12h.01M26 17h.01M40 11h.01M19 26h.01M34 24h.01M46 20h.01M11 20h.01',1.6,.28)+lines(14,29,20,1)),
  'paper-clean':pic(382,p=>F(rc(7,6,46,28),'#FFFFFF')+S(wr(p,7,6,46,28,.4),1.3)+lines(14,13,32,3,6,.3)),
  'paper-contrast':pic(383,p=>F(rc(7,6,46,28),'#FFFFFF')+S(wr(p,7,6,46,28,.3),2.4)+S('M14 13h32M14 19h32M14 25h19',1.9,1))
 };
 // a dab of paint, and a sheet of tinted paper (34 x 34)
 const dab=(seed,c)=>pic(seed,p=>F(p.ell(17,18,12.500,11.500,1.6),c)+HI('M9 13q5 -6 12 -4q-7 1 -9 6z',.3)+S(p.ell(17,18,12.500,11.500,1.2),1.3,.9));
 const sheet=(seed,fill,edge,dot)=>
   pic(
     seed,
     p=>
       Wa(P([[5,6],[29,4],[30,29],[4,30]]),fill,.8,.9)+
         S(p.path([[5,6],[29,4],[30,29],[4,30]],true,.6),1.3)+
         F(P([[23,4.500],[29,4],[29.500,10]]),edge)+
         S('M23 4.500l6.500 5.500',1,.7)+
         (dot?`<path d="M11 22h.01" stroke="${dot}" stroke-width="6" stroke-linecap="round"/>`:''));
 const sun=()=>{
   const x=10,y=11.500;
   return F(pen(401).ell(x,y,6,6,.3),C.gold)+S(pen(402).ell(x,y,6,6,.3)+`M${x} ${y-11}v2.800M${x} ${y+8.200}v2.800M${x-11} ${y}h2.800M${x+8.200} ${y}h2.800M${x-7.800} ${y-7.800}l2 2M${x+7.800} ${y-7.800}l-2 2M${x-7.800} ${y+7.800}l2 -2M${x+7.800} ${y+7.800}l-2 -2`,1.3);
 };
 const moon=()=>{const d='M14 3.500q-10 2 -10 8t10 8q-5.500 -3 -5.500 -8t5.500 -8z';return F(d,C.lilac)+S(d,1.3);};
 // when it is dark (dark-hours.js): by hand (a switch on its plate), with the computer (a screen, half dark), by the clock
 const plate=()=>Wa(rc(5,1.500,12,19.500),C.manila)+S(wr(pen(403),5,1.500,12,19.500,.3),1.3)+S(wr(pen(404),8.500,5.500,5,11,.2),1.1)+F(rc(9.200,6.300,3.600,5),C.ink);
 const screen=()=>Wa(rc(1,3,20,13),C.sky)+F(rc(11,3.700,9.300,11.600),C.night)+S(wr(pen(405),1,3,20,13,.3),1.3)+S('M11 16.500v3.500M6.500 21q4.500 -1.200 9 0',1.2);
 const clock=()=>Wa(pen(406).ell(11,11.500,9,9,.2),C.lilac)+S(pen(407).ell(11,11.500,9,9,.3)+'M11 11.500V5.800M11 11.500l4 2.400',1.3);

 // (Canvas Harness calendar, calendar.js) the small drawings before Calendar feed's presses: a chain, a calendar page, an apple, a letter
 const CAL=name=>()=>root.ReserveCalendar?.ICON?.(name)||'';
 // "Aa", as the letters would be
 const aa=(seed,font,size=24,more='')=>pic(seed,()=>TXT(30,20+size*.36,'Aa',size,500,C.ink,'middle',font,more));

 // ---------------------------------------------------------------- the six drawers
 // A drawer holds its things in sets, the commonest first; each set's name stands on a divider's tab in the open drawer
 // (a drawer with one set has no tabs). Each thing names the panel's control it stands for:
 //   {t:'scenes'}                              one small canvas for each scene the panel offers
 //   {t:'rows',...,rows:[[value,name,icon]]}   a card of rows: one of them chosen
 //   {t:'cells',title,...,cells:[[value,name,picture]]}   a card of small pictures: one of them chosen
 //   {t:'ticks',title,items:[[key,name]]}      a card of rows, each ticked or not (the panel's switches)
 //   {t:'act',name,sel,leaves}                 a slab to press (a button of the panel, or its file chooser); leaves: the
 //                                             press ends the visit (what it opens is on the page)
 //   {t:'acts',all,by}                         a slab for each of the panel's buttons that match (their own names)
 //   {t:'parts'}                               what the scene that is on brings (its banner, its frames, ...), each ticked or not:
 //                                             the panel's own list for that scene, under the panel's own title
 //   {t:'selects',all,by,each}                 a card of rows for each of the panel's lists that match (its own title, its own choices);
 //                                             each: {a list's own id: the condition that list stands on the bench under}
 //   {t:'features',groups}                     a card of ticks for each named group of the features list ('rest': every other group)
 //   {t:'boxes',all,by}                        a card of ticks, one for each of the panel's boxes that match (their own names)
 //   {t:'said',sel}                            a note: what the panel has just said there (nothing while it says nothing)
 //   {t:'ask',sel}                             a note and its slabs: what the panel asks before it goes on (a backup to restore)
 //   {t:'bridge',name}                         a slab that opens the settings as a list (what has no place on the bench yet)
 // Which control a choice stands for:  key: a setting kept by a radio;  press:[action,attribute]: a row of the panel's
 // buttons, the pressed one is chosen;  pet: a companion setting kept by a radio;  pick: value => selector;
 // select: a list (each of its choices a row);  from:'panel': the choices, their names and their small drawings are the panel's own.
 // (the places a set's changes show in: see "where a change shows" below)
 // (WORK: the rows of the work list, each a piece: where letters and their size are read)
 const WORK='.rd-assignment',BAR='.rd-dock',RAIL='.rd-course-rail,.rd-dock',HEAD='.rd-workspace-heading h1,.rd-workspace-heading',BANNER='.rd-workspace-heading',MODULES='.rd-course-information:not(.rd-arrange-placeholder),.rd-help-module,.rd-main',PET='.pet-svg',TOOLS='.rd-toolbar .rd-toolbox-trigger,.rd-toolbar .rd-tools';
 // the list that says which course the settings of one course are about; the page's own eight course colours
 const CHOOSER='select[data-rd-field="customize-course"]',HUES=[['#286452','Forest'],['#315f8f','Blue'],['#76549a','Violet'],['#a05252','Brick'],['#9a6a24','Ochre'],['#34737a','Teal'],['#6c7443','Olive'],['#8a5573','Plum']];
 // (the chosen course has a banner of its own: the panel then offers to take it away)
 const OWN_BANNER=p=>!!p.q('[data-pane="courses"] .ch-art-slot[data-kind="banner"] [data-rd-action="art-remove"]');
 // (the courses stand in a list, down the side or across the top, not in the bar at the bottom: the list draws the
 //  bar's own settings only for the bar. What is the list's alone, its cards' style and whether it shows, stands on
 //  the bench only then: with the bar it would do nothing)
 const LISTED=p=>!p.q('input[data-setting="dockScale"]');
 // (the bar shows its courses as icons: only then is a name something that can be always there or not)
 const picked=(p,key)=>p.qa('input[type="radio"][data-setting="'+key+'"]').find(e=>e.checked)?.value||'';
 const ICONS=p=>picked(p,'dockStyle')==='tiles';
 // (the bar shows its courses as cards: only then is there a framed card to draw or not)
 const BAR_CARDS=p=>!LISTED(p)&&!ICONS(p);
 const ANY=Object.freeze({}),
  UNSEEN=Object.freeze({on:'none'}),
  CANVAS=Object.freeze({on:'canvas'}),
  ROOM=Object.freeze({on:'room'}),
  HOME=Object.freeze({tab:'work'}),
  COURSE=Object.freeze({tab:'work',course:true,part:BANNER}),
  CHOSEN=Object.freeze({tab:'work',course:true}),
  DUE=Object.freeze({tab:['work','assignments','plan'],part:'.rd-work-column,.rd-plan'});
 const FONT={system:'"Segoe UI Variable Text","Segoe UI",system-ui,sans-serif',humanist:'Calibri,Candara,"Segoe UI",sans-serif',serif:'Literata,Georgia,serif',easy:'Verdana,Tahoma,sans-serif'};
 // The arrangement (reorganised so a setting is quicker to find): by what the
 // student sees, the commonest first. Scenes have a drawer of their own again, as the list had them first, in their
 // packs, with the banner and how the scene moves; what belongs to the page as a whole (colors, text, graphics) is Look; a setting stands with the thing
 // it changes (where the courses are: Courses; the outline of Home's modules: On Home); the features stand in
 // cards by where they are (pages, tools, Canvas's own pages, drawings) and not by the list's own groups. Every set
 // names the place its changes show (at): the canvas shows that page.
 // (the clock is what says when it is dark: its two hours are written then)
 const BYCLOCK=p=>p.qa('input[type="radio"][data-setting="darkWhen"][value="clock"]').some(i=>i.checked);
 const DRAWERS=[
  {id:'scenes',name:'Scenes',tabs:['scenes'],sets:[
   {name:'Scenes',at:ANY,things:[
    {t:'scenes'},
    {t:'act',name:'Use default theme',sel:'[data-pane="scenes"] [data-rd-action="make-clear"][data-id="theme"]',when:p=>!p.q('input[type="radio"][data-setting="sceneTheme"]:checked')},
    {t:'act',name:'Get more',sel:'[data-pane="scenes"] [data-rd-action="make-get-more"][data-kind="theme"]'}]},
   {name:'Banner',at:{part:BANNER},things:[
    {t:'cells',title:'Banner',key:'bannerSize',cells:[['compact','Small',PIC['banner-compact']],['standard','Medium',PIC['banner-standard']],['large','Tall',PIC['banner-large']]]},
    {t:'act',name:'Your own banner…',sel:'[data-pane="look"] input[type="file"][data-rd-field="art-upload"][data-kind="banner"]'},
    {t:'act',name:'Paste a banner',sel:'[data-pane="look"] [data-rd-action="art-clipboard"][data-kind="banner"]'},
    {t:'parts'},
    {t:'act',name:'Reset to how it came',sel:'[data-rd-action="make-reset"]:not(.ch-make-chip)'}]},
   {name:'Motion',at:{part:BANNER},things:[
    {t:'cells',title:'Motion',key:'motion',from:'panel'},
    {t:'ticks',title:'',items:[['livingArt','Living drawings']]},
    {t:'rows',select:'select[data-rd-field="make-motion"]'},
    {t:'rows',title:'Speed',adjust:'pace'},
    {t:'rows',title:'Land',adjust:'land'},
    {t:'rows',title:'Time',adjust:'time'}]}
  ]},
  {id:'look',name:'Look',tabs:['look'],sets:[
   {name:'Colors',at:ANY,things:[
    {t:'rows',key:'theme',rows:[['light','Light',sun],['dark','Dark',moon]]},
    {t:'cells',title:'Canvas’s pages',key:'darkPages',cells:[['light','Canvas’s own',PIC['pages-light']],['dark','Dark',PIC['pages-dark']]]},
    // (dark-hours.js: the clock's row is named by its hours, which are written under it while it is the one chosen)
    {t:'rows',title:'Dark',key:'darkWhen',get rows(){return [['hand','By hand',plate],['system','With system',screen],['clock',root.ReserveDarkHours?.label?.()||'By the clock',clock]];}},
    {t:'field',title:'Dark from',sel:'input[data-rd-field="dark-hours"][data-end="from"]',w:104,when:BYCLOCK},
    {t:'field',title:'Dark until',sel:'input[data-rd-field="dark-hours"][data-end="to"]',w:104,when:BYCLOCK},
    {
      t:'cells',
      title:'Accent color',
      press:['accent','accent'],
      small:true,
      cells:[['clay','Clay',dab(411,'#A9522F')],['forest','Forest',dab(412,'#367964')],['indigo','Iris',dab(413,'#5F5CCC')],['rose','Rose',dab(414,'#9E4C6C')],['ocean','Ocean',dab(415,'#2F7185')],['amber','Amber',dab(416,'#956821')]]
    },
    {
      t:'cells',
      title:'Page color',
      key:'pageTint',
      small:true,
      cells:[
        ['paper','Paper',sheet(421,'#FAF9F5','#E8E6DC','')],
        ['accent','Accent',sheet(422,'#FBF1EC','#EBCFC3','#A9522F')],
        ['sky','Sky',sheet(423,'#F2F7FC','#D3E2F0','#3F8FCC')],
        ['sage','Sage',sheet(424,'#F3F8F2','#D6E5D3','#5E8F5A')],
        ['lilac','Lilac',sheet(425,'#F7F4FC','#E0D8F0','#8B6FC9')],
        ['blush','Blush',sheet(426,'#FCF4F6','#F0D6DD','#D0607F')],
        ['sand','Sand',sheet(427,'#FBF7EF','#EADFC8','#B98A3E')],
        ['snow','Snow',sheet(428,'#FCFCFD','#E4E6EA','#8A8F98')]
      ]
    },
    {t:'cells',title:'Paper',key:'surfaceStyle',cells:[['paper','Warm paper',PIC['paper-paper']],['clean','Clean',PIC['paper-clean']],['contrast','High contrast',PIC['paper-contrast']]]},
    {t:'act',name:'Reset appearance',sel:'[data-rd-action="preferences-reset-appearance"]'},
    {t:'act',name:'Undo',sel:'[data-rd-action="preferences-undo-appearance"]',late:true}]},
   {name:'Text',at:{part:HEAD},things:[
    {t:'cells',title:'Letters',key:'font',cells:[['system','Modern',aa(431,FONT.system)],['humanist','Humanist',aa(432,FONT.humanist)],['serif','Bookish',aa(433,FONT.serif)]]},
    {t:'cells',title:'Size',key:'textSize',cells:[['standard','Standard',aa(434,UI,19)],['large','Larger',aa(435,UI,27)]]},
    {t:'cells',title:'Reading text',key:'readingFont',cells:[['book','Book serif',aa(436,FONT.serif)],['interface','Same as letters',aa(437,UI)],['easy','Easy read',aa(438,FONT.easy,21,' letter-spacing="1.2"')]]}]},
   {name:'Graphics',at:{part:BANNER},things:[
    {t:'cells',title:'Graphics',key:'graphics',from:'panel'},
    {t:'selects',all:'select[data-rd-field="graphics-detail"]',by:'detail',each:{frames:LISTED,cards:BAR_CARDS}}]}
  ]},
  {id:'home',name:'Home',tabs:['layout'],sets:[
   {name:'Layout',at:HOME,things:[
    {t:'cells',title:'Start from a layout',press:['layout-preset','value'],cells:[['studio','Studio',PIC.studio],['study','Study',PIC.study],['focus','Focus',PIC.focus]]},
    {t:'cells',title:'Order of the three panels',key:'deskOrder',cells:[['context-first','Course first',PIC['context-first']],['work-first','Work first',PIC['work-first']],['stacked','One column',PIC.stacked]]},
    
    {t:'cells',title:'Spacing',key:'density',cells:[['comfortable','Roomy',PIC.comfortable],['compact','Compact',PIC.compact]]},
    {
     t:'cells',
     title:'Canvas’s menu bar',
     key:'canvasNav',
     cells:[['drawn','From the left edge',PIC.drawn],['shown','Full height',PIC.shown],['top','Across the top',PIC.top],['original','Canvas’s own',PIC.original]]
    },
    {t:'act',name:'Reset layout',sel:'[data-rd-action="layout-reset"]'},
    {t:'act',name:'Undo',sel:'[data-rd-action="layout-undo"]',late:true}]},
   {name:'On Home',at:HOME,things:[
    {t:'ticks',title:'What shows',items:[['showBookmarks','Bookmarks shelf'],['showCourseInformation','Course information'],['showProgress','Progress'],['showRecentGrades','Recent scored work'],['greeting','Greeting'],['quickOpen','Open at once']]},
    {
     t:'cells',
     title:'Module outline',
     press:['board-frame','value'],
     when:p=>p.qa('button[data-rd-action="board-frame"][aria-checked="true"]').length>0,
     cells:[['pen','Pen line',PIC.pen],['stitch','Stitched',PIC.stitch],['card','Card',PIC.card],['line','Thin rule',PIC.line],['none','None',PIC.none]]
    },
    {t:'act',name:'Edit Home…',sel:'[data-rd-action="board-edit"]',leaves:true},
    
    {t:'act',name:'Get more',sel:'[data-pane="layout"] [data-rd-action="make-get-more"]'}]},
   {name:'Deadlines',at:DUE,things:[
    {t:'rows',title:'Display deadlines in',select:'select[data-rd-field="preferences-timezone"]'},
    {t:'act',name:'Export calendar',sel:'[data-rd-action="preferences-export-calendar"]'},
    {t:'acts',title:'Calendar feed',items:[['Copy link','[data-rd-action="preferences-feed-copy"]',CAL('copy')],['Google','[data-rd-action="preferences-feed-google"]',CAL('google')],['Apple','[data-rd-action="preferences-feed-apple"]',CAL('apple')],['Outlook','[data-rd-action="preferences-feed-outlook"]',CAL('outlook')]]},
    // (its own two groups only: what a backup said is told in Backups)
    {t:'said',sel:'[data-pane="settings"] [data-art="Daily preferences"]>p[role="status"],[data-pane="settings"] [data-art="Calendar feed"]>p[role="status"]'}]}
  ]},
  {id:'courses',name:'Courses',tabs:['courses'],sets:[
   {name:'Courses',at:{part:RAIL},things:[
    {t:'boxes',title:'Your courses',all:'input[type="checkbox"][data-rd-field="course-visible"]',by:'id',strip:/^Show\s+/},
    {t:'cells',title:'Where your courses are',key:'courseNavigation',cells:[['sidebar','Down the side',PIC.sidebar],['topbar','Across the top',PIC.topbar],['dock','At the bottom',PIC.dock]]},
    {t:'cells',title:'Course cards',key:'courseCardStyle',when:LISTED,cells:[['sketch','Hand-drawn',PIC.sketch],['rounded','Rounded',PIC.rounded],['minimal','Minimal',PIC.minimal]]},
    {t:'ticks',title:'What shows',items:[['showCourseStrip','Course list',LISTED],['showCourseIcons','Course drawings'],['showDeadlinePreview','Next deadlines']]}]},
   {name:'Each course',at:CHOSEN,first:CHOOSER,things:[
    {t:'rows',select:CHOOSER,title:'Course',only:/^\d+$/},
    {t:'field',title:'Name',course:'input[data-rd-field="course-name"]',w:250},
    {t:'colour',title:'Color'},
    {t:'order',title:'Order'},
    {t:'hidden'}]},
   {name:'Artwork',at:COURSE,things:[
    {t:'rows',select:CHOOSER,title:'Course'},
    // (how a banner of your own is fitted and where it is held: there to set once the course has one)
    {t:'rows',select:'select[data-rd-field="art-setting"][data-setting="bannerFit"]',when:OWN_BANNER},
    {t:'rows',select:'select[data-rd-field="art-setting"][data-setting="bannerPosition"]',when:OWN_BANNER},
    {t:'acts',title:'Add a picture',items:[
     ['Banner…','[data-pane="courses"] input[type="file"][data-rd-field="art-upload"][data-kind="banner"]'],
     ['Card…','[data-pane="courses"] input[type="file"][data-rd-field="art-upload"][data-kind="card"]'],
     ['Background…','[data-pane="courses"] input[type="file"][data-rd-field="art-upload"][data-kind="background"]'],
     ['Icon…','[data-pane="courses"] input[type="file"][data-rd-field="art-upload"][data-kind="icon"]'],
     ['Frame…','[data-pane="courses"] input[type="file"][data-rd-field="art-upload"][data-kind="border"]'],
     ['Title…','[data-pane="courses"] input[type="file"][data-rd-field="art-upload"][data-kind="title"]']]},
    {t:'acts',title:'Paste',items:[
     ['Banner','[data-pane="courses"] [data-rd-action="art-clipboard"][data-kind="banner"]'],
     ['Card','[data-pane="courses"] [data-rd-action="art-clipboard"][data-kind="card"]'],
     ['Background','[data-pane="courses"] [data-rd-action="art-clipboard"][data-kind="background"]']]},
    {t:'act',name:'Reset this course’s artwork',sel:'[data-rd-action="course-reset"]'},
    {t:'act',name:'Undo',sel:'[data-pane="courses"] .ch-art-controls [data-rd-action="art-undo"]:not([data-key])',late:true},
    {t:'act',name:'Get more',sel:'[data-pane="courses"] [data-rd-action="make-get-more"][data-kind="course-art"]'}]},
   // (the bar along the bottom has a look of its own: the list has it only while the courses are there, and so has
   //  the bench. Its size is a slider in the list: here, a step smaller and a step larger)
   {name:'Bar',at:{part:BAR},things:[
    {t:'cells',title:'Courses as',key:'dockStyle',from:'panel'},
    {t:'cells',title:'Shelf',key:'dockShelf',from:'panel'},
    {t:'ticks',title:'On the bar',items:[['dockNamesAlways','Names always',ICONS],['dockCounts','Counts'],['dockLively','Lively'],['dockHide','Hide until near']]},
    {t:'step',title:'Size',range:'input[type="range"][data-setting="dockScale"]',by:.1,names:['Smaller','Larger']}]}
  ]},
  {id:'biscuit',name:'Biscuit',tabs:['pet'],sets:[
   {name:'Biscuit',at:{part:PET},things:[
    {t:'features',title:'',ids:['pony'],off:true,as:{pony:'Biscuit'}},
    {t:'boxes',all:'input[type="checkbox"][data-rd-field="pet"][data-key="enabled"]',by:'key',title:''},
    {t:'cells',pet:'roam',from:'panel'},
    {t:'rows',pet:'size',from:'panel'},
    {t:'cells',pet:'knowledge',from:'panel'},
    {t:'field',title:'Name',sel:'input[data-rd-field="pet"][data-key="name"]',w:150},
    {t:'field',title:'Bedtime',sel:'input[type="time"][data-setting="bedtime"]',w:104},
    {t:'act',name:'Get more',sel:'[data-pane="pet"] [data-rd-action="make-get-more"][data-kind="pet"]'},
    {t:'act',name:'Reload Canvas',sel:'#features-reload',late:true,off:'pony'}]},
   {name:'Looks',at:{part:PET},things:[
    {
      t:'cells',
      pet:'coat',
      small:true,
      cells:[['oat','Oat',dab(441,'#F1DEC0')],['chestnut','Chestnut',dab(442,'#C98B5E')],['dapple','Dapple grey',dab(443,'#D9DEE2')],['ink','Ink',dab(444,'#4A4744')],['sage','Sage',dab(445,'#C9D4B4')],['rose','Rose',dab(446,'#F3D3D0')]]
    },
    {
      t:'cells',
      pet:'harness',
      small:true,
      cells:[['red','Red',dab(451,'#E2463B')],['clay','Clay',dab(452,'#D97757')],['gold','Gold',dab(453,'#E2B865')],['forest','Forest',dab(454,'#5E7F45')],['ocean','Ocean',dab(455,'#3F8FCC')],['iris','Iris',dab(456,'#8E63B8')]]
    },
    {t:'rows',pet:'gear',from:'panel',title:''}]},
   {name:'Helps',at:UNSEEN,things:[
    {t:'cells',pet:'nudges',from:'panel'},
    {t:'boxes',all:'input[type="checkbox"][data-rd-field="pet-skill"]',by:'key'},
    {t:'boxes',all:'input[type="checkbox"][data-setting="biscuitOffers"]',by:'setting',title:''},
    {t:'acts',all:'[data-pane="pet"] [data-rd-action="pet-reset-learning"]',by:'rdAction'},
    {t:'act',name:'Undo',sel:'[data-pane="pet"] [data-rd-action="pet-undo"][data-id="learned"]',late:true}]}
  ]},
  
  {id:'features',name:'Features',tabs:['settings','features'],sets:[
   {name:'Pages',at:ANY,things:[
    {t:'cells',title:'How much',pick:v=>`#features-panel button[data-preset="${v}"]`,from:'presets'},
    {t:'features',title:'Pages',ids:['dashboard','planner','grades','materials','course-hub','course-files','review-deck','focus-room','desk','grade-impact']},
    {t:'features',title:'Tools',ids:['tools','course-search','math','gpa','ai','deadline-changes','demo-mode','developer']},
    {t:'act',name:'Reload Canvas',sel:'#features-reload',late:true},
    {t:'act',name:'Retry',sel:'#features-retry',late:true},
    {t:'said',sel:'#features-error'}]},
   {name:'Extras',at:ANY,things:[
    {t:'features',title:'On Canvas’s own pages',ids:['course-nav','native-appearance','pdf','play']},
    {t:'features',title:'Look and drawings',ids:['customization','scene-themes','dark-hours','arrange','canvas-nav','course-art','quick-pack','pony','motion']},
    {t:'ticks',title:'Screen sharing',items:[['demoMode','Demo mode'],['demoCourses','Course names too']]},
    {t:'features',title:'More',rest:true},
    {t:'act',name:'Reload Canvas',sel:'#features-reload',late:true}]},
   {name:'Backups',at:UNSEEN,things:[
    {t:'acts',title:'Backup',items:[
     ['Export my backup','[data-rd-action="preferences-export-backup"]'],
     ['Import backup…','input[type="file"][data-rd-field="preferences-backup"]'],
     ['Undo last restore','[data-rd-action="preferences-recover-backup"]']]},
    {t:'ticks',title:'My other computers',items:[['sync','Same plans there']]},
    {t:'said',sel:'[data-sync="said"]',stands:true},
    {t:'act',name:'Clear it everywhere…',sel:'[data-rd-action="preferences-sync-clear"]'},
    {t:'ask',sel:'[data-sync="ask"]'},
    {t:'act',name:'Get more',sel:'#features-panel button[data-market="open"]'},
    {t:'act',name:'Add from a file…',sel:'input[type="file"][data-rd-field="make-file"]',falls:'settings'},
    {t:'bridge',name:'The full list…'},
    {t:'ask',sel:'[data-pane="settings"] .cz-group .cz-group'},
    {t:'said',sel:'[data-pane="settings"] [data-art="Backups & portability"]>p[role="status"]'}]}
  ]}
 ];
 const NAMED=new Set(DRAWERS.flatMap(d=>d.sets.flatMap(s=>s.things.flatMap(t=>t.t==='features'&&Array.isArray(t.ids)?t.ids:[]))));

 // ---------------------------------------------------------------- the page on the canvas, pressed
 // A press on a part of the page as it stands on the studio's canvas opens the set that part belongs to: the drawer and
 // its set, as their own presses open them (studio-desk.js lays a press over each part that is there, its name on a tag).
 //   part    the part of the page (the first of the list that is there)
 //   drawer  the drawer's id; set: the set's name in it; name: the name on the tag
 //   roams   the part walks about the page (measured again while the pointer is on the canvas)
 //   trim    where it is there, the box in the part that is all of the part that is seen (the dock's shelf: the dock
 //           itself stands taller, with room above the shelf for its tiles to lift into)
 // Not the sets' places turned round: a part opens the set a student would look for there first.
 const PARTS=Object.freeze([
  {part:BANNER,drawer:'scenes',set:'Banner',name:'Banner'},
  {part:'.rd-workspace-heading h1',drawer:'look',set:'Text',name:'Text'},
  {part:RAIL,trim:'.rd-dock-ink',drawer:'courses',set:'Courses',name:'Courses'},       // (down the side, across the top: .rd-course-rail; at the bottom: .rd-dock, its shelf)
  {part:'.rd-course-information',drawer:'home',set:'On Home',name:'On Home'},
  {part:DUE.part,drawer:'home',set:'Deadlines',name:'Deadlines'},
  {part:PET,drawer:'biscuit',set:'Biscuit',name:'Biscuit',roams:true},
  {part:TOOLS,drawer:'features',set:'Pages',name:'Features'}
 ].map(Object.freeze));

 // What the bench does not stand for yet: each is still in the settings as a list ("The full list…" in Features opens
 // it). [which controls, what they are]. The inventory check (tests, and the live check) holds every control of the
 // panel to be either on the bench or named here.
 const PANEL_ONLY=[
  ['[data-rd-action="settings-close"],.cz-tab','the list’s own Done and its tabs (the bench has Done and the drawers)'],
  ['[data-rd-action="make-get-more"]','further doors to the same Market (each drawer keeps one “Get more”)'],
  ['#features-panel button[data-open-feature]','“Open …” beside a feature: a door to a page the top bar and the side list already open'],
  ['input[type="color"][data-rd-field="make-color"]','a scene’s own colours'],
  ['[data-rd-action="make-clear"]','“Use default theme”, the built-in companion’s own row'],
  ['input[data-setting="nightArt"]','Artwork at night'],
  ['textarea,[data-rd-action="art-paste"],[data-rd-action="quick-pack-review"]','a drawing or a pack pasted as text'],
  ['[data-rd-field="kit-name"],[data-rd-action^="kit-"]','kits'],
  ['.ch-legacy-image button,.ch-legacy-image input','the picture an older build saved for a course'],
  ['[data-rd-action="art-template"]','artwork templates'],
  ['[data-use-pack],[data-reset-pack],[data-remove-pack]','added things: Use, Reset, Remove'],
  ['[data-rd-action^="preferences-"][data-rd-action$="-scratchpad"]','the saved scratchpad'],
  ['summary','the list’s folded parts (what is inside them is counted by itself)'],
  ['a[href]','links out of the list']
 ];
 // (a course's name, colour and place, the companion's name and bedtime are written on the bench itself)
 const NOT_YET=[];

 // ---------------------------------------------------------------- where a change shows
 // Every control the bench stands for has a place: the page of the workspace its change shows on, and the part of that
 // page. The studio's canvas shows that page when the control is pressed (studio-desk.js), whatever page it was on.
 //   tab     a tab of the workspace, or a list of them: the canvas stays where it is when it is on one of them, else
 //           the first that is there is shown. No tab: every page shows the change.
 //   part    the part of the page that changes (the first of the list that is there): the canvas goes close to it
 //   course  the course chosen in Artwork is opened first (its banner, its card)
 //   on      'canvas': the change shows only on Canvas's own pages (the card such a thing stands in is named for
 //           it); 'room': only in the rooms (Review, Focus), where the studio does not go; 'none': there is nothing
 //           to see (a file that is saved, a habit of the companion's). Nothing moves.
 //   else    [what on the page keeps the part away, the page's own words for it]: where the part is not on the
 //           page for that reason, the bench says so in a note ("Grades are hidden").
 //   sure    the control is that part's own (the companion's coat, where it goes): the canvas goes close to the
 //           part even where no change of its drawing is found
 //   whole   what the control changes is the part itself (the bar's shelf), so all of the part is looked at, not
 //           the one piece of it whose drawing happened to change with it
 //   next    the part looked at where the first is not on the page, or nothing of it changed (letters: the rows of
 //           the work list, else the heading)
 //   first   of several parts found (the rows of a list), only the first so many are looked at and measured
 //   waits   the change waits for Canvas to reload (a feature): the page is shown, and the canvas goes no closer
 // A control is looked up by what it is (its setting, its feature, its action, its field); one that is not listed has
 // its thing's place, or its set's. The tests hold every control on the bench to have one.
 const PLACE={
  setting:{
   theme:ANY,
   darkPages:CANVAS,
   pageTint:ANY,
   surfaceStyle:ANY,
   sceneTheme:ANY,
   density:ANY,
   graphics:ANY,
   motion:ANY,
   courseNavigation:ANY,
   livingArt:{part:BANNER},
   bannerSize:{part:BANNER},
   font:{part:WORK,first:4,next:HEAD},textSize:{part:WORK,first:4},greeting:{part:HEAD},readingFont:{tab:['work','assignments'],part:'.rd-instructions'},
   showCourseStrip:{part:RAIL},showCourseIcons:{part:'.rd-course-rail,.rd-assignment-course'},showDeadlinePreview:{part:RAIL},courseCardStyle:{part:RAIL},
   showBookmarks:{tab:['work','assignments'],part:'.rd-bookmarks'},
   showCourseInformation:{tab:'work',part:'.rd-course-information'},
   showProgress:{tab:'work',part:'.rd-widget-rings'},
   showRecentGrades:{tab:'work',part:'[data-rd-key="recent-grades"]',else:['.rd-toolbar .rd-grade-switch input:not(:checked)','Grades are hidden']},
   deskOrder:HOME,quickOpen:UNSEEN,biscuitOffers:UNSEEN,bedtime:UNSEEN,canvasNav:{part:'#header'},bannerFit:COURSE,bannerPosition:COURSE,
   dockStyle:{part:BAR,sure:true},
   dockShelf:{part:BAR,sure:true,whole:true},
   dockScale:{part:BAR,sure:true},
   dockNamesAlways:{part:BAR,sure:true},
   dockCounts:{part:BAR,sure:true},
   dockLively:{part:BAR,sure:true},
   dockHide:{part:BAR,sure:true},
   darkWhen:ANY,
   demoMode:ANY,
   demoCourses:ANY,
   sync:UNSEEN
  },
  feature:{
   dashboard:HOME,
   'deadline-changes':{tab:'work',part:'.rd-work-column'},
   planner:{tab:'plan'},
   grades:{tab:'grades'},
   materials:{tab:'materials'},
   'course-hub':{tab:['hub','inbox']},
   'course-files':{tab:'hub'},
   math:{part:TOOLS},
   gpa:{part:TOOLS},
   tools:{part:TOOLS},
   'course-search':{part:TOOLS},
   ai:{part:TOOLS},
   developer:{part:TOOLS},
   customization:ANY,
   'scene-themes':ANY,
   arrange:HOME,
   'course-art':{part:RAIL},
   'quick-pack':UNSEEN,
   pony:{part:PET},
   motion:{part:BANNER},
   'canvas-nav':{part:'#header'},
   'course-nav':CANVAS,
   'native-appearance':CANVAS,
   pdf:CANVAS,
   play:CANVAS,
   'focus-room':{part:'.rd-toolbar .rd-tb-tool'},
   desk:{part:'.rd-toolbar .rd-desk-split'},
   'review-deck':{part:'.rd-workspace-tab[data-tab="review"]'},
   'grade-impact':{tab:'grades'},
   'dark-hours':ANY,
   'demo-mode':ANY
  },
  action:{
   accent:ANY,
   'preferences-reset-appearance':ANY,
   'preferences-undo-appearance':ANY,
   'make-reset':ANY,
   'make-select':ANY,
   'make-clear':ANY,
   'megapack-get':ANY,
   'megapack-remove':ANY,
   'board-frame':{tab:'work',part:MODULES},
   'layout-preset':HOME,
   'layout-reset':HOME,
   'layout-undo':HOME,
   'board-edit':HOME,
   'course-reset':COURSE,
   'art-undo':COURSE,
   'course-up':{part:RAIL},
   'course-down':{part:RAIL},
   'preferences-export-calendar':UNSEEN,
   'preferences-feed-copy':UNSEEN,
   'preferences-feed-google':UNSEEN,
   'preferences-feed-apple':UNSEEN,
   'preferences-feed-outlook':UNSEEN,
   'preferences-export-backup':UNSEEN,
   'preferences-recover-backup':UNSEEN,
   'preferences-sync-clear':UNSEEN,
   'preferences-sync-on':UNSEEN,
   'preferences-sync-wipe':UNSEEN,
   'preferences-sync-cancel':UNSEEN,
   'make-get-more':UNSEEN,
   'pet-reset-learning':UNSEEN,
   'pet-undo':UNSEEN
  },
  field:{
   'course-visible':{part:RAIL},
   'course-name':{part:RAIL},
   'course-color':{part:RAIL},
   'customize-course':CHOSEN,
   'make-motion':{part:BANNER},
   'megapack-adjust':{part:BANNER},
   'graphics-detail':{part:BANNER},
   'dark-hours':ANY,
   'preferences-timezone':DUE,
   'preferences-backup':UNSEEN,
   'make-file':UNSEEN,
   'pet-skill':UNSEEN
  },
  part:{background:ANY,frames:ANY,icons:ANY,banner:{part:BANNER},title:{part:HEAD},card:{part:RAIL},panel:{tab:'work',part:MODULES}},
  art:{banner:{part:BANNER},title:{part:HEAD},card:{part:RAIL},icon:{part:RAIL},border:{part:RAIL},background:ANY},
  pet:{nudges:UNSEEN,knowledge:UNSEEN},
  // (a graphics detail that is the courses' own, their frames and their cards: the courses; the rooms' life and
  //  detail show in the rooms only; the others: the banner)
  detail:{frames:{part:RAIL},cards:{part:RAIL},life:ROOM,rooms:ROOM}
 };
 const has=(table,key)=>key!=null&&Object.prototype.hasOwnProperty.call(table,key)?table[key]:null;
 function place(control,thing,set){
  const el=control&&control.el!==undefined?control.el:control,d=el?.dataset||{},within=sel=>{try{return !!el?.closest?.(sel);}catch{return false;}};
  let at=null;
  if(el){
   const course=within('[data-pane="courses"]');
   if(d.rdField==='pet')at=has(PLACE.pet,d.key)||{part:PET,sure:true};
   else if(d.rdField==='make-part')at=has(PLACE.part,d.part)||ANY;
   else if(d.rdField==='graphics-detail')at=has(PLACE.detail,d.detail)||has(PLACE.field,'graphics-detail');
   else if(d.rdField==='art-upload'||d.rdAction==='art-clipboard'){at=has(PLACE.art,d.kind)||ANY;if(course)at={...at,tab:'work',course:true};}
   else if(d.id&&within('#features-panel')){at=has(PLACE.feature,d.id);if(at?.part)at={...at,waits:true};}
   else if(d.preset&&within('#features-panel'))at=ANY;
   else at=has(PLACE.setting,d.setting)||has(PLACE.action,d.rdAction)||has(PLACE.field,d.rdField)||(within('[data-pane="pet"]')?{part:PET}:null);
  }
  return at||thing?.at||set?.at||null;
 }

 // ---------------------------------------------------------------- the panel, as the bench reads it
 // (node: the panel's own element; every question is asked of it afresh, since the page redraws it whenever it likes)
 const esc=v=>String(v).replace(/["\\]/g,'\\$&'),safe=v=>String(v??'').replace(/[^\w-]/g,'');
 function reader(node){
  const q=sel=>{try{return node?.querySelector?.(sel)||null;}catch{return null;}},qa=sel=>{try{return [...(node?.querySelectorAll?.(sel)||[])];}catch{return [];}};
  const radio=(key,value)=>q(`input[type="radio"][data-setting="${esc(key)}"][value="${esc(value)}"]`);
  return {q,qa,radio,
   check:key=>q(`input[type="checkbox"][data-setting="${esc(key)}"]`),
   button:(action,attr,value)=>q(`button[data-rd-action="${esc(action)}"][data-${esc(attr)}="${esc(value)}"]`),
   pet:(key,value)=>q(`input[type="radio"][data-rd-field="pet"][data-key="${esc(key)}"][value="${esc(value)}"]`),
   value:key=>{const on=q(`input[type="radio"][data-setting="${esc(key)}"]:checked`);return on?on.value:null;}};
 }
 const pressed=el=>!!el&&(el.matches?.('input')?el.checked:el.getAttribute('aria-pressed')==='true'||el.getAttribute('aria-checked')==='true');
 const gone=el=>!el||el.disabled===true;
 const text=el=>(el?.textContent||'').replace(/\s+/g,' ').trim();
 const words=el=>(el?.closest?.('label')?.querySelector?.('strong')?.textContent||el?.getAttribute?.('aria-label')||el?.textContent||el?.closest?.('label')?.textContent||'').replace(/\s+/g,' ').trim();
 const unseen=el=>!el||el.hidden===true||!!el.closest?.('[hidden]');
 // (is this feature running on the page as it stands: what was only just ticked runs after Canvas is reloaded)
 const running=id=>!root.ReserveFeatures||!!root.ReserveFeatures.enabled?.(id);
 // One choice of a list (a <select>), as a control of its own: chosen when the list is at it; a press sets the list
 // there and tells the panel, as the list itself would.
 // (a control given a value as if it had been typed or picked there: the page hears both)
 function fire(c){
  try{const Ev=c.ownerDocument?.defaultView?.Event||root.Event;c.dispatchEvent(new Ev('input',{bubbles:true}));c.dispatchEvent(new Ev('change',{bubbles:true}));}catch{}
 }
 // which course the list is at (none: all courses, the theme)
 const chosen=panel=>{const v=panel.q(CHOOSER)?.value||'';return /^\d+$/.test(v)?v:'';};
 // A set that is about one course (its name, its colour) opens on a course: the one the list is at, else the first
 // that shows on the page.
 function settle(set,node){
  if(!set?.first)return false;
  const panel=reader(node),list=panel.q(set.first);if(!list||/^\d+$/.test(list.value||''))return false;
  const ids=[...(list.options||[])].map(o=>o.value).filter(v=>/^\d+$/.test(v)),id=ids.find(i=>panel.q('input[data-rd-field="course-visible"][data-id="'+i+'"]')?.checked!==false)||ids[0];
  if(!id)return false;choice(list,id).click();return true;
 }
 function choice(list,value){
  if(!list)return null;
  return {el:list,matches:()=>false,get disabled(){return list.disabled===true;},getAttribute:name=>name==='aria-checked'?String(list.value===value):null,
   click(){
     if(list.disabled||list.value===value)return;
     list.value=value;
     const Ev=list.ownerDocument?.defaultView?.Event||root.Event;
     list.dispatchEvent(new Ev('change',{bubbles:true}));
   }};
 }
 // The panel's own small drawing for a choice, set into a 60 x 40 picture: only where it is a plain drawing (one that
 // needs the panel's own styles to look right is not taken).
 function lent(art){
  try{
   if(!art||art.closest?.('.pet'))return '';
   const vb=(art.getAttribute('viewBox')||'').trim().split(/[\s,]+/).map(Number);if(vb.length!==4||!(vb[2]>0)||!(vb[3]>0))return '';
   const k=Math.min(56/vb[2],38/vb[3]),w=vb[2]*k,h=vb[3]*k,copy=art.cloneNode(true);
   for(const [name,value] of [['x',R(30-w/2)],['y',R(20-h/2)],['width',R(w)],['height',R(h)]])copy.setAttribute(name,value);
   copy.removeAttribute('class');copy.removeAttribute('style');
   return `<g class="lent" color="${C.ink}">${copy.outerHTML}</g>`;
  }catch{return '';}
 }

 // ---------------------------------------------------------------- the things, as drawings
 // Each: {id, kind, label, w, vb, svg, rot, parts:[{label, role, x, y, w, h, svg, find()}]} (a part with whole:true
 // is the thing itself: its drawing is the thing's). find() gives the panel's control for that part as it is now (the
 // studio asks it for the part's state, and presses it). dry: only what would stand there, nothing drawn (which sets
 // have anything, which controls are reached); all: also what is out of sight just now (a slab that only stands when
 // there is something to press it for).
 const BLANK={w:0,h:0,rot:0,vb:[0,0,0,0],svg:''};
 // a look that was added, as the settings' list draws it small (make-your-own.js, themeMini): its own colours, and
 // its banner if it has one. Read from the list's row, so the bench shows what the list shows.
 const HEX=/^#[0-9a-f]{6}$/i,hue=(el,re,or)=>{const m=(el?.getAttribute?.('style')||'').match(re);return m&&HEX.test(m[1])?m[1]:or;};
 function miniOf(row){
  const pv=row?.querySelector?.('.ch-make-preview');if(!pv)return null;
  const lines=[...row.querySelectorAll('.ch-mini-card .ch-mini-lines i')],top=(row.querySelector('.ch-mini-top')?.getAttribute('style')||'').match(/background-image:\s*url\("?([^")]+)"?\)/);
  return {bg:hue(pv,/background:\s*(#[0-9a-f]{6})/i,'#FAF9F5'),line:hue(pv,/border:[^;]*?(#[0-9a-f]{6})/i,'#D9D4CA'),surface:hue(row.querySelector('.ch-mini-card'),/background-color:\s*(#[0-9a-f]{6})/i,'#FFFFFF'),
   ink:hue(lines[0],/background:\s*(#[0-9a-f]{6})/i,'#141413'),accent:hue(lines[1],/background:\s*(#[0-9a-f]{6})/i,'#A9522F'),top:top&&/^(data:image\/|blob:|chrome-extension:|moz-extension:)/.test(top[1])?top[1]:''};
 }
 function miniArt(m,clip){
  const y=m.top?30:12,bar=(x,yy,w,c)=>`<path d="M${x} ${yy}h${w}" stroke="${c}" stroke-width="2.4" stroke-linecap="round" fill="none"/>`;
  return `<clipPath id="${clip}"><path d="M0 0H120V76H0Z"/></clipPath><g clip-path="url(#${clip})"><rect width="120" height="76" fill="${m.bg}"/>`
   +(m.top?`<image href="${E(m.top)}" x="0" y="0" width="120" height="24" preserveAspectRatio="xMidYMid slice"/>`:'')
   +[0,1].map(i=>`<rect x="${8+i*56}" y="${y}" width="48" height="22" rx="2" fill="${m.surface}" stroke="${m.line}"/>`+bar(14+i*56,y+8,30,m.ink)+bar(14+i*56,y+15,20,i?m.line:m.accent)).join('')
   +`<rect x="8" y="${y+27}" width="104" height="${m.top?13:30}" rx="2" fill="${m.surface}" stroke="${m.line}"/>`+bar(14,y+34,44,m.accent)+(m.top?'':bar(14,y+42,72,m.line)+bar(14,y+49,56,m.line))+'</g>';
 }
 function build(drawer,set,node,art,{dry=false,all=false,pack=-1,onPack=null,tell=''}={}){
  const panel=reader(node),out=[],things=drawer.sets[set]?.things||[];let seed=500+DRAWERS.indexOf(drawer)*97+set*41;
  const draw=dry?
   {card:(s,o)=>({...BLANK,opt:[...(o.rows||o.cells||[]),...(o.field?[0]:[])].map(()=>({x:0,y:0,w:0,h:0,svg:''}))}),easel:()=>BLANK,slab:()=>BLANK,note:()=>BLANK}:
   {card,easel,slab,note};
  // (the cards of one set are one height: each is kept as it was asked for, and drawn again as tall as the tallest)
  const cards=[];
  const cardOf=(id,opts,list)=>{
   const s=seed,
    thing={
     id,
     kind:'card',
     label:opts.title||list.map(o=>o.name).join(', '),
     group:opts.ticks||opts.acts?'group':'radiogroup',
     look:(opts.rows||opts.cells||[]).map(r=>(r.name||'')+(r.dot||'')).join('/')
    };
   const take=it=>{
    thing.w=it.w;
    thing.vb=it.vb;
    thing.svg=it.svg;
    thing.rot=it.rot;
    thing.parts=it.opt.map((o,i)=>
     ({
      label:list[i].name,
      role:list[i].role,
      x:o.x,
      y:o.y,
      w:o.w,
      h:o.h,
      svg:o.svg,
      find:list[i].find,
      ...(list[i].role==='textbox'?{field:true,type:list[i].type||'text',max:list[i].max||100,hex:!!list[i].hex}:{}),
      ...(list[i].also?{also:list[i].also}:{})
     }));
    return it;
   };
   const it=take(draw.card(s,opts));out.push(thing);cards.push({h:it.h||0,again:H=>take(draw.card(s,{...opts,minH:H}))});
  };
  const slabOf=(id,name,find,more={})=>{
    const it=draw.slab(name,{seed});
    out.push({id,kind:'slab',label:name,w:it.w,vb:it.vb,svg:it.svg,...more,parts:[{label:name,role:'button',whole:true,find,...(more.bridge?{bridge:true}:{})}]});
  };
  const noteOf=(id,words,title='',more={})=>{
    const it=draw.note(seed,words,{title,max:title?420:300,most:4});
    out.push({id,kind:'note',group:'note',label:(title?title+'. ':'')+words,w:it.w,vb:it.vb,svg:it.svg,...more,parts:[]});
  };
  // (a name is shown whole: the kit lays one too long for a line on two, so the full course list shows)
  const brief=name=>name;
  // a course's own short name as the page has it, and its colour, where the panel gives them
  const shortOf=el=>el?.dataset?.short||'',dotOf=el=>/^#[0-9a-f]{6}$/i.test(el?.dataset?.color||'')?el.dataset.color:'';
  // the panel's own heading over a control
  const headOf=el=>{
    for(let g=el?.closest?.('.cz-group,details,section,fieldset'),i=0;g&&i<4;g=g.parentElement?.closest?.('.cz-group,details,section,fieldset'),i++){
      const h=[...g.children].find(c=>/^(H3|H4|SUMMARY|LEGEND)$/.test(c.tagName))||g.querySelector(':scope > header h3');
      if(h&&text(h))return text(h);
    }
    return '';
  };
  // a list as a card of rows, its own choices under its own title
  const listCard=(id,get,title,only)=>{
   const list=get();if(!list)return;
   const rows=[...(list.options||[])].map(o=>({value:o.value,name:text(o),short:shortOf(o)||text(o),dot:dotOf(o)})).filter(o=>o.name&&(!only||only.test(o.value)));
   if(rows.length<(only?1:2))return;
   cardOf(
    id,
    {title:title||list.getAttribute('aria-label')||text(list.closest('label')?.querySelector('span'))||'',rows:rows.map(o=>({name:o.short,...(o.dot?{dot:o.dot}:{})}))},
    rows.map(o=>({name:o.name,role:'radio',find:()=>choice(get(),o.value)})));
  };
  for(const [n,spec] of things.entries()){
   seed+=13;const n0=out.length;
   try{
    if(spec.when&&!all&&!spec.when(panel))continue;
    if(spec.t==='scenes'){
     // The scenes stand in their packs, as the list has them: its own heads (Holiday pack, Seasonal pack, Everyday pack,
     // Megapack, Teammate pack), then what was added (Installed pack, Market pack, Saved looks). A card names the packs;
     // the pack that is shown stands beside it, "None" first. pack: which one is shown (none given: the one that holds
     // the scene that is on). all: every pack's scenes (what the bench reaches).
     const packs=[],free=[];let cur=null;const box=panel.q('.cz-scenes');
     for(const el of box?[...box.children]:[]){
      if(el.matches?.('.cz-choice-head')){cur={name:text(el),items:[]};packs.push(cur);continue;}
      const radio=el.querySelector?.('input[type="radio"][data-setting="sceneTheme"]'),get=el.matches?.('button[data-rd-action="megapack-get"]')?el:null;
      if(!radio&&!get)continue;
      const value=radio?radio.value:'train',name=text(el.querySelector('strong'))||value||'None',src=el.querySelector('img')?.getAttribute('src')||'';
      // (Soul Passage while its files are not on this computer: a press starts the download; coming down, its name says how far)
      const far=get?(get.getAttribute('aria-label')||'').match(/(\d+) percent/):null;
      const item=radio?{id:'scene:'+value,value,name,src,role:'radio',find:()=>panel.radio('sceneTheme',value)}
       :{id:'get:'+value,name,shown:far?name+' '+far[1]+'%':'Get '+name,label:get.getAttribute('aria-label')||name,src,role:'button',find:()=>panel.q('button[data-rd-action="megapack-get"]')};
      item.chips=[...el.querySelectorAll('.ch-make-actions button[data-rd-action]')].map(b=>{
       const action=safe(b.dataset.rdAction);
       return {action,name:b.getAttribute('aria-label')||text(b),find:()=>panel.q(`.cz-scenes .cz-mega .ch-make-actions button[data-rd-action="${action}"]`)};
      });
      (cur?cur.items:free).push(item);
     }
     for(const listEl of panel.qa('[data-pane="scenes"] .ch-make-list')){
      const label=listEl.getAttribute('aria-label')||'',added={name:text(listEl.querySelector('.cz-choice-head'))||label||'Added',items:[]};
      for(const row of listEl.querySelectorAll('.cz-choice[data-pack-id]')){
       const pid=safe(row.dataset.packId),b=row.querySelector('button[data-rd-action="make-select"]');if(!pid||!b)continue;
       const within=`[data-pane="scenes"] .ch-make-list[aria-label="${esc(label)}"] .cz-choice[data-pack-id="${pid}"]`;
       added.items.push({
        id:'pack:'+label+':'+pid,
        name:text(b.querySelector('strong'))||pid,
        src:b.querySelector('img')?.getAttribute('src')||'',
        mini:miniOf(b),
        role:'radio',
        find:()=>panel.q(within+' button[data-rd-action="make-select"]'),
        chips:[...row.querySelectorAll('button[data-rd-action]')].filter(x=>x!==b).map(x=>{
         const action=safe(x.dataset.rdAction);
         return {action,name:x.getAttribute('aria-label')||text(x)+' '+(text(b.querySelector('strong'))||''),find:()=>panel.q(`${within} button[data-rd-action="${action}"]`)};
        })});
      }
      if(added.items.length)packs.push(added);
     }
     if(!packs.length&&!free.length)continue;
     const on=packs.findIndex(p=>p.items.some(it=>pressed(it.find()))),shown=Math.max(0,Math.min(packs.length-1,Number.isInteger(pack)&&pack>=0?pack:on));
     if(packs.length>1){
      // (a row of the card is a press of the bench's own: it changes which pack stands there, nothing in the settings)
      const list=packs.map((p,i)=>({name:p.name,role:'radio',find:()=>({el:null,matches:()=>false,disabled:false,getAttribute:n=>n==='aria-checked'?String(i===shown):null,click(){
       try{onPack?.(i);}catch{}
      }})}));
      cardOf('packs',{title:'Packs',rows:list.map(o=>({name:brief(o.name)}))},list);
     }
     const items=[...free,...(all?packs.flatMap(p=>p.items):packs[shown]?.items||[])];
     items.forEach((it,i)=>{
      const baked=it.value!==undefined?art?.looks?.find(l=>l.scene===it.value):null,name=baked?.name||it.name,label=it.label||name;
      if(baked){out.push({id:it.id,kind:'easel',flow:'scenes',label,w:124,vb:baked.vb,svg:baked.svg,parts:[{label,role:it.role,whole:true,find:it.find}]});return;}
      const clip=`sb${i}`,picture=it.src?`<clipPath id="${clip}"><path d="M0 0H120V76H0Z"/></clipPath><image href="${E(it.src)}" x="0" y="0" width="120" height="76" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clip})"/>`:it.mini&&!dry?miniArt(it.mini,clip):'';
      const e=draw.easel(113+i*11,it.shown||name,picture,i);
      out.push({id:it.id+(it.shown?':'+it.shown:''),kind:'easel',flow:'scenes',label,w:e.w||124,vb:e.vb,svg:e.svg,parts:[{label,role:it.role,whole:true,find:it.find}]});
     });
     // what a scene carries of its own, as the list has it beside the scene: Reset once it was changed, Remove once it
     // was added (a saved look: Preview, Undo)
     const chips=items.flatMap(it=>(it.chips||[]).filter(chip=>chip.action&&chip.name).map(chip=>({it,chip})));
     if(chips.length>2&&!all){
      const WORD={'make-remove':'Remove','megapack-remove':'Remove','make-reset':'Reset','make-review':'Preview','make-undo':'Undo'},by=new Map();
      for(const {it,chip} of chips){
       const word=WORD[chip.action]||chip.name.split(' ')[0];
       if(!by.has(word))by.set(word,[]);
       by.get(word).push({name:chip.name,short:it.name,role:'button',find:chip.find});
      }
      for(const [word,list] of by){seed+=3;cardOf('chips:'+word,{title:word,acts:true,rows:list.map(o=>({name:brief(o.short)}))},list);}
     }else for(const {it,chip} of chips){seed+=3;slabOf('chip:'+it.id+':'+chip.action,chip.name,chip.find);}
     continue;
    }
    if(spec.t==='act'){
     // (late: a slab that only stands once there is something to press it for; it is told to the layout as an arrival,
     //  which gives it a place that moves nothing that stood there)
     const find=()=>panel.q(spec.sel);if(all?!find():unseen(find())||(spec.off&&running(spec.off)))continue;
     slabOf('act:'+spec.sel,spec.name,find,{leaves:!!spec.leaves,falls:spec.falls||'',...(spec.late?{late:true}:{})});continue;
    }
    // a card of ticks, one for each of the panel's boxes that match (their own names, under the panel's own heading)
    if(spec.t==='boxes'){
     const boxes=panel.qa(spec.all).filter(b=>!unseen(b)&&safe(b.dataset?.[spec.by]));if(!boxes.length)continue;
     const list=boxes.map(box=>{
      const id=safe(box.dataset[spec.by]),name=words(box).replace(spec.strip||/^$/,'');
      return {name,short:shortOf(box)||name,dot:dotOf(box),role:'checkbox',find:()=>panel.qa(spec.all).find(x=>safe(x.dataset?.[spec.by])===id)||null};
     }).filter(o=>o.name);
     if(!list.length)continue;
     cardOf('boxes:'+spec.all,{title:spec.title??headOf(boxes[0]),ticks:true,rows:list.map(o=>({name:o.short,...(o.dot?{dot:o.dot}:{})}))},list);continue;
    }
    // a card of rows, each a press (the panel's buttons and file choosers that are there), under the bench's own title
    if(spec.t==='acts'&&spec.items){
     const list=spec.items.map(([name,sel,pic])=>({name,pic,role:'button',find:()=>panel.q(sel)})).filter(o=>all?o.find():!unseen(o.find()));
     if(!list.length)continue;cardOf('acts:'+spec.title,{title:spec.title,acts:true,rows:list.map(o=>({name:o.name,...(o.pic&&!dry?{icon:o.pic()}:{})}))},list);continue;
    }
    if(spec.t==='acts'){
     for(const el of panel.qa(spec.all)){
      const id=safe(el.dataset?.[spec.by]),name=el.getAttribute('aria-label')||text(el);if(!id||!name||unseen(el))continue;
      seed+=3;
      slabOf('act:'+spec.all+':'+id,name,()=>panel.qa(spec.all).find(x=>x.dataset?.[spec.by]===id)||null,{leaves:!!spec.leaves});
     }
     continue;
    }
    // a strip to write on: the panel's own box (a name, a time), written here as it would be there. course: the
    // box of the course that is chosen; none chosen: no strip
    if(spec.t==='field'){
     const find=()=>{const id=chosen(panel);return spec.course?(id?panel.q(spec.course+'[data-id="'+id+'"]'):null):panel.q(spec.sel);},el=find();
     if(all?!(el||(spec.course&&panel.q(spec.course))):unseen(el))continue;
     cardOf(
      'field:'+spec.title+':'+(spec.course||spec.sel),
      {title:spec.title,field:{w:spec.w||168}},
      [{name:spec.title,role:'textbox',type:el?.type==='time'?'time':'text',max:+(el?.getAttribute?.('maxlength')||0)||100,find,...(all&&spec.course?{also:()=>panel.qa(spec.course)}:{})}]);
     continue;
    }
    // the chosen course's colour: the page's own eight, as dabs, and a strip for any other (#RRGGBB)
    if(spec.t==='colour'){
     const ALL='input[data-rd-field="course-color"]',get=()=>{const id=chosen(panel);return id?panel.q(ALL+'[data-id="'+id+'"]'):null;};
     if(all?!panel.q(ALL):unseen(get()))continue;
     const same=hex=>(get()?.value||'').toLowerCase()===hex;
     const dabOf=hex=>({get el(){
      return get();
     },matches:()=>false,get disabled(){
      const c=get();
      return !c||c.disabled===true;
     },getAttribute:n=>n==='aria-checked'?String(same(hex)):null,click(){const c=get();if(!c||c.disabled||same(hex))return;c.value=hex;fire(c);}});
     const list=HUES.map(([hex,name])=>({name,role:'radio',find:()=>dabOf(hex)}));
     list.push({name:'Color code',role:'textbox',type:'text',max:7,hex:true,find:get,...(all?{also:()=>panel.qa(ALL)}:{})});
     cardOf('colour',{title:spec.title,small:true,cells:HUES.map(([hex],i)=>({name:'',pic:dry?'':dab(461+i,hex)()})),field:{w:104}},list);continue;
    }
    // the chosen course's place among the courses: one earlier, one later (the list's own two arrows), named by the
    // way the courses run on the page: up and down in the list at the side, left and right across the top and in the bar
    if(spec.t==='order'){
     const ALL=dir=>'button[data-rd-action="course-'+dir+'"]',get=dir=>()=>{const id=chosen(panel);return id?panel.q(ALL(dir)+'[data-id="'+id+'"]'):null;};
     if(all?!panel.q(ALL('up')):unseen(get('up')())&&unseen(get('down')()))continue;
     const across=(picked(panel,'courseNavigation')||'sidebar')!=='sidebar';
     const list=[[across?'Left':'Up','up'],[across?'Right':'Down','down']].map(([name,dir])=>({name,role:'button',find:get(dir),...(all?{also:()=>panel.qa(ALL(dir))}:{})}));
     cardOf('order',{title:spec.title,acts:true,rows:list.map(o=>({name:o.name}))},list);continue;
    }
    // a slider of the list's, as two steps: one smaller, one larger, each given to the slider as a hand would move it
    if(spec.t==='step'){
     const get=()=>panel.q(spec.range);if(all?!get():unseen(get()))continue;
     const lim=(c,k,d)=>{const v=parseFloat(c.getAttribute(k));return Number.isFinite(v)?v:d;},now=c=>{const v=parseFloat(c.value);return Number.isFinite(v)?v:lim(c,'min',0);};
     const next=(c,dir)=>Math.max(lim(c,'min',0),Math.min(lim(c,'max',1),Math.round((now(c)+dir*spec.by)*100)/100));
     const stepOf=dir=>({get el(){
      return get();
     },matches:()=>false,get disabled(){
      const c=get();
      return !c||c.disabled===true||next(c,dir)===now(c);
     },getAttribute:()=>null,click(){const c=get();if(!c||c.disabled)return;const v=next(c,dir);if(v===now(c))return;c.value=String(v);fire(c);}});
     const list=[[spec.names[0],-1],[spec.names[1],1]].map(([name,dir])=>({name,role:'button',find:()=>stepOf(dir),...(all?{also:()=>panel.qa(spec.range)}:{})}));
     cardOf('step:'+spec.range,{title:spec.title,acts:true,rows:list.map(o=>({name:o.name}))},list);continue;
    }
    // (the chosen course is not on the page: what is changed here cannot be seen until it is ticked in Courses)
    if(spec.t==='hidden'){
     const id=chosen(panel),tick=id?panel.q('input[data-rd-field="course-visible"][data-id="'+id+'"]'):null;
     if(!all&&!dry&&tick&&tick.checked===false)noteOf('hidden:'+id,'Not on the page',shortOf(tick)||'',{late:true});continue;
    }
    if(spec.t==='bridge'){slabOf('bridge',spec.name,()=>({el:null,matches:()=>false,getAttribute:()=>null,disabled:false,click(){}}),{bridge:true});continue;}
    // (stands: a note that is always there, what a list of the panel is at just now; any other note is an arrival)
    if(spec.t==='said'){
      const el=panel.q(spec.sel),said=text(el);
      if(unseen(el)||!said)continue;
      noteOf('said:'+spec.sel+':'+said,said,spec.head?panel.q(spec.head)?.getAttribute('aria-label')||'':'',spec.stands?{}:{late:true});
      continue;
    }
    if(spec.t==='ask'){
     const el=panel.q(spec.sel);if(unseen(el))continue;
     const title=text(el.querySelector('h4,h3')),said=[...el.querySelectorAll('p,li')].map(text).filter(Boolean).join(' ');if(!title&&!said)continue;
     noteOf('ask:'+title+':'+said,said,title,{late:true});
     for(const b of el.querySelectorAll('button[data-rd-action]')){
       const action=safe(b.dataset.rdAction),name=text(b);
       if(!action||!name)continue;
       seed+=3;
       slabOf('ask:'+action,name,()=>panel.q(spec.sel+' button[data-rd-action="'+action+'"]'),{late:true});
     }
     continue;
    }
    if(spec.t==='selects'){
     for(const el of panel.qa(spec.all)){
      const id=safe(el.dataset?.[spec.by]);
      if(!id)continue;
      if(!all&&spec.each?.[id]&&!spec.each[id](panel))continue;
      seed+=3;
      listCard('select:'+spec.by+':'+id,()=>panel.qa(spec.all).find(x=>x.dataset?.[spec.by]===id)||null);
     }
     continue;
    }
    // a card of ticks for the features it names, in its own order, under its own title ('rest': every feature no card names;
    // 'off': only those not running on this page, so the drawer whose things need a feature holds that feature's switch
    // and is never shut; 'as': the name the drawer gives one)
    if(spec.t==='features'){
     const ids=panel.qa('#features-panel button[data-id]').map(b=>safe(b.dataset.id)).filter((id,i,a)=>id&&a.indexOf(id)===i).filter(id=>spec.rest?!NAMED.has(id):spec.ids.includes(id)).filter(id=>
      all||!spec.off||!running(id));
     if(!spec.rest)ids.sort((x,y)=>spec.ids.indexOf(x)-spec.ids.indexOf(y));
     const list=ids.map(id=>{
      const find=()=>panel.q(`#features-panel button[data-id="${id}"]`),b=find();
      return {name:spec.as?.[id]||b?.getAttribute('aria-label')||text(b?.closest('li')?.querySelector('b'))||id,role:'checkbox',find};
     }).filter(o=>o.name);
     if(!list.length)continue;seed+=3;cardOf('features:'+(spec.rest?'rest':spec.ids[0]),{title:spec.title||'',ticks:true,rows:list.map(o=>({name:o.name}))},list);
     continue;
    }
    if(spec.select){listCard(spec.t+':'+spec.select+(spec.only?':only':''),()=>panel.q(spec.select),spec.title,spec.only);continue;}
    let list=[],opts=null;
    if(spec.t==='parts'){
     const boxes=panel.qa('input[type="checkbox"][data-rd-field="make-part"][data-part]');if(!boxes.length)continue;
     const title=text(boxes[0].closest('.cz-group')?.querySelector('h3'));
     list=boxes.map(box=>{
       const part=safe(box.dataset.part);
       return {name:words(box),role:'checkbox',find:()=>panel.q(`input[type="checkbox"][data-rd-field="make-part"][data-part="${part}"]`)};
     }).filter(o=>o.name);
     if(!list.length)continue;opts={title,ticks:true,rows:list.map(o=>({name:o.name}))};
    }
    else if(spec.t==='ticks'){
     list=spec.items.filter(([,,when])=>all||!when||when(panel)).map(([key,name])=>({name,role:'checkbox',find:()=>panel.check(key)})).filter(o=>o.find());
     if(!list.length)continue;
     opts={title:spec.title||'',ticks:true,rows:list.map(o=>({name:o.name}))};
    }
    else{
     const ADJ=spec.adjust?`input[type="radio"][data-rd-field="megapack-adjust"][data-adjust="${esc(spec.adjust)}"]`:'';
     const finder=value=>
      spec.key?
       ()=>panel.radio(spec.key,value):
       spec.pet?()=>panel.pet(spec.pet,value):spec.adjust?()=>panel.q(`${ADJ}[value="${esc(value)}"]`):spec.pick?()=>panel.q(spec.pick(esc(value))):()=>panel.button(spec.press[0],spec.press[1],value);
     let given=spec.rows||spec.cells;
     // (the panel's own choices, names and small drawings)
     if(spec.from==='panel')
      given=panel.qa(spec.key?`input[type="radio"][data-setting="${esc(spec.key)}"]`:`input[type="radio"][data-rd-field="pet"][data-key="${esc(spec.pet)}"]`).map(input=>
       [input.value,words(input),()=>lent(finder(input.value)()?.closest('label')?.querySelector('.cz-choice-art > svg'))]);
     if(spec.adjust)given=panel.qa(ADJ).map(input=>[input.value,words(input)]);
     const head=spec.title??(spec.pet?headOf(panel.q(`input[type="radio"][data-rd-field="pet"][data-key="${esc(spec.pet)}"]`)):'');
     if(spec.from==='presets')
       given=panel.qa('#features-panel button[data-preset]').map(b=>[b.dataset.preset,text(b.querySelector('b'))||text(b),()=>lent(finder(b.dataset.preset)()?.querySelector('svg'))]);
     const all=(given||[]).map(([value,name,picture])=>({name,picture,role:'radio',find:finder(value)})).filter(o=>o.name&&o.find());
     if(all.length<2)continue;list=all;
     const pics=dry?all.map(()=>''):all.map(o=>o.picture?o.picture():''),asRows=spec.t==='rows'||(spec.from&&pics.every(p=>!p));
     opts=asRows?
       {title:head,rows:all.map((o,i)=>({name:o.name,icon:spec.t==='rows'?pics[i]:''}))}:
       {title:head,small:!!spec.small,cells:all.map((o,i)=>({name:o.name,pic:pics[i]}))};
    }
    cardOf(spec.t+':'+(spec.key||spec.pet||(spec.adjust&&'adjust-'+spec.adjust)||spec.press?.[0]||spec.from||spec.items?.map(i=>i[0]).join('+')||''),opts,list);
   }catch(error){try{console.warn('A thing of the bench could not be drawn.',n,error);}catch{}}
   // (a thing keeps the place its own line names: where its change shows)
   finally{if(spec.at)for(let i=n0;i<out.length;i++)if(!out[i].at)out[i].at=spec.at;}
  }
  // (what the bench itself has to say about the last press: why its change cannot be seen)
  if(tell&&!dry&&out.length)noteOf('tell:'+tell,tell,'',{late:true});
  if(!dry&&cards.length>1){const H=Math.max(...cards.map(c=>c.h));for(const c of cards)if(c.h<H)try{c.again(H-8);}catch{}}
  // what stands there always, then what has arrived
  return [...out.filter(t=>!t.late),...out.filter(t=>t.late)];
 }
 // which of a drawer's sets have anything to show, for the panel as it is now
 const sets=(drawer,node,art)=>drawer.sets.map((s,j)=>s.things.length&&build(drawer,j,node,art,{dry:true}).length>0);
 // every control of the panel the bench stands for (its drawers and sets all told)
 function reach(node,art){
  const seen=new Set();
  for(const drawer of DRAWERS)
   drawer.sets.forEach((s,j)=>{
    for(const thing of build(drawer,j,node,art,{dry:true,all:true}))
     for(const part of thing.parts){let c=null;try{c=part.find?.();}catch{}if(c)seen.add(c.el===undefined?c:c.el);try{for(const x of part.also?.()||[])seen.add(x);}catch{}}
   });
  seen.delete(null);return seen;
 }
 // ---------------------------------------------------------------- the one mark of a part on the canvas, drawn by hand
 // The part under the pointer (or the keys) is drawn round once (studio-desk.js): a broad gold marker line, closed, with
 // two or three gentle bows along each long side, and a thin dark-gold pen line set a little off it that runs on a few
 // units past where it began. Its name hangs on the frame's line, on a kraft tag with a gold strip, turned a little.
 // The house hand: wobbly lines with round ends, flat paint set off the line; never ruled, dashed or dotted. Pure:
 // (box, seed) -> path data, the same for the same part each time it is measured.
 const INK=(()=>{
  const GAP=6,TURN=-1.2;   // (GAP: every stroke stays this far inside the canvas's face; TURN: the tag's turn, in degrees)
  const BAND={grow:4,dx:1.2,dy:1.4,jit:.9,rad:11,half:2.75},PEN={grow:5,jit:.8,rad:12,at:.06,over:4,drift:1.1,half:.8},BOW={min:1.5,max:2.5,long:120};
  const seedOf=name=>{let h=2166136261;for(const c of String(name))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
  const randOf=seed=>{let s=(seed>>>0)||1;return ()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};};
  const f1=n=>Math.round(n*10)/10;
  // (a point on a rounded box, s along its edge from the top side's left end: where, its outward normal, the side it is
  //  on (0 top, 1 right, 2 bottom, 3 left; -1 a corner) and how far along that side)
  function onEdge([l,t,r,b],rad,s){
   const w=r-l-2*rad,h=b-t-2*rad,q=Math.PI*rad/2,P=2*(w+h)+4*q;s=((s%P)+P)%P;
   const arc=(cx,cy,a0,u)=>{const a=a0+u*Math.PI/2;return [cx+rad*Math.cos(a),cy+rad*Math.sin(a),Math.cos(a),Math.sin(a),-1,0];};
   if(s<w)return [l+rad+s,t,0,-1,0,s/w];s-=w;
   if(s<q)return arc(r-rad,t+rad,-Math.PI/2,s/q);s-=q;
   if(s<h)return [r,t+rad+s,1,0,1,s/h];s-=h;
   if(s<q)return arc(r-rad,b-rad,0,s/q);s-=q;
   if(s<w)return [r-rad-s,b,0,1,2,s/w];s-=w;
   if(s<q)return arc(l+rad,b-rad,Math.PI/2,s/q);s-=q;
   if(s<h)return [l,b-rad-s,-1,0,3,s/h];s-=h;
   return arc(l+rad,t+rad,Math.PI,s/q);
  }
  const shape=([l,t,r,b],{rad=10,dx=0,dy=0})=>{
   const k=Math.max(0,Math.min(rad,(r-l)/2-1,(b-t)/2-1)),B=[l+dx,t+dy,r+dx,b+dy];
   return {B,k,P:2*(B[2]-B[0]-2*k+B[3]-B[1]-2*k)+2*Math.PI*k};
  };
  // (the bows: each side as long as BOW.long or more bends gently, two or three times, 1.5-2.5 units out and in)
  const bowsOf=([l,t,r,b],rnd)=>[r-l,b-t,r-l,b-t].map(len=>{const k=rnd()<.5?2:3,a=(BOW.min+rnd()*(BOW.max-BOW.min))*(rnd()<.5?-1:1);return len>=BOW.long?{k,a}:null;});
  const bowAt=(bows,side,u)=>{const w=bows&&side>=0?bows[side]:null;return w?w.a*Math.sin(Math.PI*w.k*u):0;};
  const seg=(a,b,c,e)=>`C${f1(b[0]+(c[0]-a[0])/6)} ${f1(b[1]+(c[1]-a[1])/6)} ${f1(c[0]-(e[0]-b[0])/6)} ${f1(c[1]-(e[1]-b[1])/6)} ${f1(c[0])} ${f1(c[1])}`;
  // a closed line once round a box, smooth all the way (no start or end to be seen): the marker, and paper
  function ring(box,rnd,o,bows){
   const {B,k,P}=shape(box,o),n=Math.max(10,Math.round(P/(o.step||22))),p=[];
   for(let i=0;i<n;i++){const [x,y,nx,ny,side,u]=onEdge(B,k,i*P/n),j=(rnd()*2-1)*o.jit+bowAt(bows,side,u);p.push([x+nx*j,y+ny*j]);}
   let d=`M${f1(p[0][0])} ${f1(p[0][1])}`;for(let i=0;i<n;i++)d+=seg(p[(i-1+n)%n],p[i],p[(i+1)%n],p[(i+2)%n]);
   return d+'Z';
  }
  // a pen line once round a box from a little way along its top, and on past its start by `over` units, drifting out
  function loop(box,rnd,o,bows){
   const {B,k,P}=shape(box,o),n=Math.max(10,Math.round(P/(o.step||22))),s0=(o.at||0)*P;
   const J=Array.from({length:n},()=>(rnd()*2-1)*o.jit),at=(s,j)=>{const [x,y,nx,ny,side,u]=onEdge(B,k,s),m=j+bowAt(bows,side,u);return [x+nx*m,y+ny*m];},p=[];
   for(let i=0;i<=n;i++)p.push(at(s0+i*P/n,J[i%n]));
   const m=Math.max(2,Math.round(o.over/2.2));for(let i=1;i<=m;i++)p.push(at(s0+P+o.over*i/m,J[0]+o.drift*i/m));
   let d=`M${f1(p[0][0])} ${f1(p[0][1])}`;for(let i=0;i<p.length-1;i++)d+=seg(p[Math.max(0,i-1)],p[i],p[i+1],p[Math.min(p.length-1,i+2)]);
   return d;
  }
  // how far the frame can stand out past the box it is drawn round, on each side (left, top, right, bottom): its offset,
  // wobble, bow (on a long side), the pen's drift and half the stroke's width all told, and what the curve bulges past its
  // points at a corner (at most 1.81 units, measured over sizes 20-800 x 16-300 and 60 seeds; 2.3 allowed)
  const CURVE=2.3;
  function reach([l,t,r,b]){
   const bow=len=>len>=BOW.long?BOW.max:0,
    w=r-l,
    h=b-t,
    band=(off,len)=>BAND.grow+off+BAND.jit+bow(len)+BAND.half+CURVE,
    pen=len=>PEN.grow+PEN.jit+bow(len)+PEN.drift+PEN.half+CURVE;
   return [Math.max(band(-BAND.dx,h),pen(h)),Math.max(band(-BAND.dy,w),pen(w)),Math.max(band(BAND.dx,h),pen(h)),Math.max(band(BAND.dy,w),pen(w))];
  }
  // where the frame stands for a part's box on a canvas whose face is F: round the part, but on every side at least GAP
  // inside the face, so there is paper between the frame and the face's edge. {box: what it is drawn round, ring: its line}
  function place(part,F){
   const box=[...part],R=reach(part);
   if(F){box[0]=Math.max(box[0],F[0]+GAP+R[0]);box[1]=Math.max(box[1],F[1]+GAP+R[1]);box[2]=Math.min(box[2],F[2]-GAP-R[2]);box[3]=Math.min(box[3],F[3]-GAP-R[3]);
    // (a part too small for that keeps a frame of 8 units across, in the middle of what is left, still inside the face)
    for(const [a,c] of [[0,2],[1,3]])
     if(box[c]-box[a]<8){const lo=F[a]+GAP+R[a]+4,hi=F[c]-GAP-R[c]-4,m=Math.min(Math.max((box[a]+box[c])/2,lo),Math.max(lo,hi));box[a]=m-4;box[c]=m+4;}}
   const g=(BAND.grow+PEN.grow)/2;return {box,ring:[box[0]-g,box[1]-g,box[2]+g,box[3]+g]};
  }
  // the frame's two lines round a box (as place() gives it): [[class, path]]; fb the marker, fp the pen
  function frame(box,seed){
   const [l,t,r,b]=box,bows=bowsOf(box,randOf(seed+7)),B=BAND.grow,P=PEN.grow;
   return [['fb',ring([l-B,t-B,r+B,b+B],randOf(seed),{...BAND},bows)],['fp',loop([l-P,t-P,r+P,b+P],randOf(seed+3),PEN,bows)]];
  }
  // the tag's paper, w x h from its top-left corner: kraft, a gold strip at its left end, a pen line round it
  function tag(w,h,seed){
   const rnd=randOf(seed+21);
   return [
    ['tk',ring([0,0,w,h],rnd,{rad:3,jit:.5,step:16})],
    ['ts',ring([1.5,1.5,7,h-1.5],rnd,{rad:1.5,jit:.35,step:10,dx:.8,dy:.6})],
    ['tl',loop([0,0,w,h],rnd,{rad:3.5,jit:.45,step:14,at:.03,over:3.5,drift:.8})]
   ];
  }
  // the box a tag takes once it is turned about its middle, with m to spare on every side
  function turned([l,t,r,b],m=0){
   const a=Math.abs(TURN)*Math.PI/180,cx=(l+r)/2,cy=(t+b)/2,w=(r-l)/2,h=(b-t)/2,ex=w*Math.cos(a)+h*Math.sin(a)+m,ey=w*Math.sin(a)+h*Math.cos(a)+m;
   return [cx-ex,cy-ey,cx+ex,cy+ey];
  }
  // where a w x h tag can hang on a frame's line (its ring), in the order they are tried: [spot, x, y, out]; spot 0 the
  // top line at the left, 1 at its right, 7 along it between; 2 the right line, 3 the left (from the top down; on a side
  // too short for that, at its middle); 4 the bottom line at the left, 5 at its right, 8 along it between. First each
  // hung half above and half below the line; then each slid out from the part (out 1) until the tag, turned, is just
  // clear of the part's edge: the frame's lines still pass behind it, a few units in from its inner edge (for a part the
  // tag would otherwise cover: a heading, a small part)
  function hangs([l,t,r,b],w,h){
   const C=14,G=(BAND.grow+PEN.grow)/2,a=Math.abs(TURN)*Math.PI/180,out=[];
   // (how far a tag slides out: to the part's edge, its turn and half a unit more)
   const sv=w/2*Math.sin(a)+h/2*Math.cos(a)-G+.5,sh=w/2*Math.cos(a)+h/2*Math.sin(a)-G+.5;
   const ys=[],xs=[];for(let y=t+C;y<=b-C-h;y+=2)ys.push(y);if(!ys.length)ys.push((t+b)/2-h/2);for(let x=l+C+4;x<r-C-w;x+=4)xs.push(x);
   for(const o of [0,1]){
    const v=o*sv,s=o*sh;
    out.push([0,l+C,t-h/2-v,o],[1,r-C-w,t-h/2-v,o]);for(const x of xs)out.push([7,x,t-h/2-v,o]);
    for(const [spot,x] of [[2,r-w/2+s],[3,l-w/2-s]])for(const y of ys)out.push([spot,x,y,o]);
    out.push([4,l+C,b-h/2+v,o],[5,r-C-w,b-h/2+v,o]);for(const x of xs)out.push([8,x,b-h/2+v,o]);
   }
   return out;
  }
  return Object.freeze({GAP,TURN,seedOf,randOf,ring,loop,reach,place,frame,tag,turned,hangs});
 })();
 // Where the keys go when a press took its own control off the bench. list: the presses as they stand now, {name, off}; from:
 // the one that was pressed ({name, at: its place, undos: the Undos there were, on: where the keys went already}). The control
 // itself while it stays (-2: it only rests while its save is under way), else the Undo that has come for it, else the next one,
 // else -1: Done.
 const isUndo=name=>/^Undo\b/.test(name);
 function landing(from,list){
  const find=name=>list.findIndex(x=>x.name===name&&!x.off),same=find(from.name);
  if(!from.on||from.on===from.name){if(same>=0)return same;if(list.some(x=>x.name===from.name))return -2;}
  const undo=isUndo(from.name)?-1:list.findIndex(x=>isUndo(x.name)&&!x.off&&!from.undos.includes(x.name));if(undo>=0)return undo;
  const on=from.on?find(from.on):-1;if(on>=0)return on;if(same>=0)return same;
  const next=list.findIndex((x,i)=>i>=from.at&&!x.off);return next>=0?next:list.findLastIndex(x=>!x.off);
 }
 const api={DRAWERS,PARTS,PANEL_ONLY,NOT_YET,PLACE,place,build,sets,reach,settle,fire,reader,pressed,gone,PIC,miniOf,miniArt,INK,landing};
 root.ReserveStudioBench=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
