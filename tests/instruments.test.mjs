import test from 'node:test';
import assert from 'node:assert/strict';
import {INSTRUMENTS,normalizeMorph,MORPHS} from '../src/morph.ts';
import {NativeMorph} from '../src/nativeMorph.ts';
import {readFileSync} from 'node:fs';
function play(i){const sent=[];const p=new NativeMorph({send:d=>{sent.push(d);return true}});p.configure(normalizeMorph(MORPHS[i],INSTRUMENTS[i]),1);return {p,notes:()=>sent.filter(d=>d[0]===150).map(d=>d[1])}}
test('six native timbres follow distinct gestures',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 for(const [i,n,v,expected] of [[0,60,46,60],[1,60,82,67],[2,72,100,84],[3,48,70,36],[4,64,70,64],[5,65,75,77]]){
 const {p,notes}=play(i);if(i===1)p.on(67,66);p.on(n,v);if(i===5)p.off(n);t.mock.timers.tick(750);assert.equal(notes()[0],expected);p.panic();}
});
test('release cancels string growth even with sustain and panic cancels all echoes',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 for(const i of [1,4]){const {p,notes}=play(i);p.on(60,77);p.sustain(true);p.off(60);if(i===1)p.panic();t.mock.timers.tick(2000);assert.deepEqual(notes(),[]);p.panic();}
});
test('capture graph has no output port or speaker connection',()=>{
 const s=readFileSync('src/edition.ts','utf8');assert.match(s,/numberOfOutputs:0/);assert.doesNotMatch(s,/\.destination/);
});
test('Sunset projects finite points for all six families, portrait and landscape',async()=>{
 const {Sunset,calm}=await import('../src/sunset.ts');
 const scene=Object.create(Sunset.prototype);let points=0;
 const ctx=new Proxy({fillRect(...a){assert.ok(a.every(Number.isFinite));points++},createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
 Object.assign(scene,{ctx,last:0,time:0,energy:0,pedal:0,ripples:[],reduced:false});
 for(const [w,h] of [[360,300],[900,480],[540,960]])for(let i=0;i<6;i++)for(const opening of [0,.5,1]){
 Object.assign(scene,{w,h,opening});scene.note(65,90);scene.draw(1,calm(),opening,i,.4,1,INSTRUMENTS[i]);}
 assert.ok(points>90000);
});
test('secondary visual cue follows the actual delayed MIDI note',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const cues=[];const p=new NativeMorph({send:()=>true},n=>cues.push(n));
 p.configure(INSTRUMENTS[1],1);p.on(67,66);p.on(60,82);
 t.mock.timers.tick(359);assert.deepEqual(cues,[]);
 t.mock.timers.tick(1);assert.deepEqual(cues,[67]);p.panic();
 t.mock.timers.tick(900);assert.deepEqual(cues,[67]);
});
