import test from 'node:test';
import assert from 'node:assert/strict';
import {finishMaster,measure,MASTER_PRESETS,CEILING} from '../src/mastering.ts';
const input=(channels,rate=48000)=>({channels,rate,frames:channels[0].length,peak:0});
test('linked limiter honors sample peak ceiling, preserves duration',()=>{
 const l=Float32Array.from({length:48000},(_,i)=>Math.sin(i*.07)*.85),r=l.slice();
 const pcm=finishMaster(input([l,r]),{...MASTER_PRESETS.Horizon,level:-16});
 assert.equal(pcm.frames,48000);assert.ok(measure(pcm.channels).peak<=CEILING+1e-7);assert.deepEqual(l,r);
});
test('silence stays finite and silent',()=>{const p=finishMaster(input([new Float32Array(512)]),MASTER_PRESETS.Naturel);assert.equal(p.peak,0);assert.equal(measure(p.channels).rms,0);});
test('stereo width preserves center and mono remains mono',()=>{const a=new Float32Array(512).fill(.1),b=a.slice();const p=finishMaster(input([a,b]),MASTER_PRESETS.Horizon);assert.deepEqual(p.channels[0],p.channels[1]);assert.equal(finishMaster(input([a.slice()]),MASTER_PRESETS.Intime).channels.length,1);});
test('invalid samples rejected',()=>assert.throws(()=>measure([new Float32Array([NaN])])));
test('capture worklet copies input to PCM but emits only zeros',async()=>{
 const {readFileSync}=await import('node:fs');const {runInNewContext}=await import('node:vm');let Capture;const messages=[];
 const context={AudioWorkletProcessor:class{constructor(){this.port={postMessage:m=>messages.push(m)};}},registerProcessor:(name,cls)=>{Capture=cls;},currentFrame:0,Float32Array};
 runInNewContext(readFileSync(new URL('../public/capture.worklet.js',import.meta.url),'utf8'),context);
 const collector=new Capture();collector.port.onmessage({data:'start'});
 const input=new Float32Array([.8,-.4,.2]),output=new Float32Array(3).fill(1);
 collector.process([[input]],[[output]]);
 collector.port.onmessage({data:'stop'});
 assert.deepEqual([...output],[0,0,0]);assert.deepEqual([...messages.find(m=>m.type==='pcm').data[0]],[...input]);
});
