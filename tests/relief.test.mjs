import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {SoundCheck,reliefSettings} from '../src/reliefEngine.ts';
import {ALL,stageOrder} from '../src/morph.ts';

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
 assert.equal(check.observe(NaN),'clip');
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
 assert.equal(render(1).ok,true);
 const full=new Float32Array(128).fill(1);
 assert.equal(fx.process([[full]],[[full.slice(),full.slice()]]),false);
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
import {NativeMorph} from '../src/nativeMorph.ts';
test('Relief trims the piano before capture and restores the original channel levels',()=>{
 const levels=new Map();
 const engine=new NativeMorph({send:([status,cc,v])=>{
  if((status&240)===176&&cc===7)levels.set(status,v);
  return true;
 }});
 engine.configure(ALL[0],.8);
 const original=new Map(levels);
 assert.ok(original.size>=5);
 engine.setReliefLevel(.72);
 for(const [ch,value] of original)assert.ok(Math.abs(levels.get(ch)-value*.72)<1);
 engine.setReliefLevel(1);
 assert.deepEqual(levels,original);
 engine.panic();
});
test('a peak can start the sound check but still blocks a returned probe',()=>{
 const check=new SoundCheck();
 assert.equal(check.observe(1),'quiet');
 for(let i=0;i<10;i++)check.observe(0);
 assert.equal(check.observe(1),'return');
});
test('featured colours have distinct finite responses to the same chord',()=>{
 let DSP;
 const sampleRate=48000;
 runInNewContext(readFileSync('public/relief.worklet.js','utf8'),{
  AudioWorkletProcessor:class{port={postMessage(){}}},sampleRate,registerProcessor:(_,ctor)=>DSP=ctor
 });
 const input=Float32Array.from({length:sampleRate},(_,i)=>{
  const t=i/sampleRate;
  return .09*Math.exp(-5*t)*[261.63,329.63,392].reduce((s,f)=>s+Math.sin(2*Math.PI*f*t),0);
 });
 const signatures=new Set();
 for(const id of [0,12,24].flatMap(stageOrder)){
  const fx=new DSP({processorOptions:{timeline:[[0,[...reliefSettings(id,.6),id]]]}});
  const out=[input.slice(),input.slice()];
  assert.equal(fx.process([[input]],[out]),true);
  const energy=out.map(ch=>ch.reduce((sum,x)=>sum+x*x,0));
  assert.ok(energy.every(v=>Number.isFinite(v)&&v>1),ALL[id].name);
  signatures.add(energy.map(v=>v.toFixed(2)).join());
 }
 assert.equal(signatures.size,15);
});
