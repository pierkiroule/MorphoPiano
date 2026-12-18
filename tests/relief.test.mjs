import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {SoundCheck,reliefSettings} from '../src/reliefEngine.ts';
import {ALL} from '../src/morph.ts';

test('no signal never grants monitoring, returned pilot rejects connection',()=>{
 const check=new SoundCheck();
 for(let i=0;i<100;i++)assert.equal(check.observe(0),'note');
 assert.equal(check.observe(.1),'quiet');
 for(let i=0;i<9;i++)assert.equal(check.observe(0),'quiet');
 assert.equal(check.observe(0),'tone');
 assert.equal(check.observe(.001),'return');
});
test('probe requires uninterrupted quiet, clipping fails closed',()=>{
 const check=new SoundCheck();
 check.observe(.1);
 for(let i=0;i<10;i++)check.observe(0);
 for(let i=0;i<31;i++)assert.equal(check.observe(0),'probe');
 assert.equal(check.observe(0),'clear');
 assert.equal(check.observe(1),'clip');
});
test('all voices have a bounded wet send and the dry endpoint silences it',()=>{
 const profiles=ALL.map((_,i)=>reliefSettings(i,1));
 assert.equal(new Set(profiles.map(String)).size,36);
 profiles.forEach(([o,g,s,v],i)=>{
  assert.ok(o+g<=1&&s<=1&&v<=.7);
  assert.equal(reliefSettings(i,0)[3],0);
 });
});
test('processor never passes dry input, produces stereo tails and stops on overload',()=>{
 let DSP;const messages=[];
 runInNewContext(readFileSync('public/relief.worklet.js','utf8'),{
  AudioWorkletProcessor:class{port={postMessage:m=>messages.push(m)}},
  sampleRate:48000,registerProcessor:(_,ctor)=>DSP=ctor
 });
 const fx=new DSP();
 function render(amp){
  const input=new Float32Array(128);input[0]=amp;
  const out=[new Float32Array(128),new Float32Array(128)];
  const ok=fx.process([[input]],[out]);
  return {ok,peaks:out.map(a=>Math.max(...a.map(Math.abs)))};
 }
 for(let i=0;i<60;i++)assert.deepEqual(render(.1).peaks,[0,0]);
 fx.port.onmessage({data:reliefSettings(0,1)});
 fx.port.onmessage({data:'start'});
 assert.deepEqual(render(.4).peaks,[0,0]);
 const result=Array.from({length:200},()=>render(0));
 for(const channel of [0,1])assert.ok(result.some(r=>r.peaks[channel]>0));
 assert.equal(render(1).ok,false);
 assert.equal(messages.at(-1),'clip');
});
test('COSMOS caps the modal bank and audio grains, flushes on collection change',()=>{
 let DSP;
 runInNewContext(readFileSync('public/relief.worklet.js','utf8'),{
  AudioWorkletProcessor:class{port={postMessage(){}}},sampleRate:48000,registerProcessor:(_,ctor)=>DSP=ctor
 });
 const fx=new DSP(),send=data=>fx.port.onmessage({data});
 send([...reliefSettings(35,1),35]);send('start');
 for(let i=0;i<42;i++){
  send({kind:'cosmos-key',n:69});send({kind:'cosmos-grain',n:69});
 }
 assert.equal(fx.modes.length,12);assert.equal(fx.grains.length,6);
 const block=new Float32Array(128),out=[block.slice(),block.slice()];
 for(let b=0;b<60;b++){
  for(let i=0;i<128;i++)block[i]=.2*Math.sin(2*Math.PI*440*(128*b+i)/48000);
  fx.process([[block]],[out]);assert.ok(out.every(a=>a.every(Number.isFinite)));
 }
 assert.ok(Math.abs(fx.modes[0].x)+Math.abs(fx.modes[0].y)>.005);
 send([...reliefSettings(1,1),1]);assert.equal(fx.modes.length+fx.grains.length,0);
});
