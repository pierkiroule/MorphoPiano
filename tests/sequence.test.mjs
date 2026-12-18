import test from 'node:test';
import assert from 'node:assert/strict';
import {Sequence,correct,activePads} from '../src/sequence.ts';
import {PianoLayers,mixTracks} from '../src/looper.ts';
const buffer={numberOfChannels:1,getChannelData:()=>Float32Array.of(1)};
const kick={time:0,pad:0,velocity:100,buffer};
const piano={time:0,note:60,velocity:95,duration:.5};
test('count-in does not record taps or notes, first cycle has exact duration',()=>{
 const s=new Sequence();s.schedule(0);
 assert.equal(s.start,3);s.note(2,63,90);s.hit(2,0,90,buffer);
 s.note(3,60,78);s.note(4,60,0);
 assert.equal(s.close(8),false);assert.ok(s.close(15.09));
 assert.equal(s.period,12);assert.equal(s.tracks[0].length,1);assert.equal(s.tracks[0][0].time,0);
});
test('a longer overdub realigns to the next downbeat, even after an odd number of bars',()=>{
 const s=new Sequence();s.bars=[1,2,4];s.count=false;
 s.schedule(0);s.note(0,60,90);s.close(3);s.schedule(7.5);assert.equal(s.start,9);
 s.note(8,67,80);s.note(9.2,70,71);s.close(15.02);
 assert.equal(s.origin,9);assert.equal(s.phase(15),0);assert.equal(s.period,6);
 assert.equal(s.tracks[1].length,1);
});
test('drums repeat four times, piano twice in a four-bar export',()=>{
 const s=new Sequence();s.edit(0,[kick],1);s.edit(1,[piano],2);s.edit(2,[{...piano,note:70}],4);
 const mix=mixTracks(s,100);
 assert.equal(mix.frames,1200);
 assert.deepEqual([...mix.channels[0].keys()].filter(j=>mix.channels[0][j]),[0,300,600,900]);
 const sent=[],p=new PianoLayers(d=>sent.push(d));s.running=true;
 p.add(s,1,0);p.add(s,2,0);for(let t=0;t<12;t++)p.tick(s,t);
 assert.deepEqual(sent.filter(d=>d[0]===158).map(d=>d[1]),[60,70,60]);
});
test('triples, doubling, tempo and undo preserve note times and lengths',()=>{
 const s=new Sequence();s.beats=3;s.edit(0,[{...piano,time:1}],1);s.duplicate(0);
 assert.equal(s.period,4.5);s.tempo(160);
 assert.equal(s.tracks[0][1].time,1.625);s.undo();
 assert.equal(s.period,1.125);assert.equal(s.tracks[0][0].duration,.25);
 s.undo();assert.equal(s.period,0);
});
test('grid shares simultaneous hits and wraps quantized last step',()=>{
 assert.deepEqual(activePads([1,0,3],0),[0,2]);
 assert.equal(correct([{...kick,time:1.99}],.125,2,1)[0].time,0);
 assert.equal(correct([{...kick,time:.062}],.125,2,.5)[0].time.toFixed(3),'0.031');
});
