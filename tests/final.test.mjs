import test from 'node:test';
import assert from 'node:assert/strict';
import {stereoCheck} from '../src/stereoCheck.ts';
import {ALL} from '../src/morph.ts';
import {NativeMorph} from '../src/nativeMorph.ts';
import {Take} from '../src/score.ts';
test('stereo probes handle correct, swapped, collapsed and single input',()=>{
 const a=[Float32Array.of(.4),Float32Array.of(.01)],b=a.slice().reverse();
 assert.match(stereoCheck(a,b),/confirmée ·/);
 assert.match(stereoCheck(b,a),/inversés/);
 assert.match(stereoCheck(a,a),/non confirmée/);
 assert.match(stereoCheck(a.slice(0,1),b),/seul canal/);
});
test('all four FX combinations survive take cleanup',()=>{
 for(const midiOff of [true,false])for(const audioFX of [true,false]){
  const t=new Take({...ALL[15],midiOff,audioFX},.8,0);
  t.on(60,70,0);t.off(60,240);
  const m=t.finish(250).settings[0].morph;
  assert.equal(!!m.midiOff,midiOff);assert.equal(!!m.audioFX,audioFX);
 }
});
test('audio alone keeps the native piano and silences coloured voices',()=>{
 const cc={},p=new NativeMorph({send:([s,k,v])=>{if(k===11)cc[s]=v;return true}});
 p.configure({...ALL[12],midiOff:true,audioFX:true},1);
 assert.equal(cc[177],115);
 for(const ch of [178,179,180,181,182])assert.equal(cc[ch],0);
 p.panic();
});
