'use strict';
// The companion's frame player (extension/pet-film.js) without a canvas: it keeps every frame that was asked for, and which
// of them would have been drawn (the real one lets a frame go that is the same as the last). `ready` can hold a movement back.
const {CLIPS,BOX,paints,handOf}=require('../extension/pet-film.js');
function standIn(time){
 const asked=[],drawn=[],dressed=[],late=new Set(),state={players:0,destroyed:0,readAlls:0};
 const film={CLIPS,BOX,paints,handOf,
  create(){
   state.players++;let last='';
   return {ready:name=>!late.has(name),need:async name=>!late.has(name),dress(look){const key=JSON.stringify(look);if(dressed.at(-1)?.key===key)return false;dressed.push({at:time(),key,...look});last='';return true;},
    show(shot){if(late.has(shot.clip))return false;asked.push({when:time(),...shot});const key=[shot.clip,shot.i,shot.mirror,shot.shut,shot.thing,shot.thing?Math.round(shot.at*48):0].join();if(key!==last){last=key;drawn.push({when:time(),...shot});}return true;},
    destroy(){state.destroyed++;}};
  },
  async readAll(){state.readAlls++;return true;}
 };
 return {film,asked,drawn,dressed,late,state,last:()=>drawn.at(-1)};
}
module.exports={standIn};
