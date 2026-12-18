import {test} from 'node:test';
import assert from 'node:assert/strict';
import {waveform,rotation,clampMix,sector} from '../src/consoleMath.ts';
test('the crown starts at noon and wraps smoothly',()=>{
 for(let i=0;i<12;i++)assert.equal(sector(i*Math.PI/6-Math.PI/2),i);
 assert.ok(Math.abs(rotation(Math.PI-.05,-Math.PI+.05)-.1)<1e-8);
 assert.equal(clampMix(-.1),0);assert.equal(clampMix(1.2),1);
});
test('independent waveforms preserve impulses and polarity',()=>{
 const a=new Float32Array(48000),b=a.slice();a[99]=1;b[47999]=-1;
 assert.match(waveform(a),/M0 1.00V32.00/);assert.match(waveform(b),/M479 32.00V63.00/);
});
test('loop queue dependencies are initialized on first render',async()=>{
 const {readFileSync}=await import('node:fs');
 const code=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');
 const declaration=code.indexOf('const [chopping,');
 const dependency=code.indexOf('[busy,air,chopping,view]');
 if(dependency!==-1)assert.ok(declaration>=0&&declaration<dependency,'chopping read before initialization');
});
import {ALL,stageOrder,variants} from '../src/morph.ts';
test('stage ring preserves stored ids and skips alternate colours',()=>{
 const ids=[...stageOrder(0),...stageOrder(12),...stageOrder(24)];
 assert.equal(ids.length,33);
 assert.deepEqual(ALL.filter((_,i)=>!ids.includes(i)).map(m=>m.name),['Ivoire','Acajou','Polaroïd']);
 for(const world of [0,12,24]){
  const list=stageOrder(world);
  list.forEach((id,i)=>{
   assert.equal(sector(i*2*Math.PI/list.length-Math.PI/2,list.length),i);
   assert.ok(!variants.has(ALL[id].id));
  });
 }
});
