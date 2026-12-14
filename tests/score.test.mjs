import test from 'node:test';
import assert from 'node:assert/strict';
import {MORPHS} from '../src/morph.ts';
import {Take,cleanWork,sequence,splitClip,remorph,midiFile,workDuration} from '../src/score.ts';
test('spontaneous trace preserves musical timing, sustain and morph automation without trailing waiting',()=>{
 const t=new Take(MORPHS[0],.25,1000);t.on(60,82,1000);t.pedal(true,1120);t.off(60,1380);t.configure(MORPHS[2],.75,1500);t.on(64,68,1600);t.off(64,1770);t.pedal(false,1900);const c=t.finish(9000);
 assert.equal(c.duration,1400);assert.deepEqual(c.notes.map(n=>[n.t,n.d,n.n,n.v]),[[0,380,60,82],[600,170,64,68]]);
 assert.deepEqual(c.pedals,[{t:120,on:true},{t:900,on:false}]);assert.equal(c.settings[1].morph.id,MORPHS[2].id);assert.equal(c.settings[1].mix,.75);
 const w=cleanWork(JSON.parse(JSON.stringify({version:1,title:'Trace',clips:[c]})));assert.deepEqual(w.clips[0],c);assert.equal(workDuration(w),1400);
});
test('bounded take and repeated pitches never exceed the allowed room',()=>{
 const t=new Take(MORPHS[1],1,1000,1200);t.on(60,80,1000);t.on(60,95,1700);t.pedal(true,1800);const c=t.finish(5000);
 assert.equal(c.duration,1200);assert.deepEqual(c.notes.map(n=>[n.t,n.d]),[[0,700],[700,500]]);assert.equal(c.pedals.at(-1).on,false);assert.equal(c.pedals.at(-1).t,1200);
});
test('clip split retains boundary settings and remorph preserves notes, automation timing and mix',()=>{
 const t=new Take(MORPHS[0],.4,0);t.on(60,90,0);t.pedal(true,100);t.configure(MORPHS[0],.8,300);t.off(60,1000);t.pedal(false,1200);const c=t.finish(1300);const [a,b]=splitClip(c,500);
 assert.equal(a.duration+b.duration,c.duration);assert.equal(b.notes[0].t,0);assert.equal(b.notes[0].d,500);assert.equal(b.settings[0].mix,.8);assert.equal(b.pedals[0].on,true);
 const r=remorph(b,MORPHS[4]);assert.deepEqual(r.notes,b.notes);assert.deepEqual(r.pedals,b.pedals);assert.equal(r.settings[0].morph.id,MORPHS[4].id);assert.equal(r.settings[0].mix,.8);
 const ev=sequence([a,r]);const boundary=ev.findIndex(x=>x.kind==='boundary');assert.equal(ev[boundary].t,500);assert.equal(ev[boundary+1].kind,'setting');assert.equal(ev[boundary+1].t,500);
 const midi=midiFile([a,r]);assert.equal(Buffer.from(midi.slice(0,4)).toString(),'MThd');assert.equal(Buffer.from(midi.slice(14,18)).toString(),'MTrk');assert.equal(midi.length-22,new DataView(midi.buffer).getUint32(18));assert.deepEqual(Array.from(midi.slice(-3)),[255,47,0]);
});
