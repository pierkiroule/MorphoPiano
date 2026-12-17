import test from 'node:test';
import assert from 'node:assert/strict';
import {buildKit,readKit,renderBar} from '../src/chop.ts';
const a=new Float32Array(96000);
for(let i=0;i<8;i++)a.fill(.8,100+i*12000,500+i*12000);
const audio={length:a.length,numberOfChannels:2,sampleRate:48000,getChannelData:i=>i?a:new Float32Array(a.length)};
test('Eight attacks on the right channel form eight ordered pads',()=>{
 const k=buildKit(audio);
 assert.equal(k.bpm,120);
 assert.equal(k.cuts.length,9);
 assert.ok(k.cuts.every((x,i)=>Math.abs(x-i*12000)<500));
 assert.deepEqual(readKit(audio,JSON.parse(JSON.stringify(k))),k);
 assert.deepEqual(readKit(audio,{...k,bpm:0}),k);
});
test('One stereo bar at 120 BPM keeps every pad and limits overlapping voices',()=>{
 const k=buildKit(audio,true);
 const pcm=renderBar(audio,k);
 assert.equal(pcm.frames,96000);
 assert.deepEqual(pcm.channels[1],a);
 assert.ok(pcm.channels[0].every(x=>x===0));
 const loud=renderBar(audio,{...k,bpm:100,rows:k.rows.map(()=>65535)});
 assert.equal(loud.frames,115200);
 assert.ok(loud.peak<=.921&&loud.channels[1].every(x=>Math.abs(x)<.921));
});
