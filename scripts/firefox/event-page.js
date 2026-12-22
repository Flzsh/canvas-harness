/* Firefox only: the first file of its background page (scripts/firefox-build.cjs puts it there; Chrome never gets it).
   Chrome's background is a worker that imports its files; Firefox's is a page, and its manifest lists the same files in the
   same order, so there is nothing left to import. This stands in for importScripts: a listed file is loaded already, any
   other is refused, as Chrome's worker refuses one it did not import at its start. It is also how every file here knows
   that it runs in the background ("typeof importScripts==='function'"), which no other page of the extension has. */
(function(root){
 'use strict';
 if(typeof root.importScripts==='function')return;
 const listed=new Set((root.chrome.runtime.getManifest().background?.scripts||[]).map(file=>new URL(file,root.chrome.runtime.getURL('/')).href));
 root.importScripts=(...files)=>{
  for(const file of files)if(!listed.has(root.chrome.runtime.getURL(file)))throw Error('The background did not load '+file+'.');
 };
})(globalThis);
