import test from 'node:test';
import assert from 'node:assert/strict';
import {readMidi} from '../src/demoMidi.ts';
function midi(...track){
 return Uint8Array.from([77,84,104,100,0,0,0,6,0,0,0,1,0,96,77,84,114,107,0,0,0,track.length,...track]);
}
test('Explorer respects tempo changes, running status and sustain',()=>{
 const events=readMidi(midi(0,144,60,78,96,60,0,0,255,81,3,15,66,64,0,176,64,127,96,64,0,0,255,47,0));
 assert.deepEqual(events.map(x=>[x.time,x.n,x.v]),[[0,60,78],[500,60,0],[500,-1,127],[1500,-1,0]]);
});
test('Explorer discards drums and ignores system messages',()=>{
 assert.deepEqual(readMidi(midi(0,153,42,99,0,240,2,1,247,0,145,67,76,96,129,67,28)).map(x=>x.v),[76,0]);
});
test('Explorer rejects truncated files and unbounded lengths',()=>{
 for(const a of [midi(0,144,60),midi(128,128,128,128,0),midi(0,255,81,3,0),midi(0,153,42,77)])assert.throws(()=>readMidi(a));
});
