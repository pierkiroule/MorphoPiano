import test from 'node:test';
import assert from 'node:assert/strict';
import {automatic,level,effective,modes} from '../src/studio.ts';
const raw={channels:[new Float32Array([.1,.2,-.4,.8])],rate:48000,frames:4,peak:.8};
test('six modes preserve the USB original and return neutral controls at zero',()=>{
 const old=structuredClone(raw);const l=level(raw);assert.equal(Object.keys(modes).length,6);
 for(const name of Object.keys(modes)){
 const r=automatic(raw,name,0);const s=effective(r,l);
 assert.equal(s.level,l);assert.equal(s.width,100);assert.ok(s.warmth===0&&s.air===0&&s.space===0&&s.dynamics===0);
 assert.deepEqual(raw,old);
 }
});
test('auto compression adapts to crest factor',()=>{
 const peaks={...raw,channels:[Float32Array.from({length:1024},(_,i)=>i===0?.8:0)]};
 assert.ok(automatic(peaks,'Naturel').settings.dynamics>automatic(raw,'Naturel').settings.dynamics);
});
