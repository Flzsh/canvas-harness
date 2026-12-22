/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. */
// Where the first run's drawing stands for a window: two views of one studio (first-run-art.js holds the drawing, A).
//   near(A,vw,vh)  stepped up to the canvas: the student's page on it, the looks set out on the bench in front
//                  (first-run-studio.js, and the end of the welcome page's walk)
//   far(A,vw,vh)   the whole room, the canvas carrying the first screen's words (the welcome page)
//   desk(A,vw,vh,o) "Make it yours": the bench's six drawers in view, one set of the open drawer's things on the bench
//                  (studio-desk.js)
// Numbers only, no page: both pages place their own things from what this returns.
(function(root){
 'use strict';
 // The room for a window whose bench things reach up to `top`: how large it stands, and the page on its canvas.
 function stand(A,vw,vh,top){
  const [canX,canY,canW,canH]=A.can,[PGX,PGY,PGW,PGH]=A.page;
  // the canvas takes the window's own shape (f: how much taller or lower than drawn), as far as the easel holds one;
  // the page then covers its whole face, up to the inked edge
  // (high: the room is never stepped closer than for a canvas .86 as tall as drawn, so a very low canvas in a very wide
  //  window leaves Biscuit, who stands where the ledge was drawn, in view above the bench's things)
  const f=Math.max(.68,Math.min(1.24,PGW*vh/(PGH*vw))),high=canH*Math.max(f,.86);
  // the room: as large as leaves the canvas clear above the bench's things; Biscuit kept in view where the canvas still fits
  const head=Math.max(18,Math.min(40,vh*.035));
  const s=Math.max(.45,Math.min((top-12-head)/(high+24),vw*.94/(canW+13)));
  // (a tall window: the canvas stands midway between the top and the bench's things, as far as the room's own top allows)
  const y0=Math.max(head,Math.min((top-12-(high+24)*s)/2,(canY-8)*s));
  let tx=Math.min(Math.max(vw/2-(canX+canW/2)*s,12-560*s),vw-Math.max(8,vw*.025)-(canX+canW+13)*s);tx=Math.max(Math.min(tx,0),Math.min(0,vw-A.W*s));
  const ty=y0-canY*s;
  // the page on the canvas: the whole window made small. A window wider than the easel can follow (about three times
  // as wide as it is high) leaves bare canvas under the page; one taller than it can follow shows the page's upper part.
  const px=tx+PGX*s,
    py=ty+(canY+(PGY-canY)*f)*s,
    pw=PGW*s,
    sigma=pw/vw,
    ph=Math.min(PGH*f*s,vh*sigma),
    over=vh-ph/sigma,
    cut=over<.5?0:over;   // (under half a pixel is the arithmetic's own dust: nothing is cut)
  return {s,f,tx,ty,px,py,pw,ph,sigma,cut};
 }
 function near(A,vw,vh){
  const N=A.looks.length;
  const m=Math.max(10,Math.min(28,vw*.014)),S=A.sign.w,M=A.mode.w,K=A.keep.w,LW=124;
  // the bench's things: one row while the names stay readable, two rows (a second tier behind) in a narrower window
  const tight=S+12+N*LW+12+M+12+K,natural=S+26+(N-1)*131+LW+26+M+26+K,upper=Math.ceil(N/2),lower=N-upper;
  let k=(vw-2*m)/tight,rows=1,pitch=LW,gap=12;
  if(k<.76){rows=2;pitch=128;gap=16;k=Math.min(1,(vw-2*m)/Math.max(S+gap+(upper-1)*pitch+LW,(lower-1)*pitch+LW+gap+M+gap+K));}
  else if(k>1){k=Math.min(1.2,Math.max(1,(vw-2*m)/natural));const free=(vw-2*m)/k-tight,u=Math.max(0,free)/(N+5);pitch=LW+Math.min(7,u);gap=12+Math.min(14,2*u);}
  const at={},yb=vh-(rows===2?48:64)*k,yt=yb-150*k;
  if(rows===1){
   const total=S+gap+(N-1)*pitch+LW+gap+M+gap+K;let x=(vw/k-total)/2;
   at.sign=[x+S/2,yb];x+=S+gap;at.looks=A.looks.map((_,i)=>[x+LW/2+i*pitch,yb]);x+=(N-1)*pitch+LW+gap;at.mode=[x+M/2,yb];x+=M+gap;at.keep=[x+K/2,yb];
  }else{
   const wa=S+gap+(upper-1)*pitch+LW,wb=(lower-1)*pitch+LW+gap+M+gap+K;let x=(vw/k-wa)/2;
   at.sign=[x+S/2,yt];x+=S+gap;at.looks=[];for(let i=0;i<upper;i++)at.looks.push([x+LW/2+i*pitch,yt]);
   x=(vw/k-wb)/2;for(let i=0;i<lower;i++)at.looks.push([x+LW/2+i*pitch,yb]);x+=(lower-1)*pitch+LW+gap;at.mode=[x+M/2,yb];x+=M+gap;at.keep=[x+K/2,yb];
  }
  const {s,f,tx,ty,px,py,pw,ph,sigma,cut}=stand(A,vw,vh,(rows===2?yt:yb)-122*k);
  return {vw,vh,k,rows,pitch,at,yb,yt,s,f,tx,ty,px,py,pw,ph,sigma,cut,nm:Math.max(1,Math.min(1.14,11.5/(14*k)))};
 }
 // "Make it yours" in the studio: the bench across the whole window with its six drawers in view, the sign at its left
 // end, "Done" at its right, and one set of the open drawer's things between them.
 //   o.widths  the things' widths, in the order they stand;  o.sign, o.done  those two things' widths;  o.tall  the tallest thing
 //   o.late    how many of the last things have only just arrived
 // Gives the room and the page as near() does, and: k (the things' size), kb (the bench's), yb (the bench top),
 // at.sign (null in a window too narrow for it), at.done, at.things[i], and each drawer's front on the window (drawers[i]:
 // x, y, w, h; mid: its middle).
 // (how much room the bench has for things between the sign and "Done", in the things' own units)
 const deskSize=vw=>Math.max(.8,Math.min(1.3,vw/1707));
 function deskFree(vw,o={}){return vw/deskSize(vw)-40-((o.sign||0)+26)-(26+(o.done||0));}
 function desk(A,vw,vh,o={}){
  const all=o.widths||[],late=Math.min(o.late||0,all.length),widths=all.slice(0,all.length-late),come=all.slice(all.length-late),S=o.sign||0,K=o.done||0,tall=o.tall||134;
  const D=A.drawers||{x:28,y:A.bt+82,w:(A.W-106)/6,h:86,gap:10,n:6};
  const kb=vw/A.W,m=20;let k=deskSize(vw),gap=22,sign=S>0;
  const sum=widths.reduce((a,b)=>a+b,0),n=widths.length,need=g=>(sign?S+26:0)+sum+Math.max(0,n-1)*g+26+K;
  // a set too wide for the window: the things draw closer, then the sign steps aside, then everything is made smaller
  let room=vw/k-2*m;
  if(need(gap)>room){gap=Math.max(10,gap-(need(gap)-room)/Math.max(1,n-1));
   if(need(gap)>room&&sign){sign=false;gap=Math.max(10,Math.min(22,(room-need(0))/Math.max(1,n-1)));}
   if(need(gap)>room){k=Math.max(.5,k*room/need(gap));room=vw/k-2*m;}}
  // how much of the bench's front is in view: the drawers whole where the window is tall enough, down to their pulls where it is not
  const below=Math.max((D.y-A.bt+58)*kb,Math.min((D.y-A.bt+D.h+26)*kb,vh*.2)),yb=vh-below;
  const at={sign:sign?[m+S/2,yb]:null,done:[vw/k-m-K/2,yb],things:[]};
  // What stands there always is laid out by itself, in the middle. What has arrived (the last o.late things: a slab
  // that only stands once there is something to press it for, a note) stands after it where there is room; where
  // there is a little too little the row draws aside by as much; else the arrival stands in the sign's place, the
  // sign making way, so that nothing that stood there moves; and where even that cannot be, all is one row again.
  const left=m+(sign?S+26:0),right=vw/k-m-K-26,row=sum+Math.max(0,n-1)*gap,wide=come.reduce((a,b)=>a+b,0)+Math.max(0,come.length-1)*gap;
  let x=left+Math.max(0,(right-left-row)/2),first=0,aside=false;
  if(come.length){
   const over=x+row+(n?gap:0)+wide-right;
   if(over<=0){}
   else if(over<=Math.min(64,x-left))x-=over;
   else if(sign&&wide<=S+12){aside=true;first=m+Math.max(0,(S-wide)/2);}
   else if(over<=x-left)x-=over;
   else return desk(A,vw,vh,{...o,late:0});
  }
  for(const w of widths){at.things.push([x+w/2,yb]);x+=w+gap;}
  if(aside){at.sign=null;x=first;}
  for(const w of come){at.things.push([x+w/2,yb]);x+=w+gap;}
  const drawers=Array.from({length:D.n},(_,i)=>{const x=(D.x+i*(D.w+D.gap))*kb;return {x,y:yb+(D.y-A.bt)*kb,w:D.w*kb,h:D.h*kb,mid:x+D.w*kb/2};});
  return {vw,vh,k,kb,yb,at,gap,drawers,...stand(A,vw,vh,yb-tall*k)};
 }
 function far(A,vw,vh){
  const [canX,,canW]=A.can;
  // the whole room covers the window; never so small that the words on the canvas cannot be read
  const s=Math.max(vw/A.W,vh/A.H,.73);
  let tx=Math.min(Math.max((vw-A.W*s)/2,16-canX*s),vw-16-(canX+canW+13)*s);tx=Math.max(Math.min(tx,0),Math.min(0,vw-A.W*s));
  return {vw,vh,s,f:1,tx,ty:0};
 }
 // The canvas's shape, as styles for the drawing's own groups: its face and its shade on the wall grow from the canvas's
 // top edge (.cface, .cshade), and the ledge with what lies on it follows the canvas's foot (.cledge).
 function shape(A,f){
  const y=A.can[1],h=A.can[3];
  return {face:`translate(0px,${y}px) scale(1,${f.toFixed(5)}) translate(0px,${-y}px)`,ledge:`translate(0px,${((f-1)*h).toFixed(2)}px)`};
 }
 // The close look: how near the canvas goes to something on the page, and where it looks. vw, vh: the page as the
 // canvas's face shows it at 1 (page units); box [left, top, right, bottom]: what changed. The whole of it is in view
 // with air round it, and its middle is the middle of the look: never a part of it, never its head alone. A small
 // thing is gone closer to than a large one (a pony, a button: up to 4.5 times; a card: about 2.3), and a thing as
 // wide as the page is not gone close to at all (z near 1: the caller leaves the page as it is). Nothing of it in
 // view: null.
 function lookAt(vw,vh,box,o={}){
  if(!box||!(vw>0)||!(vh>0))return null;
  const pad=o.pad??.16,l=Math.max(0,box[0]),t=Math.max(0,box[1]),r=Math.min(vw,box[2]),b=Math.min(vh,box[3]),w=r-l,h=b-t;
  if(!(w>=8&&h>=8))return null;
  // (a thing partly outside the page: how near is still measured by the whole of it, so the sliver of it that is
  //  in view is not taken for a small thing and gone right up to)
  const W=Math.max(w,Math.min(vw,box[2]-box[0])),H=Math.max(h,Math.min(vh,box[3]-box[1]));
  const fit=Math.min(vw/(W*(1+2*pad)),vh/(H*(1+2*pad))),cap=Math.max(2.3,Math.min(o.max??4.5,2.3*150/Math.max(W,H)));
  return {z:Math.max(1,Math.min(fit,cap)),cx:(l+r)/2,cy:(t+b)/2,w,h};
 }
 const api={near,far,desk,deskFree,shape,lookAt};root.ReserveFirstRunLayout=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
