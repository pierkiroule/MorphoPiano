import test from 'node:test';
import assert from 'node:assert/strict';
import {choosePianoPorts,decodePianoMessage,choosePianoAudio,localControlMessage,pressPedal,stepPedal} from '../src/usbPiano.ts';
import {PianoMidi} from '../src/midi.ts';
const port=(id,name,manufacturer=null)=>({id,name,manufacturer});
test('auto binds unique CLP-825, but not arbitrary or ambiguous ports',()=>{
 const inputs=[port('1','Other keyboard'),port('2','CLP-825')],outputs=[port('3','CLP-825 MIDI'),port('4','Other keyboard')];
 assert.deepEqual(choosePianoPorts({inputs,outputs}),{input:'2',output:'3',name:'CLP-825 MIDI'});
 assert.equal(choosePianoPorts({inputs:[port('a','Generic MIDI')],outputs:[port('b','Generic MIDI')]}),null);
 assert.equal(choosePianoPorts({inputs:[...inputs,port('c','CLP-825')],outputs}),null);
 assert.equal(choosePianoPorts({inputs:[port('a','CLP-825')],outputs:[port('b','CLP-845')]}),null);
});
test('MIDI notes and pedals come only from the physical keyboard on channel 1',()=>{
 assert.deepEqual(decodePianoMessage(Uint8Array.of(0x90,60,98)),{kind:'on',note:60,velocity:98});
 assert.deepEqual(decodePianoMessage(Uint8Array.of(0x90,60,0)),{kind:'off',note:60});
 assert.deepEqual(decodePianoMessage(Uint8Array.of(0xb0,66,127)),{kind:'middle',down:true});
 assert.deepEqual(decodePianoMessage(Uint8Array.of(0xb0,66,0)),{kind:'middle',down:false});
 assert.equal(decodePianoMessage(Uint8Array.of(0x91,60,98)),null);
 assert.equal(decodePianoMessage(Uint8Array.of(0xb2,66,127)),null);
 assert.deepEqual(decodePianoMessage(Uint8Array.of(0xb0,64,127)),{kind:'sustain',down:true});
});
test('pedal advances the oscillator while held, freezes on release and resumes in the same direction',()=>{
 let g=pressPedal(0,null);const tick=dt=>Object.assign(g,stepPedal(g,dt));
 tick(.5);const short=g.value;assert.ok(short>0&&short<.2);
 tick(2);assert.ok(Math.abs(g.value-1)<1e-10);
 tick(.7);assert.ok(g.value<1&&g.value>short);
 g.down=false;const frozen={phase:g.phase,value:g.value};
 assert.deepEqual(stepPedal(g,40),frozen);
 g=pressPedal(g.value,g);assert.equal(g.value,frozen.value);assert.equal(g.phase,frozen.phase);
 tick(.4);assert.ok(g.value<frozen.value);
 tick(1.4);assert.ok(g.value<1e-10);
 tick(.5);assert.ok(g.value>0);
});
test('pedal can start from an existing intermediate mix without jumping',()=>{
 const g=pressPedal(.43,null);assert.equal(g.value,.43);
 assert.ok(Math.abs(stepPedal(g,0).value-.43)<1e-10);
});
test('USB audio discovery does not choose default microphone or ambiguous devices',()=>{
 const p={deviceId:'piano',label:'Digital Piano (Yamaha)'},m={deviceId:'mic',label:'Microphone'},d={deviceId:'default',label:'Default - Yamaha'};
 assert.equal(choosePianoAudio([m,d,p]),p);
 assert.equal(choosePianoAudio([m,d]),null);
 assert.equal(choosePianoAudio([p,{deviceId:'other',label:'Yamaha'}]),null);
});
test('MIDI binding disables Local Control and restores it before closing USB output',async()=>{
 const log=[];const input={id:'i',state:'connected',open:async()=>{},close:async()=>{log.push('input close');}};
 const output={id:'o',state:'connected',open:async()=>{},close:async()=>{log.push('output close');},send:d=>log.push([...d])};
 const m=new PianoMidi({message:()=>{},status:()=>{},lost:()=>{}});
 m.access={inputs:new Map([['i',input]]),outputs:new Map([['o',output]])};await m.bind('i','o',3);
 assert.deepEqual(log[0],localControlMessage(false));
 await m.dispose();const restored=log.findIndex(x=>Array.isArray(x)&&x[0]===0xb0&&x[1]===122&&x[2]===127);
 assert.ok(restored>0&&restored<log.indexOf('output close'));
});
test('MIDI clip retains a pedal-driven morph return after the final note',async()=>{
 const {Take}=await import('../src/score.ts');const {MORPHS}=await import('../src/morph.ts');
 const t=new Take(MORPHS[0],0,0);t.on(60,90,0);t.configure(MORPHS[0],.8,400);t.off(60,500);t.configure(MORPHS[0],.35,1000);t.configure(MORPHS[0],0,1800);
 const c=t.finish(6000);assert.equal(c.settings.at(-1).mix,0);assert.ok(c.duration>=1800&&c.duration<3000);
});
