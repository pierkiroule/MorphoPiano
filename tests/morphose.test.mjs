import test from 'node:test'
import assert from 'node:assert/strict'
import {ALL} from '../src/morph.ts'
import {NativeMorph} from '../src/nativeMorph.ts'
import {Resonator,names} from '../src/resonance.mjs'
import {reliefSettings} from '../src/reliefEngine.ts'

test('All 36 Orizons colour a single quiet key at 5% across all 88 keys',()=>{
 assert.equal(ALL.length,36)
 for(const [i,m] of ALL.entries()){
  const data=[],engine=new NativeMorph({send:d=>{data.push(d);return true}})
  const level=()=>data.findLast(d=>d[0]===181&&d[1]===11)[2]
  engine.configure(m,0)
  assert.equal(level(),0)
  assert.equal(reliefSettings(i,0)[3],0)
  engine.configure(m,.05)
  assert.ok(level()>=10,m.name)
  assert.ok(reliefSettings(i,.05)[3]>.1,m.name)
  for(let n=21;n<=108;n++){
   data.length=0
   engine.on(n,18)
   const hit=data.find(d=>d[0]===149)
   assert.ok(hit&&hit[1]>=21&&hit[1]<=108&&hit[2]>0,m.name)
   engine.off(n)
  }
  engine.panic()
 }
})
test('Short soft attacks have stereo energy at 5%, silence at zero',()=>{
 for(let patch=0;patch<names.length;patch++)for(const n of [21,60,108])for(const mix of [0,.05]){
  const d=new Resonator(48000),l=new Float32Array(4800),r=l.slice()
  d.message({kind:'setting',patch,mix})
  d.message({kind:'on',n,v:18})
  d.render(l,r,0,1440)
  d.message({kind:'off',n})
  d.render(l,r,1440)
  const peak=Math.max(...l.map(Math.abs),...r.map(Math.abs))
  assert.ok(mix?peak>.0004:peak===0,names[patch]+' '+n+' '+peak)
 }
})
