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
test('Sunset projects finite points for twelve instruments, portrait and landscape',async()=>{
 const {Sunset,calm}=await import('../src/sunset.ts');
 const scene=Object.create(Sunset.prototype);let points=0;
 const ctx=new Proxy({fillRect(...a){assert.ok(a.every(Number.isFinite));points++},createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
 Object.assign(scene,{ctx,last:0,time:0,energy:0,pedal:0,ripples:[],reduced:false});
 for(const [w,h] of [[360,300],[900,480],[540,960]])for(let i=0;i<12;i++)for(const opening of [0,.5,1]){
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
import {Take,cleanWork} from '../src/score.ts';
import {presetFragment,readPreset} from '../src/collection.ts';
test('all twelve survive recording and sharing',()=>{
 assert.equal(new Set(INSTRUMENTS.map(m=>m.id)).size,12);
 for(const m of INSTRUMENTS){
 const t=new Take(m,.7,0);t.on(60,80,0);t.off(60,100);
 const saved=cleanWork({version:1,clips:[t.finish(500)]}).clips[0].settings[0].morph;
 assert.equal(saved.id,m.id);assert.equal(saved.color,m.color);assert.equal(readPreset(presetFragment(m,.7)).morph.id,m.id);
 }
});
test('six new gestures respond differently and stop cleanly',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let at=100;t.mock.method(performance,'now',()=>at);
 const wait=ms=>{at+=ms;t.mock.timers.tick(ms)};
 for(let i=6;i<12;i++){
 const notes=[];const p=new NativeMorph({send:()=>true},n=>notes.push(n));p.configure(INSTRUMENTS[i],.65);
 const on=n=>p.on(n,88),off=n=>p.off(n);
 if(i===6){[60,64,67].forEach(on);wait(310);wait(240);wait(240);wait(240);assert.deepEqual(notes,[60,64,67,64]);}
 if(i===7){[60,64,67].forEach(on);wait(400);assert.equal(notes.length,0);[60,64,67].forEach(off);wait(500);assert.deepEqual(notes,[79,76,72]);}
 if(i===8){for(const k of [60,63,67]){on(k);wait(110);off(k);wait(90);}wait(720);wait(600);assert.deepEqual(notes,[72,75,79]);}
 if(i===9){on(40);wait(420);on(72);wait(280);assert.deepEqual(notes,[40,52]);}
 if(i===10){on(60);wait(180);on(64);assert.deepEqual(notes,[76]);}
 if(i===11){on(60);on(64);wait(255);wait(100);assert.deepEqual(notes,[60,64]);}
 const count=notes.length;p.panic();wait(4000);assert.equal(notes.length,count);
 }
});

test('Pedal brings the response forward independently of the piano',()=>{
 const sent=[];
 const p=new NativeMorph({send:d=>{sent.push(d);return true}});
 const cc=(ch,k)=>sent.findLast(d=>d[0]===175+ch&&d[1]===k)[2];
 const m=INSTRUMENTS[6];
 p.configure(m,0);
 assert.equal(cc(7,11),0);
 let last=0;
 for(const x of [.1,.3,.5,.75,1]){
   p.configure(m,x);
   assert.ok(cc(7,11)>last);
   last=cc(7,11);
 }
 assert.equal(cc(7,7),116);
 assert.equal(last,119);
 const main=cc(3,11);
 p.configure({...m,presence:0},1);
 assert.equal(cc(7,7),90);
 assert.equal(cc(7,11),100);
 assert.equal(cc(3,11),main);
 p.panic();
});

test('Switch under sustain keeps the first chord and routes the same pitch independently',()=>{
 const sent=[];
 const p=new NativeMorph({send:d=>{sent.push(d);return true}});
 p.configure(INSTRUMENTS[0],.7);
 p.sustain(true);p.on(60,90);p.off(60);
 sent.length=0;
 p.configure(INSTRUMENTS[1],.7);
 assert.ok(!sent.some(d=>d[0]===130||d[1]===120||d[1]===123));
 assert.ok(sent.some(d=>d[0]===184&&d[1]===64&&d[2]===127));
 p.on(60,90);
 assert.ok(sent.some(d=>d[0]===152&&d[1]===60));
 p.sustain(false);
 assert.ok(sent.some(d=>d[0]===130&&d[1]===60));
 assert.ok(!sent.some(d=>d[0]===136&&d[1]===60));
 p.off(60);
 assert.ok(sent.some(d=>d[0]===136&&d[1]===60));
 p.panic();
});
test('Rapid switches cancel the previous arpeggio and leave no hanging notes',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const sent=[];
 const p=new NativeMorph({send:d=>{sent.push(d);return true}});
 p.configure(INSTRUMENTS[6],1);
 for(const n of [60,64,67])p.on(n,80);
 sent.length=0;
 p.configure(INSTRUMENTS[0],1);
 t.mock.timers.tick(500);
 assert.ok(!sent.some(d=>(d[0]&240)===144||(d[0]&240)===128));
 p.on(72,90);
 p.configure(INSTRUMENTS[2],1);
 p.on(74,90);
 for(const n of [60,64,67,72,74])p.off(n);
 t.mock.timers.tick(1500);
 assert.ok(sent.some(d=>d[0]===136&&d[1]===72));
 assert.ok(sent.some(d=>d[0]===130&&d[1]===74));
 assert.ok(!sent.some(d=>(d[0]&15)===9));
 p.panic();
});
test('The horizon bisects the opening O at every pedal depth',async()=>{
 const {Sunset,calm}=await import('../src/sunset.ts');
 for(const opening of [0,.5,1]){
  const rims=[],lines=[],copies=[];
  const ctx=new Proxy({canvas:{width:720,height:601},ellipse:(...a)=>rims.push(a),lineTo:(...a)=>lines.push(a),drawImage:(...a)=>copies.push(a),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
  const scene=Object.assign(Object.create(Sunset.prototype),{ctx,w:360,h:300,last:0,time:0,energy:0,pedal:0,ripples:[],reduced:true,opening});
  scene.draw(1,calm(),opening,0,0,0);
  assert.deepEqual(lines.at(-1),[360,150]);
  assert.equal(copies[0][4],300);
  if(!opening)assert.equal(rims.length,0);
  else{const [x,y,a,b]=rims[0];assert.deepEqual([x,y],[180,150]);assert.equal(b/a,opening);}
 }
});
