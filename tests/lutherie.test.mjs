import {test} from 'node:test';
import assert from 'node:assert/strict';
import {INSTRUMENTS,normalizeMorph} from '../src/morph.ts';
import {gestures} from '../src/lutherie.ts';
import {presetFragment,readPreset} from '../src/collection.ts';
import {NativeMorph} from '../src/nativeMorph.ts';

test('Each Orizon keeps its two gesture controls in shared presets',()=>{
  assert.equal(new Set(INSTRUMENTS.map(m=>gestures[m.id].join('/'))).size,12);
  for(const base of INSTRUMENTS){
    const variant=normalizeMorph(base,{...base,shapeA:.73,shapeB:1.29});
    const {morph}=readPreset(presetFragment(variant,.7));
    assert.deepEqual([morph.shapeA,morph.shapeB,morph.color],[.73,1.29,base.color]);
  }
});
test('Felt threshold changes the Yamaha accent channel',()=>{
  for(const [shapeA,expected] of [[.5,false],[1.5,true]]){
    const sent=[];
    const piano=new NativeMorph({send:data=>{sent.push(data);return true}});
    piano.configure({...INSTRUMENTS[0],shapeA},1);
    piano.on(60,70);
    assert.equal(sent.some(m=>m[0]===150),expected);
    piano.panic();
  }
});
test('Arpeggio adapts to a new interval while fingers stay down',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let hits=0;
  const piano=new NativeMorph({send:data=>{if(data[0]===150)hits++;return true}});
  const base=INSTRUMENTS.find(m=>m.id==='archipel');
  piano.configure(base,1);
  for(const key of [60,64,67])piano.on(key,80);
  t.mock.timers.tick(310);
  assert.equal(hits,1);
  piano.configure({...base,shapeA:.5},1);
  t.mock.timers.tick(180);
  t.mock.timers.tick(90);
  assert.equal(hits,3);
  piano.panic();
});

import {controls,adjust} from '../src/lutherie.ts';
test('Musical controls are reversible across extremes for all twelve instruments',()=>{
  for(const base of INSTRUMENTS){
    const sliders=controls(base);
    assert.equal(sliders.length,3);
    let next=base;
    for(const {key,max} of sliders){
      next=adjust(next,key,max);
      assert.equal(controls(next).find(c=>c.key===key).value,max);
      next=adjust(next,key,0);
    }
    for(const {key,value} of sliders)next=adjust(next,key,value);
    for(const key of ['brightness','reverb','velocity','chorus','shapeA','shapeB'])
      assert.equal(next[key],base[key]??1);
  }
});
