import test from 'node:test';
import assert from 'node:assert/strict';
import {Ear,learn,listen,valid} from '../src/reso.ts';
import {INSTRUMENTS,loadTone} from '../src/morph.ts';
import {presetFragment,readPreset} from '../src/collection.ts';
const phrase=(gap=610,v=54)=>[48,55,62,69,76,71,64,60].map((n,i)=>({n,v:v+i%3*9,t:i*gap,end:i*gap+gap*.88,pedal:false}));
test('recent physical attacks are bounded, reattacks count, pedal is sampled',()=>{
 const e=new Ear();e.five=[];e.pedal=true;
 for(let i=0;i<5;i++)e.on(60,70,i*100);
 assert.equal(e.five.length,5);assert.equal(e.five[0].end,100);
 assert.equal(listen(e.five).pedal,1);e.five=null;
 for(let i=5;i<200;i++)e.on(60,70,i*100);
 assert.equal(e.notes.length,128);assert.equal(e.recent(120000).length,0);
});
test('five attacks adapt the same O and six are needed for cumulative learning',()=>{
 const m=INSTRUMENTS[1],five=phrase().slice(0,5);
 assert.equal(learn(m,undefined,five),null);
 assert.equal(learn(m,undefined,five.slice(1),true),null);
 const a=learn(m,undefined,five,true);
 const b=learn({...m,...a.result},a,phrase(190));
 assert.deepEqual(b.arp,a.arp);assert.equal(b.count,1);
 assert.equal(learn(m,b,phrase(190)),null);
 assert.ok(valid(JSON.parse(JSON.stringify(b))));
 assert.ok(!JSON.stringify(b).includes('"notes"'));
});
test('same gesture yields twelve distinct rules, no voice change and shareable sound',()=>{
 const outcomes=new Set();
 for(const m of INSTRUMENTS){
  const mem=learn(m,undefined,phrase());
  outcomes.add(JSON.stringify([mem.result.shapeA,mem.result.shapeB]));
  const adapted=loadTone(m,JSON.parse(JSON.stringify({...m,...mem.result})));
  const shared=readPreset(presetFragment(adapted,.75)).morph;
  for(const k of ['id','voice','color','name','editionNo'])assert.equal(shared[k],m[k]);
  for(const k in mem.result)assert.equal(shared[k],mem.result[k]);
 }
 assert.equal(outcomes.size,12);
});
test('dense playing leaves room, learning stays anchored through repeated sessions',()=>{
 for(const m of INSTRUMENTS){
  let mem=learn(m,undefined,phrase(85,102));
  assert.ok(mem.result.presence<.7);
  const initial=mem.base;
  for(let i=0;i<80;i++){
   const next=learn({...m,...mem.result},mem,phrase(i%2?85:840,i%2?102:30));
   assert.ok(valid(next));assert.deepEqual(next.base,initial);
   assert.ok(Math.abs(next.result.shapeA-1)<=.5);
   assert.ok(Math.abs(next.result.reverb-m.reverb)<=32);
   mem=next;
  }
  assert.equal(mem.count,81);
 }
});
