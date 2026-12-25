'use strict';
// A very small DOM for the "What's new" panel tests (tests/whatsnew.test.cjs): elements, the selectors whatsnew.js uses
// (tag, .class, [attr], [attr="value"], :scope, descendant and ">" combinators, lists), events with bubbling and
// AbortSignal removal, <template> (the root tag only) and <dialog>. Not a browser: no layout, no CSS.
class Node{constructor(doc){this.ownerDocument=doc;this.parentNode=null;this.childNodes=[];}
 get parentElement(){return this.parentNode&&this.parentNode.nodeType===1?this.parentNode:null;}}
class Text extends Node{constructor(doc,t){super(doc);this.nodeType=3;this.data=String(t);}get textContent(){return this.data;}}
class Element extends Node{
 constructor(doc,tag){super(doc);this.nodeType=1;this.localName=String(tag).toLowerCase();this.tagName=this.localName.toUpperCase();this.attrs={};this.listeners=[];this.scrollTop=0;this.disabled=false;this.open=false;this.rendered=true;
  this.style={props:{},setProperty:(k,v)=>{this.style.props[k]=v;}};
  this.dataset=new Proxy({},{get:(o,k)=>this.attrs['data-'+String(k).replace(/[A-Z]/g,c=>'-'+c.toLowerCase())],set:(o,k,v)=>{this.attrs['data-'+String(k).replace(/[A-Z]/g,c=>'-'+c.toLowerCase())]=String(v);return true;}});
  if(this.localName==='template'){this.content={firstChild:null,firstElementChild:null};}}
 get children(){return this.childNodes.filter(n=>n.nodeType===1);}
 get firstElementChild(){return this.children[0]||null;}
 get nextElementSibling(){const s=this.parentNode?.children||[];return s[s.indexOf(this)+1]||null;}
 get className(){return this.attrs.class||'';}set className(v){this.attrs.class=String(v);}
 get classList(){const el=this;return {contains:c=>el.className.split(/\s+/).includes(c)};}
 get id(){return this.attrs.id||'';}set id(v){this.attrs.id=String(v);}
 get hidden(){return 'hidden' in this.attrs;}set hidden(v){if(v)this.attrs.hidden='';else delete this.attrs.hidden;}
 get textContent(){return this.childNodes.map(n=>n.textContent).join('');}
 set textContent(v){for(const n of this.childNodes)n.parentNode=null;this.childNodes=[];if(v!==''&&v!=null)this.append(new Text(this.ownerDocument,v));}
 set innerHTML(html){
  // (only <template> is filled from markup here: its root element and that element's attributes; the rest stays text)
  const m=/^\s*<([a-z][\w-]*)([^>]*)>/i.exec(String(html));if(!m){this.content={firstChild:null,firstElementChild:null};return;}
  const el=new Element(this.ownerDocument,m[1]);for(const a of m[2].matchAll(/([\w:-]+)="([^"]*)"/g))el.attrs[a[1]]=a[2];el.markup=String(html);
  this.content={firstChild:el,firstElementChild:el};
 }
 getAttribute(k){return k in this.attrs?this.attrs[k]:null;}setAttribute(k,v){this.attrs[k]=String(v);}removeAttribute(k){delete this.attrs[k];}hasAttribute(k){return k in this.attrs;}
 detach(n){if(n.parentNode)n.parentNode.childNodes=n.parentNode.childNodes.filter(x=>x!==n);n.parentNode=null;}
 append(...ns){for(const n of ns){if(n==null)continue;const node=typeof n==='string'?new Text(this.ownerDocument,n):n;this.detach(node);node.parentNode=this;this.childNodes.push(node);}}
 prepend(n){this.detach(n);n.parentNode=this;this.childNodes.unshift(n);}
 insertBefore(n,ref){if(!ref)return this.append(n),n;this.detach(n);const i=this.childNodes.indexOf(ref);n.parentNode=this;this.childNodes.splice(i<0?this.childNodes.length:i,0,n);return n;}
 after(n){const p=this.parentNode;p.detach(n);n.parentNode=p;p.childNodes.splice(p.childNodes.indexOf(this)+1,0,n);}
 replaceChildren(...ns){for(const n of this.childNodes)n.parentNode=null;this.childNodes=[];this.append(...ns);}
 remove(){if(this.parentNode)this.parentNode.detach(this);}
 get isConnected(){let n=this;while(n.parentNode)n=n.parentNode;return n===this.ownerDocument;}
 contains(n){for(let x=n;x;x=x.parentNode)if(x===this)return true;return false;}
 descendants(){const out=[];for(const c of this.children)out.push(c,...c.descendants());return out;}
 matches(sel,scope=null){return split(sel).some(s=>chain(this,parse(s),scope));}
 querySelectorAll(sel){return this.descendants().filter(n=>n.matches(sel,this));}
 querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
 closest(sel){for(let n=this;n&&n.nodeType===1;n=n.parentNode)if(n.matches(sel))return n;return null;}
 getRootNode(){let n=this;while(n.parentNode)n=n.parentNode;return n;}
 addEventListener(type,fn,opts={}){const entry={type,fn};this.listeners.push(entry);opts?.signal?.addEventListener?.('abort',()=>{this.listeners=this.listeners.filter(x=>x!==entry);});}
 removeEventListener(type,fn){this.listeners=this.listeners.filter(x=>x.type!==type||x.fn!==fn);}
 dispatch(type,extra={}){const event={type,target:this,defaultPrevented:false,stopped:false,preventDefault(){this.defaultPrevented=true;},stopPropagation(){this.stopped=true;},...extra};
  for(let n=this;n&&!event.stopped;n=n.parentNode)for(const l of [...(n.listeners||[])])if(l.type===type)l.fn.call(n,event);return event;}
 click(){if(!this.disabled)return this.dispatch('click');}
 focus(){this.ownerDocument.activeElement=this;}
 getClientRects(){for(let n=this;n&&n.nodeType===1;n=n.parentNode)if(n.hidden||!n.rendered)return [];return [{}];}
 getBoundingClientRect(){return {left:0,top:0,right:100,bottom:100,width:100,height:100};}
 showModal(){this.open=true;}close(){if(!this.open)return;this.open=false;this.dispatch('close');}
}
class Document extends Node{
 constructor(){super(null);this.ownerDocument=this;this.nodeType=9;this.activeElement=null;this.head=new Element(this,'head');this.body=new Element(this,'body');this.head.parentNode=this;this.body.parentNode=this;this.childNodes=[this.head,this.body];}
 createElement(tag){return new Element(this,tag);}
 detach(n){this.childNodes=this.childNodes.filter(x=>x!==n);n.parentNode=null;}
 querySelector(sel){return this.body.querySelector(sel)||this.head.querySelector(sel);}
}
// "a, b" (no commas inside quotes are needed here)
function split(sel){const out=[];let depth=0,quote='',cur='';for(const ch of sel){if(quote){if(ch===quote)quote='';cur+=ch;continue;}if(ch==='"'||ch==="'"){quote=ch;cur+=ch;continue;}if(ch==='['||ch==='(')depth++;if(ch===']'||ch===')')depth--;if(ch===','&&!depth){out.push(cur.trim());cur='';continue;}cur+=ch;}if(cur.trim())out.push(cur.trim());return out;}
// one selector -> [[combinator, compound], ...] from the left
function parse(sel){const parts=[];let cur='',quote='',depth=0;const flush=c=>{if(cur.trim())parts.push(cur.trim());cur='';if(c)parts.push(c);};
 for(const ch of sel){if(quote){if(ch===quote)quote='';cur+=ch;continue;}if(ch==='"'||ch==="'"){quote=ch;cur+=ch;continue;}if(ch==='[')depth++;if(ch===']')depth--;if(!depth&&ch==='>'){flush('>');continue;}if(!depth&&/\s/.test(ch)){flush(' ');continue;}cur+=ch;}flush();
 const out=[];let comb=null;for(const p of parts){if(p==='>'){comb='>';continue;}if(p===' '){if(comb!=='>')comb=comb===null&&!out.length?null:' ';continue;}out.push([out.length?(comb||' '):null,p]);comb=null;}return out;}
function compound(el,s,scope){
 if(s===':scope')return el===scope;
 let rest=s.replace(/^:scope/,'');if(s.startsWith(':scope')&&el!==scope)return false;
 const attrs=[];rest=rest.replace(/\[([\w-]+)(?:="([^"]*)")?\]/g,(_,k,v)=>{attrs.push([k,v]);return '';});
 const tag=/^[a-z][\w-]*/i.exec(rest)?.[0];if(tag&&el.localName!==tag.toLowerCase())return false;
 for(const m of rest.matchAll(/\.([\w-]+)/g))if(!el.className.split(/\s+/).includes(m[1]))return false;
 for(const m of rest.matchAll(/#([\w-]+)/g))if(el.id!==m[1])return false;
 for(const [k,v]of attrs)if(!(k in el.attrs)||v!==undefined&&el.attrs[k]!==v)return false;
 return true;
}
function chain(el,parts,scope){
 const [comb,last]=parts[parts.length-1];if(!compound(el,last,scope))return false;if(parts.length===1)return true;
 const restParts=parts.slice(0,-1);
 if(comb==='>'){const p=el.parentNode;return !!p&&p.nodeType===1?chain(p,restParts,scope):!!p&&restParts.length===1&&restParts[0][1]===':scope'&&p===scope;}
 for(let p=el.parentNode;p;p=p.parentNode){if(p===scope&&restParts.length===1&&restParts[0][1]===':scope')return true;if(p.nodeType===1&&chain(p,restParts,scope))return true;}
 return false;
}
module.exports={Document,Element,Text};
