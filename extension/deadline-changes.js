// Adapted from Gary Wu's pull request #52 to Canvas Harness.
/*! Canvas Harness · Deadline changes · Original creator Flzsh · GPL-3.0-only. */
(function(root){'use strict';
 const M=root.ReserveDeadlineModel||(typeof module==='object'&&module.exports?require('./deadline-model.js'):null);
 const enabled=()=>!root.ReserveFeatures||root.ReserveFeatures.enabled('deadline-changes');
 async function record(store,snapshot,{current=()=>true}={}){
  if(!enabled()||!current()||!store?.updateDeadlineChanges)return;
  if(store.owner?.origin!==snapshot.origin||String(store.owner?.accountId)!==String(snapshot.user?.id))throw Error('Deadline observations belong to another Canvas account.');
  return store.updateDeadlineChanges(previous=>current()&&enabled()?M.observe(previous,snapshot):undefined);
 }
 const api={record};if(typeof module==='object'&&module.exports)module.exports=api;else root.ReserveDeadlineChanges=api;
})(globalThis);
