import test from 'node:test';
import assert from 'node:assert/strict';
import {Interweaver,analyze,candidates} from '../src/engine.ts';
import {VirtualPianist,STYLES} from '../src/demo.ts';
test('no music before first note; safe stop after silence',()=>{const e=new Interweaver(3);assert.deepEqual(e.tick(1000),[]);e.on(60,70,1000);assert.deepEqual(e.tick(9000),[]);e.reset();assert.deepEqual(e.tick(10000),[]);});
test('all styles generate bounded MIDI and overlapping counterpoint',()=>{for(const style of STYLES){const p=new VirtualPianist(style,42),e=new Interweaver(17);let notes=0,replies=0,overlap=0;for(let t=0;t<90000;t+=25){for(const x of p.tick(t)){const [k,n,v]=x.data;assert.ok(n>=21&&n<=108);if(k===144){assert.ok(v>0&&v<=127);e.on(n,v,t);notes++;}else e.off(n);}for(const n of e.tick(t,.8)){assert.ok(n.n>=36&&n.n<=91);assert.ok(n.v>0&&n.v<=75);assert.ok(n.len>0&&n.len<=1150);assert.ok(!e.held.has(n.n));replies++;if(e.held.size)overlap++;}}assert.ok(notes>50);assert.ok(replies>5);assert.ok(overlap>0);}});
test('avoid held notes and incompatible intervals',()=>{const ctx=analyze([{n:60,v:80,t:0},{n:64,v:80,t:300},{n:67,v:80,t:600}],600);const c=candidates(ctx,[60,64,67],72,[60,64,67]);assert.ok(c.length);assert.ok(c.every(x=>![60,64,67].includes(x.n)));});
