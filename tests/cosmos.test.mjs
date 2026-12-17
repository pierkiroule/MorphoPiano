import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ALL,PATINE} from '../src/morph.ts';
import {NativeMorph} from '../src/nativeMorph.ts';
import {texture,grains} from '../src/grain.ts';
import {Take,cleanWork} from '../src/score.ts';
import {readPreset,presetFragment} from '../src/collection.ts';
import {learn} from '../src/reso.ts';
test('24 identities, PATINE only sends three piano programs, keeps seeded settings',t=>{
 assert.equal(new Set(ALL.map(m=>m.id)).size,24);
 t.mock.timers.enable({apis:['setTimeout']});
 for(const [i,m] of PATINE.entries()){
  const sent=[],p=new NativeMorph({send:d=>{sent.push(d);return true}});
  p.configure(m,.9);[40,60,67,72].forEach(n=>p.on(n,95));t.mock.timers.tick(1000);
  assert.ok(sent.filter(d=>(d[0]&240)===192).every(d=>d[1]===0||d[1]===1));
  p.panic();const count=sent.length;t.mock.timers.tick(2000);assert.equal(sent.length,count);
  const settings={...m,air:5+i,seed:123,wear:.35,reactivity:.6,second:2};
  const take=new Take(settings,.8,0);take.on(67,80,0);take.off(67,250);
  const saved=cleanWork({version:1,clips:[take.finish(300)]}).clips[0].settings[0].morph;
  for(const k of ['id','air','seed','wear','reactivity','second'])assert.equal(saved[k],settings[k]);
  assert.equal(readPreset(presetFragment(m,.7)).morph.name,m.name);
  assert.ok(learn(m,undefined,[40,55,60,64,67,72].map((n,j)=>({n,v:65,t:200*j,pedal:false}))));
 }
});
test('twelve deterministic procedural grains are audible and bounded',()=>{
 const signatures=new Set();
 for(const [k] of grains.entries()){
  const a=texture(k,7919,.53);assert.deepEqual(a,texture(k,7919,.53));
  assert.ok(a.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));assert.ok(a.some(x=>Math.abs(x)>.01));
  signatures.add(a.slice(1100,1120).join(','));
 }
 assert.equal(signatures.size,12);
});
