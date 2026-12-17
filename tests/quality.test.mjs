import {test} from 'node:test';
import assert from 'node:assert/strict';
import {balanceCapture,inspectAudio} from '../src/quality.ts';
import {INSTRUMENTS} from '../src/morph.ts';
import {NativeMorph} from '../src/nativeMorph.ts';
test('USB image distinguishes actual width from doubled mono and phase inversion',()=>{
 const l=Float32Array.of(.5,-.4,.15);
 assert.equal(inspectAudio([l]).image,'Mono');
 assert.equal(inspectAudio([l,l]).image,'Double mono');
 assert.equal(inspectAudio([l,l.map(x=>-x)]).image,'Phase à vérifier');
 assert.equal(inspectAudio([l,l.map(()=>0)]).image,'Canal manquant');
 assert.equal(inspectAudio([l,Float32Array.of(.48,-.38,.14)]).image,'Stéréo étroite');
 assert.equal(inspectAudio([l,Float32Array.of(.3,-.1,.5)]).image,'Stéréo');
});
test('Capture gain is linked, never rescues clipped samples',()=>{
 const pcm={peak:.5,channels:[Float32Array.of(.5),Float32Array.of(.25)]};
 balanceCapture(pcm);assert.equal(pcm.channels[0][0],pcm.channels[1][0]*2);
 assert.equal(pcm.peak,.71);
 pcm.peak=1;balanceCapture(pcm);assert.equal(pcm.peak,1);
});
test('Capture attenuates both MIDI banks without changing strike velocity and restores live volume',()=>{
 const log=[];const m=new NativeMorph({send:d=>{log.push(d);return true}});
 m.setCaptureLevel(.72);m.configure(INSTRUMENTS[0],.65);m.on(60,91);m.configure(INSTRUMENTS[1],.65);
 assert.ok(log.some(([s,c,v])=>s===177&&c===7&&v===72));
 assert.ok(log.some(([s,c,v])=>s===183&&c===7&&v===72));
 assert.ok(log.some(([s,c,v])=>s===145&&c===60&&v===91));
 m.panic();m.setCaptureLevel(1);m.configure(INSTRUMENTS[0],.65);
 assert.ok(log.some(([s,c,v])=>s===183&&c===7&&v===100));
 m.panic();
});
import {verifyStereo} from '../src/quality.ts';
test('rejects mono, duplicated mono and missing channels but preserves genuine narrow stereo',()=>{
 const l=Float32Array.from([.5,.4,-.2]);
 for(const channels of [[l],[l,l.slice()],[l,new Float32Array(3)]])assert.throws(()=>verifyStereo(channels),/capture interrompue/);
 assert.equal(verifyStereo([l,Float32Array.from([.5,.38,-.2])]).image,'Stéréo étroite');
});
