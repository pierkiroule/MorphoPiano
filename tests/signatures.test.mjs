import test from 'node:test';
import assert from 'node:assert/strict';
import {INSTRUMENTS,loadTone} from '../src/morph.ts';
import {NativeMorph} from '../src/nativeMorph.ts';
function setup(i){
 const data=[];
 const p=new NativeMorph({send:d=>{data.push(d);return true}});
 p.configure(INSTRUMENTS[i],1);
 return {p,notes:(status=150)=>data.filter(d=>d[0]===status).map(d=>d[1])};
}
test('Falaise respects chord order and avoids adding a perfect fifth to a diminished chord',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 for(const chord of [[60,64,67],[67,64,60],[60,63,66]]){
  const {p,notes}=setup(1);
  chord.forEach(k=>p.on(k,90));t.mock.timers.tick(370);
  assert.deepEqual(notes(),[chord.includes(67)?67:72]);p.panic();
 }
});
test('Marée opens a spread chord and releases individual strings under pedal',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const {p,notes}=setup(4);
 p.sustain(true);[67,60,64].forEach(k=>p.on(k,80));
 t.mock.timers.tick(450);t.mock.timers.tick(180);
 assert.deepEqual(notes(),[60,64,67]);
 p.off(64);assert.deepEqual(notes(134),[64]);p.panic();
});
test('Fil de soie allows an independent bass',t=>{
 let time=0;t.mock.method(performance,'now',()=>time);
 const {p,notes}=setup(10);
 p.on(36,80);p.on(60,70);time=200;p.on(62,75);
 assert.deepEqual(notes(),[74]);assert.deepEqual(notes(148),[36]);p.panic();
});
test('user edits survive the factory change',()=>{
 const m=loadTone(INSTRUMENTS[0],{name:'Intime',brightness:37,reverb:60});
 assert.equal(m.name,'Velours');assert.equal(m.reverb,60);assert.equal(m.brightness,28);
});
import {presetFragment,readPreset} from '../src/collection.ts';
test('the same phrase gives twelve distinct MIDI orchestrations without counting controller settings',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let at=100;
 t.mock.method(performance,'now',()=>at);
 const traces=new Set();
 for(const m of INSTRUMENTS){
  const events=[],voices={};
  const p=new NativeMorph({send:([status,n,v])=>{
   const channel=status&15;
   if((status&240)===192)voices[channel]=n;
   if((status&240)===144&&channel!==1)events.push([at,voices[channel],n]);
   return true;
  }});
  at=100;p.configure(readPreset(presetFragment(m,1)).morph,1);
  const wait=ms=>{for(let i=0;i<ms;i+=10){at+=10;t.mock.timers.tick(10)}};
  p.on(48,64);wait(600);p.off(48);
  p.on(60,45);p.on(64,75);p.on(67,100);wait(1200);
  [60,64,67].forEach(n=>p.off(n));wait(900);
  traces.add(JSON.stringify(events));p.panic();
 }
 assert.equal(traces.size,12);
});
test('Palimpseste reverses only new deep performances',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let at=100;t.mock.method(performance,'now',()=>at);
 for(const editionNo of [2,undefined]){
  const notes=[],p=new NativeMorph({send:()=>true},n=>notes.push(n));
  p.configure({...INSTRUMENTS[8],editionNo},1);
  for(const n of [60,62,67]){p.on(n,80);p.off(n);at+=200;t.mock.timers.tick(200)}
  t.mock.timers.tick(520);t.mock.timers.tick(510);
  assert.deepEqual(notes,editionNo?[55,50,48]:[72,74,79]);p.panic();
 }
});
test('Vertige returns from the octave and cancels when released',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 for(const release of [false,true]){
  const {p,notes}=setup(11);p.on(60,90);p.on(67,90);
  for(const ms of [255,92,94,100])t.mock.timers.tick(ms);
  assert.deepEqual(notes(),[60,67,60,79]);if(release)p.off(60);
  t.mock.timers.tick(96);assert.equal(notes().at(-1),release?79:67);p.panic();
 }
});
