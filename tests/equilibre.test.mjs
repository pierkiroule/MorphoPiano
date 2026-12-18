import test from 'node:test';
import assert from 'node:assert/strict';
import {balanceFactor,measuredTrim,rms} from '../src/equilibre.ts';
import {ALL} from '../src/morph.ts';
test('balance preserves the dry endpoint and bounds the wet correction',()=>{
 for(const m of ALL){
  assert.equal(balanceFactor(m,0,1.22),1);
  assert.ok(balanceFactor(m,1,1.22)<=1.22);
 }
 assert.ok(balanceFactor(ALL[12],1)>balanceFactor(ALL[12],.5));
 assert.equal(rms([Float32Array.of(.5,-.5)]),.5);
 assert.throws(()=>measuredTrim(0,.1,.4));
 assert.throws(()=>measuredTrim(.1,.15,1));
 assert.ok(measuredTrim(.1,.08,.5)>1);
 assert.ok(measuredTrim(.1,.16,.5)<1);
});
