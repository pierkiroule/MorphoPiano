import test from 'node:test';
import assert from 'node:assert/strict';
import {sections,combine,hasPiano,remaining,densityGain} from '../src/arrange.ts';
import {LoopSet} from '../src/looper.ts';
test('arrangement keeps channel differences, tempo and whole turns of silence',()=>{
 const get=id=>({length:id==='a'?100:50,sampleRate:100,numberOfChannels:2,getChannelData:k=>new Float32Array(100).fill(k?.2:.4)});
 const x=sections(['a','','','b','a'],get,100);
 assert.equal(x.frames,450);assert.equal(x.channels[0][350+5],Math.fround(.4));
 assert.ok(x.channels[1].slice(100,300).every(v=>v===0));assert.equal(x.channels[1][315],Math.fround(.2));
 assert.throws(()=>sections(['','a'],get,100));assert.throws(()=>sections(['x'],()=>undefined,100));
});
test('Auto ducks dense playing and next cue respects loop phase',()=>{
 assert.ok(densityGain(9)<densityGain(1));assert.ok(densityGain(99)>0);
 assert.equal(remaining(16.5,2,4),1.5);
});
test('second pass of piano capture mixes with drums and respects muted layers',()=>{
 const s=new LoopSet();s.arm(0);s.note(0,60,90);s.close(1);
 assert.ok(hasPiano(s));s.muted[0]=true;assert.ok(!hasPiano(s));s.muted[0]=false;
 const a=new Float32Array(250);a.fill(.4,120,220);
 const pcm={rate:100,frames:250,channels:[a,a],peak:.4};
 const x=combine(s,200,pcm);assert.equal(x.frames,200);assert.equal(x.channels[1][55],Math.fround(.4));
 s.tracks[1].push({time:.5,velocity:100,buffer:{numberOfChannels:1,getChannelData:()=>Float32Array.of(1)}});
 assert.ok(combine(s,200,pcm).channels[0][100]>.4);
});
test('the last sample of a complete capture remains finite without trailing frames',()=>{
 const s=new LoopSet();s.arm(0);s.note(0,60,90);s.close(1);
 const a=new Float32Array(220).fill(.25);
 const out=combine(s,100,{rate:100,frames:220,channels:[a,a],peak:.25});
 assert.ok(out.channels[0].every(Number.isFinite));
 assert.equal(out.peak,.25);
});
