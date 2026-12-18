import {test} from 'node:test';
import assert from 'node:assert/strict';
import {waveform,rotation,clampMix,sector} from '../src/consoleMath.ts';
test('the crown starts at noon and wraps smoothly',()=>{
 for(let i=0;i<12;i++)assert.equal(sector(i*Math.PI/6-Math.PI/2),i);
 assert.ok(Math.abs(rotation(Math.PI-.05,-Math.PI+.05)-.1)<1e-8);
 assert.equal(clampMix(-.1),0);assert.equal(clampMix(1.2),1);
});
test('independent waveforms preserve impulses and polarity',()=>{
 const a=new Float32Array(48000),b=a.slice();a[99]=1;b[47999]=-1;
 assert.match(waveform(a),/M0 1.00V32.00/);assert.match(waveform(b),/M479 32.00V63.00/);
});
test('loop queue dependencies are initialized on first render',async()=>{
 const {readFileSync}=await import('node:fs');
 const code=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');
 const declaration=code.indexOf('const [chopping,');
 const dependency=code.indexOf('[busy,air,chopping,view]');
 if(dependency!==-1)assert.ok(declaration>=0&&declaration<dependency,'chopping read before initialization');
});
