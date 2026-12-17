import test from 'node:test';
import assert from 'node:assert/strict';
import {lessons} from '../src/guide.ts';
import {INSTRUMENTS} from '../src/morph.ts';
import {NativeMorph} from '../src/nativeMorph.ts';

test('Each discovery gesture triggers a native response at the initial mix',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  for(const m of INSTRUMENTS){
    assert.equal(lessons[m.id].length,2);
    let response=false;
    const p=new NativeMorph({send:()=>true},()=>{response=true});
    p.configure(m,.65);
    const notes=({noir:[36],pulsar:[36],aurore:[60,62],balancier:[60,67],vestige:[60,62,64],vintage:[64],felt:[60],ether:[67]})[m.id]??[60,64,67];
    let time=1000;
    const clock=t.mock.method(performance,'now',()=>time);
    for(const n of notes){
      p.on(n,m.id==='felt'?35:95);
      if(['vestige','ether'].includes(m.id))p.off(n);
      time+=m.id==='vestige'?500:m.id==='aurore'?240:5;
    }
    if(m.id==='pluie')notes.forEach(n=>p.off(n));
    for(let i=0;i<30;i++)t.mock.timers.tick(100);
    assert.ok(response,m.id);
    p.panic();
    clock.mock.restore();
  }
});
