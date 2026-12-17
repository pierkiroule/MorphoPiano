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
