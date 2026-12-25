/*! Canvas Harness · Deadline alerts, the drawings · Original creator Flzsh · GPL-3.0-only. */
// The popup's drawings for Deadline alerts (popup-alerts.js): the alarm clock of its row, the four times an alert can
// come, quiet hours and the tick of a course. Drawn by hand with the same pen as the studio (studio-kit.js): wobbly ink,
// washes a little off their lines. Lines in the open follow --pa-ink (chalk in the Dark look); the outline of a washed
// shape stays dark ink in both looks, as on the popup's other drawings, so it never fades into its own wash.
(function(root){
 'use strict';
 const R=n=>Math.round(n*10)/10;
 function rng(seed){let s=(seed>>>0)%2147483646+1;return ()=>(s=s*48271%2147483647)/2147483647;}
 function pen(seed){
  const r=rng(seed),J=a=>(r()*2-1)*a,pt=(x,y,a=.35)=>`${R(x+J(a))} ${R(y+J(a))}`;
  const seg=(x1,y1,x2,y2,a)=>`Q${pt((x1+x2)/2,(y1+y2)/2,a)} ${pt(x2,y2)}`;
  return {
   path(pts,close=false,a=.6){
     let d=`M${pt(pts[0][0],pts[0][1])}`;
     for(let i=1;i<pts.length;i++)d+=seg(pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1],a);
     if(close){const l=pts[pts.length-1];d+=seg(l[0],l[1],pts[0][0],pts[0][1],a)+'Z';}
     return d;
   },
   ell(cx,cy,rx,ry,a=.3){const k=.5523,P=(x,y)=>pt(x,y,a);return `M${P(cx+rx,cy)}C${P(cx+rx,cy+ry*k)} ${P(cx+rx*k,cy+ry)} ${P(cx,cy+ry)}C${P(cx-rx*k,cy+ry)} ${P(cx-rx,cy+ry*k)} ${P(cx-rx,cy)}C${P(cx-rx,cy-ry*k)} ${P(cx-rx*k,cy-ry)} ${P(cx,cy-ry)}C${P(cx+rx*k,cy-ry)} ${P(cx+rx,cy-ry*k)} ${P(cx+rx+J(a*1.6),cy+J(a*1.6))}`;},
   arc(cx,cy,r,from,to,n=8,a=.3){
     const pts=[];
     for(let i=0;i<=n;i++){const t=(from+(to-from)*i/n-90)*Math.PI/180;pts.push([cx+r*Math.cos(t),cy+r*Math.sin(t)]);}
     return this.path(pts,false,a);
   },
   wedge(cx,cy,r,from,to){
     const pts=[[cx,cy]],n=Math.max(2,Math.round(Math.abs(to-from)/15));
     for(let i=0;i<=n;i++){const t=(from+(to-from)*i/n-90)*Math.PI/180;pts.push([cx+r*Math.cos(t),cy+r*Math.sin(t)]);}
     return 'M'+pts.map(([x,y])=>pt(x,y,.25)).join('L')+'Z';
   }
  };
 }
 const INK='var(--pa-ink,#141413)',DARK='#141413';
 const S=(d,w=1.6,o=1,ink=INK)=>`<path fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o<1?` stroke-opacity="${o}"`:''} d="${d}"/>`;
 const D=(d,w=1.6,o=1)=>S(d,w,o,DARK);
 const W=(d,c,dx=1.1,dy=1.3)=>`<path fill="${c}" d="${d}"${dx||dy?` transform="translate(${dx} ${dy})"`:''}/>`;
 const H=d=>`<path class="hatch" fill="none" stroke="${INK}" stroke-width=".7" stroke-linecap="round" d="${d}"/>`;
 const svg=(w,h,body,cls='')=>`<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false"${cls?` class="${cls}"`:''}>${body}</svg>`;
 const C={sky:'#C9D6DF',gold:'#E8B94A',goldL:'#F2DC8E',manila:'#EBDBBC',dusk:'#A9B5CF',sage:'#B7C0A0',kraft:'#D4A27F'};

 // the alarm clock: a round face on two feet, two bells, the hands at the hour
 function clock(seed=11){
  const p=pen(seed);let b='';
  b+=W(p.path([[5.6,11.8],[4.4,8.4],[6.6,5.8],[10.4,5.6]],true,.3),C.gold)+W(p.path([[26.4,11.8],[27.6,8.4],[25.4,5.8],[21.6,5.6]],true,.3),C.gold);
  b+=W(p.ell(16,18.4,9.2,9.2,.2),C.sky,1.2,1.4);
  b+=D(p.path([[5.6,11.8],[4.4,8.4],[6.6,5.8],[10.4,5.6]],true,.3),1.5)+D(p.path([[26.4,11.8],[27.6,8.4],[25.4,5.8],[21.6,5.6]],true,.3),1.5);
  b+=`<g class="al-ring">`+D(p.ell(16,18.4,9.2,9.2,.25),1.7)+S(p.path([[16,9.2],[16,7.2]]),1.5)+S(p.path([[13.6,6.8],[18.4,6.8]],false,.2),1.5)+`</g>`;
  b+=S(p.path([[10.2,25.8],[8.2,28.8]]),1.6)+S(p.path([[21.8,25.8],[23.8,28.8]]),1.6);
  b+=D(p.path([[16,13.4],[16,18.6],[19.6,20.6]],false,.25),1.6);
  b+=`<g class="al-buzz">`+H(p.path([[2.6,9],[2,6.8],[2.8,4.4]],false,.2))+H(p.path([[29.4,9],[30,6.8],[29.2,4.4]],false,.2))+`</g>`;
  return b;
 }
 // a page of the calendar: the day the work is due
 function page(p,x,y,w,h){
  let b=W(p.path([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],true,.3),C.manila,1,1.2)+D(p.path([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],true,.4),1.4);
  b+=D(p.path([[x,y+5.2],[x+w,y+5.2]],false,.25),1.1,.8)+D(p.path([[x+4,y-2.4],[x+4,y+2]]),1.4)+D(p.path([[x+w-4,y-2.4],[x+w-4,y+2]]),1.4);
  b+=D(p.path([[x+3.4,y+10],[x+w-4,y+10]],false,.2),.7)+D(p.path([[x+3.4,y+14],[x+w-6,y+14]],false,.2),.7);
  return b+D(p.ell(x+w-6.4,y+h-5.6,3.4,3,.2),1.3);
 }
 function evening(){
  const p=pen(23);let b='';
  const moon='M17.4 6.6C10 6.6 6 12.6 7.4 19.2C8.6 25.6 15.6 29 21.6 26.4C15.6 25.4 12.4 20.2 13.2 14.8C13.8 11 15.4 8.4 17.4 6.6Z';
  b+=W(moon,C.goldL)+D(moon,1.6);
  b+=S(p.path([[24.6,9.4],[24.6,13]]),1.2)+S(p.path([[22.8,11.2],[26.4,11.2]]),1.2)+H(p.path([[5,33.6],[25,33.4]],false,.3));
  return svg(56,40,b+page(p,32,10,19,24));
 }
 function morning(){
  const p=pen(29);let b='';
  b+=W(p.arc(16,27,9,-90,90,10,.2)+'Z',C.gold)+D(p.arc(16,27,9,-90,90,10,.25),1.6)+S(p.path([[3,27.4],[29,27]],false,.3),1.5);
  for(const t of [-70,-35,0,35,70]){const a=(t-90)*Math.PI/180;b+=S(p.path([[16+12.4*Math.cos(a),27+12.4*Math.sin(a)],[16+15.4*Math.cos(a),27+15.4*Math.sin(a)]],false,.15),1.4);}
  b+=H(p.path([[6,31.4],[24,31.2]],false,.3))+H(p.path([[9,34.6],[21,34.4]],false,.3));
  return svg(56,40,b+page(p,32,10,19,24));
 }
 // a clock face with the hours before the work is due washed in, up to the due mark (a flag) at the top
 function before(hours,seed){
  const p=pen(seed),cx=28,cy=22.4,r=14.2;let b='';
  b+=W(p.ell(cx,cy,r,r,.2),C.sky,1.2,1.4)+`<path class="al-span" fill="${C.gold}" d="${p.wedge(cx,cy,r-1.2,-hours*30,0)}"/>`;
  b+=D(p.ell(cx,cy,r,r,.3),1.7);
  for(let h=0;h<12;h+=3){const a=(h*30-90)*Math.PI/180;b+=D(p.path([[cx+(r-3.4)*Math.cos(a),cy+(r-3.4)*Math.sin(a)],[cx+(r-1.2)*Math.cos(a),cy+(r-1.2)*Math.sin(a)]],false,.1),1.3);}
  const back=(-hours*30-90)*Math.PI/180;
  b+=D(p.path([[cx,cy],[cx+(r-4.6)*Math.cos(back),cy+(r-4.6)*Math.sin(back)]],false,.15),1.6)+D(p.path([[cx,cy],[cx,cy-r+3.2]],false,.15),1.6);
  b+=`<path fill="${INK}" d="${p.path([[cx,cy-r-.6],[cx,cy-r-6.6],[cx+5.6,cy-r-5],[cx,cy-r-3.4]],false,.1)}"/>`+S(p.path([[cx,cy-r],[cx,cy-r-7]],false,.1),1.3);
  return svg(56,40,b);
 }
 // quiet hours: the moon asleep
 function quiet(){
  const p=pen(41);let b='';
  const moon='M15.6 5.4C8.6 6 4.6 12.2 6.2 18.6C7.6 24.4 14.2 27.6 19.8 25.2C14.2 24.2 11 19.2 11.8 14C12.4 10.2 13.8 7.4 15.6 5.4Z';
  b+=W(moon,C.dusk)+D(moon,1.6);
  b+=S(p.path([[19.4,8.4],[23.4,8.4],[19.4,12.8],[23.4,12.8]],false,.15),1.3)+S(p.path([[24.6,14.6],[27.4,14.6],[24.6,17.8],[27.4,17.8]],false,.12),1.1);
  return svg(32,32,b);
 }
 // the tick of a course chip (the tick shows when the course is on)
 function tick(seed){
  const p=pen(seed);
  return svg(
    18,
    18,
    W(p.path([[2.6,3],[15,2.6],[15.2,15],[2.8,15.2]],true,.3),'#FFFDF8',0,0)+S(p.path([[2.6,3],[15,2.6],[15.2,15],[2.8,15.2]],true,.35),1.3)+`<path class="al-tick" fill="none" stroke="#A9522F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="${p.path([[4.6,9],[7.6,12.4],[14.6,3.8]],false,.2)}"/>`,
    'al-box');
 }
 const api={
  icon:svg(32,32,clock(11),'al-clock'),
  big:svg(32,32,clock(17),'al-clock al-big'),
  kinds:{evening:evening(),morning:morning(),hours3:before(3,31),hours1:before(1,37)},
  quiet:quiet(),
  tick
 };
 root.ReserveAlertsArt=Object.freeze(api);
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
