import test from 'node:test'
import assert from 'node:assert/strict'
import {Resonator,names} from '../src/resonance.mjs'
import {NativeMorph} from '../src/nativeMorph.ts'
import {ALL,normalizeMorph} from '../src/morph.ts'
const on={kind:'on',n:60,v:100}
function sound(patch,rate=48000){
 const d=new Resonator(rate)
 d.message({kind:'setting',patch,mix:.9})
 d.message(on)
 return d
}
test('Distinct stereo tails, sustain, release and silent attack',()=>{
 const colors=new Set()
 for(let k=0;k<names.length;k++){
  const d=sound(k),l=new Float32Array(48000),r=l.slice()
  d.message({kind:'pedal',on:true})
  d.message({...on,kind:'off'})
  d.render(l,r)
  assert.equal(l[0],0)
  assert.ok(l.every(x=>Number.isFinite(x)&&Math.abs(x)<1))
  assert.ok(l.some((x,i)=>Math.abs(x-r[i])>.001))
  colors.add(l[10009])
  d.message({kind:'pedal',on:false})
  for(let i=0;i<5;i++)d.render(l,r)
  assert.equal(d.voices.length,0)
 }
 assert.equal(colors.size,12)
})
test('Bounded polyphony, sympathetic excitation and panic',()=>{
 const d=sound(1)
 d.message({...on,n:67})
 assert.ok(d.voices[0].bloom>0)
 for(let n=21;n<=108;n++)d.message({...on,n})
 assert.ok(d.voices.length<=16)
 d.message({kind:'reset'})
 assert.equal(d.voices.length,0)
})
test('Direct attack has no piano echo, sequenced attack remains audible',()=>{
 const messages=[]
 const engine=new NativeMorph({send:m=>messages.push(m)})
 const m=normalizeMorph(ALL[0],{...ALL[0],resonance:3,midiOff:true})
 assert.equal(m.resonance,3)
 engine.configure(m,.9)
 const starts=()=>messages.filter(m=>(m[0]&240)===144&&m[2])
 engine.on(60,90,true);engine.off(60)
 assert.equal(starts().length,0)
 engine.on(60,90);engine.off(60)
 assert.equal(starts().length,1)
 engine.panic()
})
