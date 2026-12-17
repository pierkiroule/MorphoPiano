import test from 'node:test';
import assert from 'node:assert/strict';
import {panel,toggle,tools,layouts} from '../src/panel.ts';
test('All panel presets and pinned shortcuts survive a local save',()=>{
 for(const show of Object.values(layouts)){
  const p=panel({show,order:show,pins:['felt'],wide:['mix']});
  assert.deepEqual(panel(JSON.parse(JSON.stringify(p))),p);
  assert.deepEqual(p.order.filter(x=>p.show.includes(x)),show);
 }
});
test('Custom panels tolerate missing or stale modules',()=>{
 const p=panel({order:['air','air','old'],show:[],pins:[123]});
 assert.equal(p.order.length,Object.keys(tools).length);
 assert.deepEqual(p.show,[]);
 assert.deepEqual(toggle(toggle(p.pins,'felt'),'felt'),[]);
});
