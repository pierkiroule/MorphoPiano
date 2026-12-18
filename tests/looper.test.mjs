import test from 'node:test';
import assert from 'node:assert/strict';
import {LoopSet,keys,drum,mixTracks,renderTrack} from '../src/looper.ts';
const buf={numberOfChannels:1,getChannelData:()=>Float32Array.of(1,.5)};
test('first pedal pair fixes loop period and overdubs keep phase',()=>{
 const s=new LoopSet();
 s.arm(1);s.hit(1.2,0,127,buf);assert.ok(s.close(3));
 assert.equal(s.period,2);assert.equal(s.selected,1);
 s.arm(4);s.hit(5.5,1,100,buf);s.close(6);
 assert.equal(s.tracks[1][0].time,.5);assert.equal(s.selected,2);
 s.arm(7);s.hit(7,3,80,buf);s.close(9);
 assert.equal(s.arm(10),false);
 s.stop();assert.equal(s.tracks[0].length,1);
 s.clear(1);assert.equal(s.period,2);s.clear(0);s.clear(2);assert.equal(s.period,0);
});
test('mix respects muted tracks, exact duration, wrap and peak limit',()=>{
 const s=new LoopSet();s.arm(0);for(let n=0;n<6;n++)s.hit(.9,n,127,buf);s.close(1);
 const pcm=mixTracks(s,10);assert.equal(pcm.frames,10);assert.ok(pcm.peak<=.901);
 assert.ok(pcm.channels[0][0]>0);assert.deepEqual(pcm.channels[0],pcm.channels[1]);
 s.muted[0]=true;assert.throws(()=>mixTracks(s,10),/silencieuses/);
});
test('empty loops and cancelled takes leave no stale recording',()=>{
 const s=new LoopSet();s.arm(1);s.close(2);assert.equal(s.period,0);
 s.arm(2);s.hit(2,0,50,buf);s.stop();assert.equal(s.pending.length,0);assert.equal(s.active,false)
});
test('three distinct banks of eight playable sounds',()=>{
 assert.deepEqual(keys,[60,62,64,65,67,69,71,72]);
 const samples=new Set();
 for(let b=0;b<3;b++)for(let p=0;p<8;p++){
  const a=drum(b,p,44100);
  assert.ok(a.every(Number.isFinite)&&a.some(x=>Math.abs(x)>.01));
  samples.add(a.slice(100,190).join(','));
 }
 assert.equal(samples.size,24)
});
