/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. Third-party components retain their respective attribution. */
if(typeof module==='object'&&module.exports&&!globalThis.ReserveSite)require('./site.js');
(function(root){
 'use strict';
 const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
 function safeURL(value){
   try{const url=new URL(value,(globalThis.ReserveSite.origin()));return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:'#';}catch{return '#';}
 }
 function color(value,fallback='#286452'){return /^#[0-9a-f]{6}$/i.test(value||'')?value:fallback;}
 function safeRichHTML(html){
  const template=document.createElement('template');template.innerHTML=String(html||'');
  const tags=new Set(['P','BR','UL','OL','LI','STRONG','EM','B','I','H1','H2','H3','H4','BLOCKQUOTE','CODE','PRE','A','TABLE','THEAD','TBODY','TR','TD','TH','HR','SUB','SUP','U','S','DEL','INS','H5','H6','DIV','DL','DT','DD','CAPTION','TFOOT']);
  // (a power, an index and a line of its own carry meaning: 10<sup>-4</sup> must never read "10-4", nor two lines as one word;
  //  the other blocks a teacher's page is built of become plain blocks)
  const blocks=new Set(['SECTION','ARTICLE','ASIDE','HEADER','FOOTER','MAIN','NAV','ADDRESS','CENTER','FIGURE','FIGCAPTION','DETAILS','SUMMARY','FIELDSET','LEGEND']);
  const blocked=new Set(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','FORM','INPUT','BUTTON','TEXTAREA','SELECT','SVG','MATH','LINK','META','IMG','VIDEO','AUDIO']);
  // Mathematics (2.17.2, math.js): TeX between \( \), \[ \] or $$ $$ in a text node, and Canvas's equation images
  // (their TeX is in data-equation-content), are rendered as MathML that math.js builds itself; MathML already in the
  // teacher's HTML passes through math.js's own whitelist. Nothing inside code or pre is interpreted. Elements of
  // other namespaces report lower-case names, so the block list is checked without case (an svg never leaks its text).
  const M=root.ReserveMath,budget={left:M?.limits?.count??0};
  // A picture kept on this school's Canvas (a course file, as the page itself shows it) is shown, with its size so nothing
  // jumps as it comes. One from anywhere else is never fetched: its own words stand for it.
  function picture(node){
    const alt=String(node.getAttribute('alt')||'').replace(/\s+/g,' ').trim().slice(0,300),from=String(node.getAttribute('src')||'');let url=null;
    try{url=from.trim()?new URL(from,(globalThis.ReserveSite.origin())):null;}catch{}
    if(!url||!['https:','http:'].includes(url.protocol)||url.username||url.password)return escapeHTML(alt);
    if(url.origin===(globalThis.ReserveSite.origin())&&/^\/(?:(?:courses|users|groups|assessment_questions)\/[^/]+\/)?(?:files\/\d+(?:~\d+)?(?:\/|$)|equation_images\/)/.test(url.pathname)){
      const size=['width','height'].map(name=>[name,node.getAttribute(name)]).filter(([,n])=>/^[1-9]\d{0,3}$/.test(n||'')).map(([name,n])=>` ${name}="${n}"`).join('');
      return `<img src="${escapeHTML(url.href)}" alt="${escapeHTML(alt)}"${size} loading="lazy" decoding="async">`;
    }
    return node.closest?.('a[href]')?escapeHTML(alt||'Picture'):`<a href="${escapeHTML(url.href)}" target="_blank" rel="noopener noreferrer">${escapeHTML(alt||'Picture')} <span aria-hidden="true">↗</span></a>`;
  }
  function visit(node,raw){
    if(node.nodeType===3){const text=node.textContent;return M&&!raw&&M.hasMath(text)?M.renderText(text,budget):escapeHTML(text);}
    if(node.nodeType!==1)return '';
    const name=String(node.tagName).toUpperCase();
    if(name==='MATH'&&M)return M.cleanMathML(node);
    if(name==='IMG'){const tex=M?M.imageTeX(node):'';return tex?budget.left-->0?M.html(tex,{source:tex}):'':picture(node);}
    if(blocked.has(name))return '';
    const inside=Array.from(node.childNodes).map(child=>visit(child,raw||name==='CODE'||name==='PRE')).join('');
    if(blocks.has(name))return `<div>${inside}</div>`;
    if(name==='STRIKE')return `<s>${inside}</s>`;
    if(!tags.has(node.tagName))return inside;
    const tag=node.tagName.toLowerCase();
    if(tag==='a'){const url=safeURL(node.getAttribute('href'));return url==='#'?inside:`<a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${inside}</a>`;}
    let attributes='';
    if(tag==='td'||tag==='th')for(const name of ['colspan','rowspan']){const value=node.getAttribute(name);if(/^[1-9]\d?$/.test(value||''))attributes+=` ${name}="${value}"`;}
    return `<${tag}${attributes}>${inside}${['br','hr'].includes(tag)?'':`</${tag}>`}`;
  }
  return Array.from(template.content.childNodes).map(child=>visit(child,false)).join('');
 }
 function wallTimeToISO(value,timeZone){
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw Error('Choose a valid date and time.');
  const target=Date.parse(value+':00Z');
  if(!Number.isFinite(target)||new Date(target).toISOString().slice(0,16)!==value)throw Error('Choose a valid calendar date and time.');
  const formatter=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function wall(ms){const p=Object.fromEntries(formatter.formatToParts(new Date(ms)).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;}
  // Probe both sides of a clock change, then round-trip every possible offset.
  const offsets=new Set([-86400000,0,86400000].map(delta=>Date.parse(wall(target+delta)+':00Z')-(target+delta)));
  const matches=[...offsets].map(offset=>target-offset).filter(ms=>wall(ms)===value).sort((a,b)=>a-b);
  if(!matches.length)throw Error('This local time does not exist because the clocks change. Choose another time.');
  return new Date(matches[0]).toISOString();
 }
 const api={escapeHTML,safeURL,color,safeRichHTML,wallTimeToISO};root.ReserveUI=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
