/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// The studio's drawing hand, at run time: the same ink line and flat washes as the studio's own drawing
// (first-run-art.js), for the things that are only known on the student's page (their scenes, their courses, what is
// chosen): the things that stand on the bench when "Make it yours" is open (studio-bench.js).
//   pen(seed)         a hand: every line it draws bows a hair, the same way each time for the same seed
//   sign, slab        the title card in its block; a slab of clay (or of kraft, for a quieter press)
//   slip, drawerOut   a drawer's name on a paper slip; the open drawer's front
//   tab               a divider's tab standing up out of the open drawer, a set's name on it
//   card              a paper card standing in a wooden block: rows (a choice, or ticks) or small pictures in a row
//   easel             a small canvas on a table easel, its name on a slip at its foot
//   note              a sheet with some words on it: what the settings have just said
// Every thing is drawn about its own foot: x = 0 is its middle, y = 0 is the bench top.
(function(root){
 'use strict';
 const R=n=>Math.round(n*10)/10;
 function rng(seed){let s=(seed>>>0)%2147483646+1;return ()=>(s=s*48271%2147483647)/2147483647;}
 function pen(seed){
  const r=rng(seed),J=a=>(r()*2-1)*a,pt=(x,y,a=.4)=>`${R(x+J(a))} ${R(y+J(a))}`;
  const seg=(x1,y1,x2,y2,a)=>`Q${pt((x1+x2)/2,(y1+y2)/2,a)} ${pt(x2,y2)}`;
  const o={r,J,pt,
   path(pts,close=false,a=.9){
    let d=`M${pt(pts[0][0],pts[0][1])}`;
    for(let i=1;i<pts.length;i++)d+=seg(pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1],a);
    if(close){const l=pts[pts.length-1];d+=seg(l[0],l[1],pts[0][0],pts[0][1],a)+'Z';}
    return d;
   },
   fill(pts,ox=0,oy=0,a=.8){return 'M'+pts.map(([x,y])=>pt(x+ox,y+oy,a)).join('L')+'Z';},
   ell(cx,cy,rx,ry,a=.4){const k=.5523,P=(x,y)=>pt(x,y,a);return `M${P(cx+rx,cy)}C${P(cx+rx,cy+ry*k)} ${P(cx+rx*k,cy+ry)} ${P(cx,cy+ry)}C${P(cx-rx*k,cy+ry)} ${P(cx-rx,cy+ry*k)} ${P(cx-rx,cy)}C${P(cx-rx,cy-ry*k)} ${P(cx-rx*k,cy-ry)} ${P(cx,cy-ry)}C${P(cx+rx*k,cy-ry)} ${P(cx+rx,cy-ry*k)} ${P(cx+rx+J(a*1.5),cy+J(a*1.5))}`;}
  };
  return o;
 }
 const C={paper:'#FAF9F5',sheet:'#FFFDF8',wall:'#F3ECDF',ink:'#141413',clay:'#D97757',clayD:'#C96442',clayDD:'#A9522F',kraft:'#D4A27F',kraftD:'#B98660',kraftDD:'#9A6B48',kraftL:'#E3BC97',
  oat:'#E3DACC',manila:'#EBDBBC',sky:'#C9D6DF',skyD:'#9DB4C8',sage:'#B7C0A0',sageD:'#7D8B5F',gold:'#E2B865',goldD:'#C99A3A',slate:'#6F7F8C',slateD:'#4F5D69',lilac:'#C9B6CC',lilacD:'#A98FBC',
  brass:'#D9B45A',rose:'#E3A69A',teal:'#6FA3A0',shade:'#4B3F63',night:'#3E5586',nightD:'#2C3B63'};
 const UI='"Segoe UI Variable Text","Segoe UI",system-ui,sans-serif',SERIF='Literata,Georgia,serif';
 const S=(d,w=2.2,o=1,c=C.ink)=>d?`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o<1?` stroke-opacity="${o}"`:''}/>`:'';
 const F=(d,c,o=1)=>d?`<path d="${d}" fill="${c}"${o<1?` fill-opacity="${o}"`:''}/>`:'';
 // a wash: the colour sits a little off its outline, like paint missing the line
 const Wa=(d,c,dx=1.4,dy=1.7,o=1)=>d?`<path d="${d}" fill="${c}"${o<1?` fill-opacity="${o}"`:''} transform="translate(${dx} ${dy})"/>`:'';
 const SH=(d,o=.13)=>F(d,C.shade,o),HI=(d,o=.42)=>F(d,C.paper,o);
 const G=(body,t,extra='')=>`<g transform="${t}"${extra}>${body}</g>`,K=(c,body)=>`<g class="${c}">${body}</g>`;
 const P=pts=>'M'+pts.map(q=>`${R(q[0])} ${R(q[1])}`).join('L')+'Z';
 const rc=(x,y,w,h)=>`M${R(x)} ${R(y)}h${R(w)}v${R(h)}h${R(-w)}z`;
 // a "straight" line drawn by hand: one stroke per 110 units or so, each bowing a hair
 const wl=(p,x1,y1,x2,y2,a=1.1)=>{
  const n=Math.max(1,Math.round(Math.hypot(x2-x1,y2-y1)/110)),pts=[];
  for(let i=0;i<=n;i++)pts.push([x1+(x2-x1)*i/n,y1+(y2-y1)*i/n]);
  return p.path(pts,false,a);
 };
 // a four-sided outline: four strokes that cross a little at the corners, like a pen coming round
 const wr=(p,x,y,w,h,a=1)=>{
  const k=Math.min(1,Math.min(w,h)/26);
  return wl(p,x-2.5*k,y,x+w+1.5*k,y,a)+wl(p,x+w,y-1.5*k,x+w,y+h+1.5*k,a)+wl(p,x+w+1.5*k,y+h,x-1.5*k,y+h,a)+wl(p,x,y+h+2*k,x,y-3*k,a);
 };
 const quadOut=(p,pts,a=1)=>pts.map((q,i)=>{const n=pts[(i+1)%pts.length];return wl(p,q[0],q[1],n[0],n[1],a);}).join('');
 const E=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const TXT=(x,y,t,size,weight=600,fill=C.ink,anchor='middle',font=SERIF,extra='')=>`<text x="${R(x)}" y="${R(y)}" font-family='${font}' font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${extra}>${E(t)}</text>`;
 // how wide some words are: measured where the page can measure, reckoned from their letters where it cannot
 let ruler=null;
 function tw(text,size,weight=500,font=UI){
  const t=String(text??'');
  try{
   ruler??=root.document?.createElement?.('canvas')?.getContext?.('2d')||false;
   if(ruler){ruler.font=`${weight} ${size}px ${font}`;const w=ruler.measureText(t).width;if(w>0)return w;}
  }catch{ruler=false;}
  let n=0;for(const ch of t)n+=/[ilj.,:;'|!]/.test(ch)?.3:/[mwMW]/.test(ch)?.86:/[A-Z]/.test(ch)?.68:/\s/.test(ch)?.3:/[\u2e80-\uffef]/.test(ch)||ch.length>1?1:.54;return n*size*(font===SERIF?1.04:1);
 }
 // Words that are to stay inside a width: on as many lines as there is room for, and what is over ends in "…". A word that
 // is wider than a line by itself is broken, after its own hyphen or stroke where it has one.
 function cut(text,size,max,weight=500,font=UI){
  if(tw(text,size,weight,font)<=max)return text;
  const a=Array.from(text);while(a.length>1&&tw(a.join('').trimEnd()+'…',size,weight,font)>max)a.pop();return a.join('').trimEnd()+'…';
 }
 function fit(text,size,max,{lines=2,weight=500,font=UI}={}){
  const out=[],inside=t=>tw(t,size,weight,font)<=max;let rest=String(text??'').split(/\s+/).filter(Boolean).join(' ');
  while(rest&&out.length<lines-1&&!inside(rest)){
   const words=rest.split(' ');let n=0,line;while(n<words.length&&inside(words.slice(0,n+1).join(' ')))n++;
   if(n)line=words.slice(0,n).join(' ');
   else{
     const a=Array.from(words[0]);
     let k=1;
     while(k<a.length&&inside(a.slice(0,k+1).join('')))k++;
     line=a.slice(0,k).join('');
     const joint=/^.*[-_/.](?=[^-_/.]*$)/.exec(line)?.[0]||'';
     if(joint.length>line.length/2)line=joint;
   }
   out.push(line);rest=rest.slice(line.length).trimStart();
  }
  if(rest)out.push(cut(rest,size,max,weight,font));return out;
 }
 const shadeAt=(p,cx,w)=>F(p.ell(cx,4,w,4.5,1),C.shade,.16);
 const block=(p,cx,hw)=>{
  const q=[[cx-hw,-13],[cx+hw,-13],[cx+hw+3,2],[cx-hw-3,2]];
  return `<path d="${p.fill(q,1.4,1.6,.5)}" fill="${C.kraft}"/>`+
   SH(P([[cx+hw*.6,-13],[cx+hw,-13],[cx+hw+3,2],[cx+hw*.64,2]]),.14)+
   S(quadOut(p,q,.5),2)+
   S(`M${R(cx-hw+6)} -8q${R(hw-6)} -3 ${R(2*hw-12)} 0`,1.1,.5);
 };
 const underline=(x,y,w)=>S(`M${R(x)} ${R(y)}q${R(w/4)} -3.5 ${R(w/2)} -1q${R(w/4)} 2.5 ${R(w/2-1)} -1`,3,1,C.clayDD);

 // ---- the sign: a card in a wooden block
 function sign(text,seed=103,size=31){
  const p=pen(seed),w=Math.max(150,Math.round(tw(text,size,600,SERIF)+size*1.4)),h=Math.round(size*2.06),top=-h-8;let a='';
  a+=`<path d="${p.fill([[-w/2,top],[w/2,top],[w/2,0],[-w/2,0]],4,4.5,.6)}" fill="${C.shade}" fill-opacity=".18"/>`+F(`M${-w/2} ${top}H${w/2}V0H${-w/2}Z`,C.sheet)+S(wr(p,-w/2,top,w,h+8,.8),2.3)+S(wr(p,-w/2+6,top+6,w-12,h-6,.5),.9,.3);
  a+=TXT(0,top+h*.69,text,size,600,C.ink,'middle',SERIF,' letter-spacing="-.3"');
  return {w:w+12,vb:[-(w/2+12),-(h+26),w+30,h+36],svg:shadeAt(p,6,w/2+8)+G(a,'translate(0 -8) rotate(-1.3)')+block(p,0,R(w*.364))};
 }
 // ---- a slab standing on the bench: of clay for the one that ends the visit, of kraft for a quieter press
 const slabShape=(w,h)=>`M11 1q${w/2-11} -3 ${w-22} 0q10 1 10 10q2 ${R(h/2-11)} 0 ${h-22}q0 9 -10 10q${-(w/2-11)} 3 ${-(w-22)} 0q-10 -1 -10 -10q-2 ${R(-(h/2-11))} 0 ${-(h-22)}q0 -9 10 -10z`;
 function slab(text,{clay=false,seed=107,size=clay?20:15.5}={}){
  // (one too long for a line, a pack's own name in it, stands on two, a little smaller)
  const one=tw(text,size,600)<=212,ls=one?[text]:fit(text,size-2.5,196,{weight:600}),fs=one?size:size-2.5;
  const p=pen(seed),h=clay?58:44,w=Math.max(clay?124:84,Math.round(Math.max(...ls.map(l=>tw(l,fs,600)))+(clay?56:34))),fill=clay?C.clayDD:C.manila,ink=clay?'#FFFFFF':C.ink;
  const body=`<path d="${slabShape(w,h)}" fill="${C.ink}" fill-opacity=".2" transform="translate(3 4.5)"/>`+
    K(
      'lift',
      `<path class="${clay?'clay':'kr'}" d="${slabShape(w,h)}" fill="${fill}"/>`+
        HI(`M15 5q${w/2-15} -2 ${w-30} 0q${-(w/2-15)} 3 ${-(w-30)} 2z`,clay?.2:.5)+
        S(slabShape(w,h),clay?2.2:1.9)+
        ls.map((l,j)=>TXT(w/2,h/2+fs*.36+(j-(ls.length-1)/2)*(fs+2.5),l,fs,600,ink,'middle',UI)).join(''));
  return {w:w+8,vb:[-(w/2+12),-(h+16),w+24,h+28],svg:shadeAt(p,4,w/2+8)+G(body,`translate(${-w/2} ${-h-6}) rotate(${clay?.8:-.6} ${w/2} ${h})`)};
 }
 // ---- a drawer's name on a paper slip: x = 0 its middle, y = 0 its top edge
 function slip(name,i){
  const p=pen(211+i*7),w=Math.max(96,Math.round(tw(name,17,600)+44)),h=32,rot=[-1,.8,-.6,1.1,-.9,.7][i%6];
  let b=`<path d="${p.fill([[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]],2.5,3,.5)}" fill="${C.ink}" fill-opacity=".2"/>`+F(`M${-w/2} 0H${w/2}V${h}H${-w/2}Z`,C.sheet)+K('edge2',S(wr(p,-w/2,0,w,h,.4),1.6,.95));
  b+=K('nm',TXT(0,22,name,17,500,'#3F3E3A','middle',UI))+K('mark',S(`M${R(-w/2+12)} 28q${R(w/4)} -4 ${R(w/2-12)} -1q${R(w/4)} 3 ${R(w/2-12)} -1`,3.2,1,C.clayDD));
  return {w,vb:[R(-w/2-8),-6,R(w+16),46],svg:G(b,`rotate(${rot} 0 16)`)};
 }
 // ---- the open drawer, drawn over its closed front: a dark gap where it has left the bench, its front a little lower
 //      and nearer. x = 0, y = 0 is the closed front's top left corner; dw, dh its size.
 function drawerOut(dw,dh){
  const p=pen(223),x=-3,y=13,w=dw+6,h=dh+3,lx=dw/2,pull=`M${R(lx-24)} ${y+53}q24 -8 48 0q0 18 -24 18t-24 -18z`;
  // (gap: where the drawer has left the bench, drawn under what stands up out of it; front: the drawer's front, over that)
  const gap=F(rc(0,-1,dw,16),C.ink,.62)+F(rc(4,1,dw-8,6),C.kraftDD,.55);
  let s=SH(rc(x+4,y+5,w,h),.22)+F(rc(x,y,w,h),C.kraftL)+S(wr(p,x,y,w,h,.8),2.2)+S(wr(p,x+8,y+8,w-16,h-16,.6),1,.4)+HI(P([[x+3,y+1.5],[x+w-4,y+1.5],[x+w-7,y+5],[x+5,y+5]]),.35);
  s+=Wa(pull,C.brass,.8,.9)+S(pull,1.6)+S(`M${R(lx-16)} ${y+55}q16 -5 32 0`,1,.7,C.paper);
  return {vb:[-12,-8,R(dw+24),dh+36],gap,front:s,svg:gap+s};
 }
 // ---- a paper card standing in a wooden block
 // rows: [{name, icon?}]  one under another (three to a column; four stand two and two), a small drawing before each
 //                        name; ticks: each row a
 //                        box ticked by hand
 // minH: the card is at least this tall (the cards of one set are one height), what is on it in the middle of the room
 // cells: [{name, pic}]   small pictures in a row, each name under its picture (pic: svg drawn in a 60 x 40 box; small:
 //                        a dab or a sheet drawn in 34 x 34, no frame round it)
 // What is chosen is drawn in and switched by the page's own styles: .mark (the clay line, or the tick), .nm (the name).
 // Each choice is its own small drawing (opt[i]: {x, y, w, h, svg} inside the card), so the page can make each a button.
 // field: a strip of the card to write on (a name, a time), under whatever else the card has, or by itself; its part
 // is the last of opt, marked field: the desk lays a box to type in over it.
 function card(seed,{title='',rows=null,cells=null,ticks=false,small=false,minH=0,field=null}={}){
  title=cut(title,14.5,276,600,SERIF);
  const p=pen(seed),th=title?25:rows?0:7,pad=12,opt=[];let w,h;
  const tW=title?tw(title,14.5,600,SERIF)+2*pad:0,fw=field?Math.max(84,field.w||168):0,fh=field?36:0;let fy=0;
  if(!rows&&!cells){w=Math.max(96,Math.ceil(Math.max(tW,fw+2*pad)));const own=th+fh+4;h=Math.max(own,minH);fy=-h-8+th+(h-own)/2+3;}
  else if(rows){
   // (more than twelve: four to a column, closer and a little smaller, in the same height)
   const dense=rows.length>12,
     fs=dense?13.5:15.5,
     per=dense?4:rows.length<=3?rows.length:rows.length===4?2:3,
     dot=rows.some(r=>r.dot)?15:0,
     iw=(ticks?22:rows.some(r=>r.icon)?26:0)+dot,
     colGap=14,
     colsN=Math.ceil(rows.length/per);
   // A name is never cut: one too long for a line stands on two, a little smaller (a course's name as its school
   // writes it), and the rows of such a card are all a little taller. Only a name that two lines of the widest
   // card cannot hold ends in "…", and only a word wider than that is broken.
   const laid=rows.map(r=>{
    const max=dense?150:172;if(tw(r.name,fs,600)<=max)return [r.name];
    let most=max,ls=wrap(r.name,fs-2,most,600);const over=()=>ls.length>2||ls.some(l=>tw(l,fs-2,600)>most);
    while(over()&&most<300){most+=16;ls=wrap(r.name,fs-2,most,600);}
    return over()?fit(r.name,fs-2,most,{weight:600}):ls;
   });
   const two=laid.some(ls=>ls.length>1),rh=(dense?24:30)+(two?10:0),widthOf=(ls)=>Math.max(...ls.map(l=>tw(l,ls.length>1?fs-2:fs,600)));
   const colW=Array.from({length:colsN},(_,c)=>Math.ceil(iw+6+Math.max(...laid.slice(c*per,c*per+per).map(widthOf))+6));
   const sum=colW.reduce((a,b)=>a+b,0)+colGap*(colsN-1);
   w=Math.max(96,Math.ceil(Math.max(tW,sum+2*pad,fw+2*pad)));const own=th+per*rh+2+fh;h=Math.max(own,minH);const down=(h-own)/2;fy=-h-8+th+down+per*rh+5;
   rows.forEach((r,i)=>{
    const c=Math.floor(i/per),x=-sum/2+colW.slice(0,c).reduce((a,b)=>a+b,0)+colGap*c,y=-h-8+th+down+(i%per)*rh,nx=iw+6,ls=laid[i],lift=two?5:0;let s='';
    if(ticks){const bx=4,by=(dense?5:8)+lift;s+=F(rc(bx,by,13,13),C.sheet)+S(wr(pen(seed+31+i*3),bx,by,13,13,.3),1.4)+K('mark',S(`M${bx+2.5} ${by+7}l4 4.5q5 -12 12.5 -16`,2.8,1,C.clayDD));}
    else if(r.icon)s+=G(r.icon,`translate(0 ${(dense?.5:3.5)+lift})`);
    // (a course's own colour, a dab of it before its name)
    if(r.dot){const q=pen(seed+53+i*7),dx=iw-dot+6,dy=(dense?12:15)+lift;s+=F(q.ell(dx,dy,5.2,5.2,.5),r.dot)+S(q.ell(dx,dy,5.2,5.2,.5),1.1,.75);}
    const base=ls.length>1?rh/2-3:(dense?17:20)+lift,size=ls.length>1?fs-2:fs,last=base+(ls.length-1)*(size+1.5);
    s+=K('nm',ls.map((l,j)=>TXT(nx,base+j*(size+1.5),l,size,500,'#4A4944','start',UI)).join(''));
    if(!ticks)s+=K('mark',underline(nx-1,last+(dense?4.5:5.5),tw(ls[ls.length-1],size,600)+2));
    opt.push({x,y,w:colW[c],h:rh,svg:s});
   });
  }else{
   // (bare: dabs with no names under them, a course's colours: closer together, the chosen one underlined)
   const bare=cells.every(c=>!c.name),
     pw=small?36:60,
     ph=small?36:40,
     gap=small?4:8,
     cw=cells.map(c=>bare?pw+2:Math.max(small?44:64,Math.ceil(tw(c.name,14.5,600)+8))),
     sum=cw.reduce((a,b)=>a+b,0)+gap*(cells.length-1),
     foot=bare?12:28;
   w=Math.max(96,Math.ceil(Math.max(tW,sum+2*pad,fw+2*pad)));const own=th+ph+foot+fh;h=Math.max(own,minH);const down=(h-own)/2;let x=-sum/2;fy=-h-8+th+down+ph+foot+3;
   cells.forEach((c,i)=>{
    const cx=cw[i]/2,q=pen(seed+17+i*5),nw=bare?20:Math.min(cw[i]-8,tw(c.name,14.5,600));let s='';
    s+=K('lift',G((c.pic||'')+(small?'':K('edge',S(wr(q,0,0,60,40,.35),1.5))),`translate(${R(cx-pw/2+(small?1:0))} ${small?3:2})`));
    s+=(bare?'':K('nm',TXT(cx,ph+17,c.name,14.5,500,'#4A4944','middle',UI)))+K('mark',underline(cx-nw/2,bare?ph+6.5:ph+22.5,nw));
    opt.push({x,y:-h-8+th+down,w:cw[i],h:ph+foot-2,svg:s});x+=cw[i]+gap;
   });
  }
  // (the strip to write on: a wash a shade under the card's own paper, a ruled line at its foot in the house hand)
  if(field){
    const q=pen(seed+71);
    opt.push({x:-fw/2,y:fy,w:fw,h:30,field:true,svg:K('paper',F(`M2 2.5q${R(fw/2-2)} -1.6 ${R(fw-4)} 0q1.4 12 0 24q${R(-(fw/2-2))} 1.4 ${R(-(fw-4))} 0q-1.4 -12 0 -24z`,'#F1EBDD'))+K('rule',S(wl(q,1,28,fw-1,28,.45),1.7,.8))});
  }
  const top=-h-8;let a='';
  a+=`<path d="${p.fill([[-w/2,top],[w/2,top],[w/2,0],[-w/2,0]],3.5,4,.6)}" fill="${C.shade}" fill-opacity=".18"/>`+F(`M${-w/2} ${top}H${w/2}V0H${-w/2}Z`,C.sheet)+S(wr(p,-w/2,top,w,h+8,.6),2);
  if(title)a+=TXT(-w/2+pad,top+17.5,title,14.5,600,C.ink,'start',SERIF)+S(`M${R(-w/2+pad-2)} ${top+23.5}q${R(w/2-pad)} -2 ${R(w-2*pad+4)} 0`,1,.3);
  const rot=[1.1,-.9,.7,-1.2,.8,-.6][seed%6]*(w>300?.5:1);
  return {w:w+8,h:h+8,rot,vb:[-(w/2+14),top-14,w+30,h+8+26],svg:shadeAt(p,4,w/2+10)+G(a,`translate(0 -8) rotate(${rot})`)+block(p,0,R(Math.min(w*.4,90))),opt};
 }
 // ---- a divider's tab standing up out of the open drawer, a set's name on it: x = 0 its middle, y = 0 its foot
 function tab(name,i=0){
  const p=pen(241+i*9),w=Math.max(70,Math.round(tw(name,14.5,600)+26)),h=34,rot=[-1.6,1.2,-.8,1.5][i%4];
  const shape=`M${-w/2} 6V${-h+9}q0 -9 9 -9H${w/2-9}q9 0 9 9V6Z`;
  let b=`<path d="${shape}" fill="${C.ink}" fill-opacity=".2" transform="translate(2.5 2.5)"/>`+F(shape,C.manila)+K('edge2',S(`M${-w/2} 6V${-h+9}q0 -9 9 -9H${w/2-9}q9 0 9 9V6`,1.7));
  b+=K('nm',TXT(0,-h+22,name,14.5,500,'#3F3E3A','middle',UI))+K('mark',underline(-w/2+11,-h+28.5,w-22));
  return {w,vb:[R(-w/2-6),-h-6,w+14,h+14],svg:G(b,`rotate(${rot} 0 0)`)};
 }
 // ---- a small canvas on a table easel, its name on a slip at its own foot (pic: what is on it, drawn 120 x 76)
 function easel(seed,name,pic,i=0){
  const p=pen(seed),pw=120,ph=76,rot=[-1.2,.8,1.4,-.9,.6,-1.5,1,-.6,1.2][i%9],bot=-18,top=bot-ph,x=-pw/2,legs=`M-31 ${R(top+10)}L-44 0M31 ${R(top+10)}L44 0`;
  let s=F(p.ell(5,4,60,4.5,1),C.shade,.17)+S(legs,4.6,1,C.kraftD)+S(legs,1.1,.6)+S(`M0 ${R(top+4)}L4 -6`,3.4,.8,C.kraftD)+S(`M0 ${R(bot-12)}V2`,1.1,.7);
  let a=`<path d="${p.fill([[0,0],[pw,0],[pw,ph],[0,ph]],4,4.5,.6)}" fill="${C.shade}" fill-opacity=".2"/>`;
  a+=F(`M${pw} 2l7 5v${ph-3}l-7 -4z`,C.oat)+S(`M${pw} 2l7 5v${ph-3}l-7 -4`,1.5)+S(`M${pw+3.5} 14h.01M${pw+3.5} 30h.01M${pw+3.5} 46h.01M${pw+3.5} 62h.01`,2,.6);
  a+=F(`M0 0H${pw}V${ph}H0Z`,C.sheet)+pic+K('edge',S(wr(p,0,0,pw,ph,.7),2.2));
  let lift=G(a,`translate(${x} ${R(top)}) rotate(${rot} ${pw/2} ${ph})`)+Wa(rc(-48,bot-1,96,7),C.kraft,.8,.9)+S(wr(p,-48,bot-1,96,7,.4),1.7);
  s+=K('lift',lift);
  // (never wider than the canvas it names: a longer name stands on two lines, the slip that much higher up the easel's legs)
  const one=tw(name,14,600)<=100,ls=one?[name]:fit(name,12.5,106,{weight:600}),up=ls.length>1?13:0,sh=27+up;
  const sw=Math.min(124,Math.max(80,Math.round(Math.max(...ls.map(l=>tw(l,one?14:12.5,600)))+(one?24:18)))),sr=[1.2,-1,.6,-1.4,1,-.6,1.3,-1.1,.7][i%9];
  let b=`<path d="${p.fill([[-sw/2,0],[sw/2,0],[sw/2,sh],[-sw/2,sh]],2.5,3,.5)}" fill="${C.ink}" fill-opacity=".18"/>`+F(`M${-sw/2} 0H${sw/2}V${sh}H${-sw/2}Z`,C.sheet)+K('edge2',S(wr(p,-sw/2,0,sw,sh,.4),1.6,.95));
  b+=K('nm',ls.map((l,j)=>TXT(0,one?18.5:(ls.length>1?15.5:18)+j*14.5,l,one?14:12.5,500,'#3F3E3A','middle',UI)).join(''))+
    K('mark',S(`M${-sw/2+10} ${sh-3}q${sw/4} -4 ${sw/2-10} -1q${sw/4} 3 ${sw/2-10} -1`,3.2,1,C.clayDD));
  return {w:124,vb:[-74,-132,148,166],svg:s+G(b,`translate(0 ${-1-up}) rotate(${sr})`)};
 }
 // ---- more of the same, waiting: a few canvases leaning one against another, their number on a slip at their foot
 //      (a row too long for the bench keeps the rest here; a press brings them out)
 function stack(seed,name,n=3){
  const p=pen(seed),m=Math.max(2,Math.min(4,n));let s=F(p.ell(4,4,50,4.5,1),C.shade,.17),a='';
  for(let i=m-1;i>=0;i--){
   const x=-34+i*13,lean=-7-i*2.5,q=[[x,-96+i*5],[x+54,-98+i*5],[x+56,-14],[x+2,-12]];
   a+=G(
    `<path d="${p.fill(q,3,3.5,.5)}" fill="${C.shade}" fill-opacity=".16"/>`+F(P(q),i?C.oat:C.sheet)+S(quadOut(pen(seed+3+i),q,.6),1.9)+(i?S(`M${x+9} ${-88+i*5}l40 70M${x+48} ${-90+i*5}l-38 72`,1.1,.4,C.kraftDD):S(`M${x+9} ${-80}q18 -9 36 -1M${x+9} ${-64}q16 -6 30 0M${x+9} ${-48}q20 -8 38 -1`,1.2,.4)),
    `rotate(${R(lean)} ${x+28} -12)`);
  }
  s+=K('lift',a);
  const sw=Math.max(72,Math.round(tw(name,14,600)+24)),
   b=`<path d="${p.fill([[-sw/2,0],[sw/2,0],[sw/2,27],[-sw/2,27]],2.5,3,.5)}" fill="${C.ink}" fill-opacity=".18"/>`+F(`M${-sw/2} 0H${sw/2}V27H${-sw/2}Z`,C.sheet)+K('edge2',S(wr(p,-sw/2,0,sw,27,.4),1.6,.95))+K('nm',TXT(0,18.5,name,14,500,'#3F3E3A','middle',UI));
  return {w:Math.max(100,sw+10),vb:[-62,-132,124,166],svg:s+G(b,'translate(0 -1) rotate(-1.1)')};
 }
 // ---- a note: what the settings have just said (a backup was written, a file could not be read, a question before
 //      something is replaced), on a sheet held in its own small block, a strip of tape across its top
 function wrap(text,size,max,weight=500,font=UI){
  const out=[];let line='';
  for(const word of String(text??'').split(/\s+/).filter(Boolean)){
   const next=line?line+' '+word:word;
   if(line&&tw(next,size,weight,font)>max){out.push(line);line=word;}else line=next;
  }
  if(line)out.push(line);return out;
 }
 function note(seed,text,{title='',max=236,most=7}={}){
  title=cut(title,14.5,max,600,SERIF);
  const p=pen(seed),size=14.5,lines=fit(text,size,max,{lines:most});
  const th=title?27:9,w=Math.max(132,Math.ceil(Math.max(title?tw(title,14.5,600,SERIF):0,...lines.map(l=>tw(l,size,500)),0)+30)),h=th+lines.length*20+9,top=-h-8;
  let a=`<path d="${p.fill([[-w/2,top],[w/2,top],[w/2,0],[-w/2,0]],3.5,4,.6)}" fill="${C.shade}" fill-opacity=".18"/>`+F(`M${-w/2} ${top}H${w/2}V0H${-w/2}Z`,C.sheet)+S(wr(p,-w/2,top,w,h+8,.6),2);
  a+=G(Wa(rc(-27,-6,54,13),C.gold,.8,.9,.9)+S(wr(p,-27,-6,54,13,.3),1.2,.7),`translate(0 ${R(top)}) rotate(-2.5)`);
  if(title)a+=TXT(-w/2+15,top+24,title,14.5,600,C.ink,'start',SERIF);
  lines.forEach((line,i)=>{a+=TXT(-w/2+15,top+th+15+i*20,line,size,500,'#3F3E3A','start',UI);});
  const rot=[-1,.8,-.6,1.1][seed%4]*(w>240?.6:1);
  return {w:w+8,h:h+8,vb:[-(w/2+14),top-20,w+30,h+8+32],svg:shadeAt(p,4,w/2+10)+G(a,`translate(0 -8) rotate(${rot})`)+block(p,0,R(Math.min(w*.4,90)))};
 }
 const api={pen,C,R,S,F,Wa,SH,HI,G,K,P,rc,wl,wr,quadOut,TXT,E,tw,wrap,cut,fit,UI,SERIF,sign,slab,slip,tab,drawerOut,card,easel,stack,note,underline};
 root.ReserveStudioKit=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
