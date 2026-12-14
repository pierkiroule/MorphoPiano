import test from 'node:test';
import assert from 'node:assert/strict';
import {Interweaver,analyze,candidates} from '../src/engine.ts';
import {VirtualPianist,STYLES} from '../src/demo.ts';
test('no music before first note; safe stop after silence',()=>{const e=new Interweaver(3);assert.deepEqual(e.tick(1000),[]);e.on(60,70,1000);assert.deepEqual(e.tick(9000),[]);e.reset();assert.deepEqual(e.tick(10000),[]);});
test('all styles generate bounded MIDI and overlapping counterpoint',()=>{for(const style of STYLES){const p=new VirtualPianist(style,42),e=new Interweaver(17);let notes=0,replies=0,overlap=0;for(let t=0;t<90000;t+=25){for(const x of p.tick(t)){const [k,n,v]=x.data;assert.ok(n>=21&&n<=108);if(k===144){assert.ok(v>0&&v<=127);e.on(n,v,t);notes++;}else e.off(n);}for(const n of e.tick(t,.8)){assert.ok(n.n>=36&&n.n<=91);assert.ok(n.v>0&&n.v<=75);assert.ok(n.len>0&&n.len<=1150);assert.ok(!e.held.has(n.n));replies++;if(e.held.size)overlap++;}}assert.ok(notes>50);assert.ok(replies>5);assert.ok(overlap>0);}});
test('avoid held notes and incompatible intervals',()=>{const ctx=analyze([{n:60,v:80,t:0},{n:64,v:80,t:300},{n:67,v:80,t:600}],600);const c=candidates(ctx,[60,64,67],72,[60,64,67]);assert.ok(c.length);assert.ok(c.every(x=>![60,64,67].includes(x.n)));});

import {ORIZONS,COMMANDS,defaultConfig,normalizeConfig,moveCommand} from '../src/orizons.ts';
test('each Orizon has 12 distinct commands and valid defaults',()=>{for(const o of ORIZONS){const c=defaultConfig(o);assert.equal(new Set(c.slots).size,12);assert.equal(Object.keys(c.flags).length,12);assert.equal(c.flags.echo||c.flags.tressage||c.flags.derive,true);assert.deepEqual(normalizeConfig(o,{slots:['echo']}),c);const moved=moveCommand(c.slots,0,'texture');assert.equal(moved[0],'texture');assert.equal(new Set(moved).size,12);}});
test('zero presence and disabled musical behaviors produce no partner notes',()=>{const o=ORIZONS[0],e=new Interweaver(5);e.on(60,75,0);assert.deepEqual(e.tick(1000,0),[]);const flags=defaultConfig(o).flags;e.configure(o,{...flags,echo:false,tressage:false,derive:false});assert.deepEqual(e.tick(2000,1),[]);});
test('profiles and live feature combinations yield safe bounded notes',()=>{for(const o of ORIZONS){const e=new Interweaver(19),p=new VirtualPianist('Ondulant',42),flags=defaultConfig(o).flags;let replies=0;for(let t=0;t<60000;t+=25){for(const x of p.tick(t)){const [k,n,v]=x.data;if(k===144)e.on(n,v,t);else e.off(n);}e.configure(o,{...flags,octaves:t>20000,harmonies:t>30000,arpeges:t>40000});for(const n of e.tick(t,.9)){assert.ok(n.n>=36&&n.n<=91);assert.ok(n.v>0&&n.v<=75);assert.ok(!e.held.has(n.n));replies++;}}assert.ok(replies>2,o.id);}});

import {pianoWave,SAMPLE_RATE} from '../src/pianoVoice.ts';
test('procedural piano samples are deterministic, finite, bounded and tapered',()=>{for(const n of [24,48,60,84,108]){const a=pianoWave(n,52,.35),b=pianoWave(n,52,.35);assert.equal(a.length,Math.floor(SAMPLE_RATE*.35));assert.deepEqual(a,b);let peak=0;for(const x of a){assert.ok(Number.isFinite(x));peak=Math.max(peak,Math.abs(x));}assert.ok(peak>.1&&peak<=.83);assert.ok(Math.abs(a.at(-1))<.001);}});
test('hammer velocity layers change the waveform',()=>{assert.notDeepEqual(pianoWave(60,40,.2),pianoWave(60,95,.2));});

import {YAMAHA_VOICES,effectiveSettings,yamahaMessages} from '../src/yamaha.ts';
test('CLP-825 native voices use correct bank and zero-based program',()=>{assert.equal(YAMAHA_VOICES.length,10);const expected={sillage:[6,0],tresse:[0,0],ressac:[0,4],eclipse:[0,5],elan:[1,1]};for(const o of ORIZONS){const c=defaultConfig(o);const y=effectiveSettings(c.yamaha,c.flags,.5),m=yamahaMessages(y,2);assert.deepEqual(m.slice(0,3),[[177,0,108],[177,32,expected[o.id][0]],[193,expected[o.id][1]]]);assert.equal(m.find(d=>d[1]===11&&d[0]===177)[2],Math.round(c.yamaha.expression*.5));assert.ok(m.every(d=>d.slice(1).every(v=>v>=0&&v<=127)));assert.equal(yamahaMessages(y,2,false).length,6);}});
test('native switches and presets persist independently and clamp MIDI parameters',()=>{const o=ORIZONS[0],c=defaultConfig(o),d=normalizeConfig(o,{...c,yamaha:{...c.yamaha,volume:200,pan:-3}});assert.equal(d.yamaha.volume,127);assert.equal(d.yamaha.pan,0);assert.notEqual(c.yamaha,d.yamaha);const y=effectiveSettings(c.yamaha,{reverb:false,patine:false,texture:false},0);assert.equal(y.reverb,0);assert.equal(y.chorus,0);assert.equal(y.brightness,64);assert.equal(y.expression,0);});
test('five Yamaha-inspired local preview voices differ',()=>{const waves=['cfx','bosendorfer','pop','stage','dx'].map(v=>pianoWave(60,70,.15,v));for(let i=0;i<waves.length;i++){assert.ok(waves[i].every(Number.isFinite));for(let j=0;j<i;j++)assert.notDeepEqual(waves[i],waves[j]);}});

import {TOUCH_KEYS,EXPLORE_SCALE,touchVelocity} from '../src/explore.ts';
test('touch piano uses unique notes in a two-octave pentatonic scale',()=>{assert.equal(TOUCH_KEYS.length,10);assert.equal(new Set(TOUCH_KEYS.map(k=>k.n)).size,10);assert.ok(TOUCH_KEYS.every(k=>EXPLORE_SCALE.includes(k.n%12)));assert.equal(touchVelocity(0),48);assert.equal(touchVelocity(1),96);assert.equal(touchVelocity(.5,.8),86);});
test('Explorer listens first, then replies promptly in the guided scale for every Orizon',()=>{for(const o of ORIZONS){const e=new Interweaver(19);e.guide(EXPLORE_SCALE);e.configure(o,defaultConfig(o).flags);assert.deepEqual(e.tick(100),[]);e.on(60,82,150);assert.deepEqual(e.tick(300),[]);const first=e.tick(400,.8);assert.ok(first.length,o.id);assert.ok(first[0].v>=40,o.id+' primary response');assert.ok(first.every(n=>EXPLORE_SCALE.includes(n.n%12)&&n.n!==60&&n.v>=12&&n.v<=75),o.id+' all voices');e.off(60);let replies=first.length;for(let t=425;t<10000;t+=25){if(t%500===0)e.on(TOUCH_KEYS[(t/500)%10].n,76,t);if(t%500===250)e.off(TOUCH_KEYS[Math.floor(t/500)%10].n);for(const n of e.tick(t,.8)){assert.ok(EXPLORE_SCALE.includes(n.n%12));assert.ok(!e.held.has(n.n));replies++;}}assert.ok(replies>2,o.id);}});

import {Horizon,supports} from '../src/horizon.ts';
test('Horizon waits for the pianist and remains quiet and below the foreground',()=>{
 for(const profile of ORIZONS){
  const h=new Horizon(42);h.guide(EXPLORE_SCALE);h.configure(profile,defaultConfig(profile).flags);
  assert.deepEqual(h.tick(100),[]);
  h.on(60,82,150);assert.deepEqual(h.tick(300),[]);
  const first=h.tick(475,.8);assert.ok(first.length,profile.id);
  assert.ok(first.length<=2);assert.ok(first.every(n=>n.n<=55&&n.v<=48&&n.len>=1250&&EXPLORE_SCALE.includes(n.n%12)&&supports(n.n,60)));
  assert.deepEqual(h.tick(700,.8),[]);
  h.off(60);assert.deepEqual(h.tick(5000,.8),[]);
 }
});
test('Horizon never generates a solo after a pause or when presence is zero',()=>{
 const h=new Horizon(7);h.guide(EXPLORE_SCALE);h.on(64,78,100);
 assert.deepEqual(h.tick(500,0),[]);h.off(64);
 assert.deepEqual(h.tick(3000,1),[]);
 h.on(67,80,5000);assert.deepEqual(h.tick(5100,1),[]);
 assert.ok(h.tick(5350,1).length>0);
});
test('Horizon supports every profile with sparse sustained consonant notes',()=>{
 for(const profile of ORIZONS){
  const h=new Horizon(21);h.guide(EXPLORE_SCALE);h.configure(profile,defaultConfig(profile).flags);
  let attacks=0,count=0,foreground=60;
  for(let t=0;t<30000;t+=25){
   if(t%500===0){h.off(foreground);foreground=TOUCH_KEYS[5+Math.floor(t/500)%5].n;h.on(foreground,76,t);attacks++;}
   for(const n of h.tick(t,.8)){assert.ok(supports(n.n,foreground));assert.ok(n.v<=48);assert.ok(n.len>=1250);count++;}
  }
  assert.ok(count>=3,profile.id);assert.ok(count<attacks*.6,profile.id);
 }
});

import {MORPHS,blend,transformedNotes,transformedVelocity,normalizeMorph,nativeSettings} from '../src/morph.ts';
test('six distinct morph signatures only derive from user notes',()=>{assert.equal(MORPHS.length,6);assert.equal(new Set(MORPHS.map(m=>m.id)).size,6);for(const m of MORPHS)for(const n of [21,48,60,96,108]){const notes=transformedNotes(n,90,m);assert.equal(notes[0].n,n);assert.ok(notes.length<=2);assert.ok(notes.every(x=>x.n>=21&&x.n<=108&&x.v>=1&&x.v<=127&&Math.abs(x.n-n)%12===0));}assert.equal(transformedNotes(60,80,MORPHS[1])[1].n,72);assert.equal(transformedNotes(60,80,MORPHS[3])[1].n,48);assert.ok(transformedVelocity(90,MORPHS[0])<90);});
test('mix is continuous and safely bounded; native control values remain valid',()=>{for(const t of [0,.25,.5,.75,1]){const x=blend(t);assert.ok(Math.abs(x.original*x.original+x.morph*x.morph-1)<1e-10);for(const m of MORPHS){const s=nativeSettings(m,t);assert.ok(s.expression>=0&&s.expression<=127);}}assert.equal(blend(0).original,1);assert.equal(blend(1).morph,1);assert.equal(nativeSettings(MORPHS[0],0).expression,0);assert.equal(normalizeMorph(MORPHS[0],{brightness:999,echo:10}).brightness,127);});

import {NativeMorph} from '../src/nativeMorph.ts';
test('native morph emits user-derived note pairs only, releases both and silences reserved channels',()=>{const sent=[],native=new NativeMorph({send:d=>{sent.push(d);return true;}});native.configure(MORPHS[1],1);sent.length=0;native.on(60,80);assert.deepEqual(sent.filter(d=>(d[0]&240)===144).map(d=>[d[0],d[1]]),[[145,60],[146,60],[146,72]]);native.off(60);assert.deepEqual(sent.filter(d=>(d[0]&240)===128).map(d=>[d[0],d[1]]),[[129,60],[130,60],[130,72]]);sent.length=0;native.panic();assert.ok([177,178,179,180].every(ch=>sent.some(d=>d[0]===ch&&d[1]===120)));});
test('native note overlap uses reference counts and sustain does not leave stuck keys',()=>{const sent=[],native=new NativeMorph({send:d=>{sent.push(d);return true;}});native.configure(MORPHS[1],.8);sent.length=0;native.on(60,80);native.on(72,70);native.off(60);assert.ok(!sent.some(d=>d[0]===130&&d[1]===72));native.sustain(true);native.off(72);assert.ok(!sent.some(d=>d[0]===130&&d[1]===72));native.sustain(false);assert.ok(sent.some(d=>d[0]===130&&d[1]===72));native.panic();});

import {PATINAS,normalizePatina,audioURL,vinylWave} from '../src/patina.ts';
test('patina sources are unique and custom URL import is HTTPS only',()=>{assert.equal(new Set(PATINAS.map(p=>p.id)).size,6);assert.equal(audioURL('https://github.com/user/repo/blob/main/rain.mp3'),'https://raw.githubusercontent.com/user/repo/main/rain.mp3');assert.throws(()=>audioURL('http://example.org/rain.mp3'));assert.throws(()=>audioURL('https://user:pass@example.org/a.mp3'));assert.equal(normalizePatina({amount:3,id:'unknown'}).amount,1);assert.equal(normalizePatina({id:'unknown'}).id,'rain');});
test('procedural vinyl is deterministic, finite and safely bounded',()=>{const a=vinylWave(24000,2),b=vinylWave(24000,2);assert.equal(a.length,48000);assert.deepEqual(a,b);let peak=0;for(const x of a){assert.ok(Number.isFinite(x));peak=Math.max(peak,Math.abs(x));}assert.ok(peak>.02&&peak<1);});

import {presetFragment,readPreset,normalizeStudy} from '../src/collection.ts';
test('share links roundtrip the musical morph without leaking texture URLs or device identifiers',()=>{for(const m of MORPHS){const fragment=presetFragment({...m,brightness:99,url:'https://private.example/texture.mp3',deviceId:'secret'},.42),p=readPreset(fragment);assert.equal(p.morph.id,m.id);assert.equal(p.morph.brightness,99);assert.equal(p.mix,.42);assert.ok(!fragment.includes('private')&&!fragment.includes('secret'));}assert.equal(readPreset('#edition=unknown'),null);assert.equal(readPreset('#edition=felt&brightness=9999&mix=-2').morph.brightness,127);assert.equal(readPreset('#edition=felt&mix=-2').mix,0);});
test('private studies reject invalid profiles and sanitize persisted values',()=>{assert.equal(normalizeStudy({id:'a',name:'broken',morph:{id:'unknown'}}),null);const s=normalizeStudy({id:'a',name:'  Étude  ',morph:{...MORPHS[0],echo:9},mix:5});assert.equal(s.name,'Étude');assert.equal(s.mix,1);assert.equal(s.morph.echo,.45);});
