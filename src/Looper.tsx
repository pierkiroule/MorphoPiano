import React,{useEffect,useImperativeHandle,useRef,useState} from 'react';
import {PianoLayers,isNote,LoopSet,drum,names,banks,keys,limit,mixTracks,renderTrack} from './looper';
import {hasPiano,combine} from './arrange';
import {download,wav24} from './edition';
import type {PianoEvent} from './usbPiano';
import './looper.css';
export class Session extends LoopSet{
 bank=0;pad=0;
 samples=new Map<number,{name:string;audio:AudioBuffer}>();
}
export type LoopHandle={midi:(e:PianoEvent)=>boolean;stop:()=>void};
type Props={bounce:()=>Promise<import('./edition').PCM>;send:(d:number[])=>unknown;s:Session;c:AudioContext;transfer:(f:File)=>Promise<boolean>;ready:boolean};
const tones=['#efc084','#81d6cd','#cba5ed'];
export const Looper=React.forwardRef<LoopHandle,Props>(function Looper({s,c,transfer,ready,send,bounce},ref){
 const drums=s.drums||!ready;
 const [layers]=useState(()=>new PianoLayers(send));
 const [,refresh]=useState(0),[message,tell]=useState(''),[loading,lock]=useState(false);
 const playheads=useRef(new Map<number,{node:AudioBufferSourceNode;gain:GainNode}>());
 const oneShots=useRef(new Set<AudioBufferSourceNode>()),pedal=useRef(false),input=useRef<HTMLInputElement>(null);
 const dial=useRef<SVGGElement>(null),clock=useRef<HTMLOutputElement>(null);
 const pads=useRef<(HTMLButtonElement|null)[]>([]);
 const change=()=>refresh(n=>n+1);
 function sample(i:number){
  const k=s.bank*8+i;
  if(!s.samples.has(k)){
   const a=drum(s.bank,i,c.sampleRate),b=c.createBuffer(1,a.length,c.sampleRate);
   b.getChannelData(0).set(a);s.samples.set(k,{name:names[i],audio:b});
  }
  return s.samples.get(k)!;
 }
 function gain(i:number){
  const track=playheads.current.get(i);
  if(track)track.gain.gain.setTargetAtTime(s.muted[i]?0:s.volume[i],c.currentTime,.007);
 }
 function remove(i:number){
  layers.remove(i,s.tracks[i]);
  const track=playheads.current.get(i);
  if(track){track.node.stop();track.gain.disconnect();playheads.current.delete(i)}
 }
 function play(i:number){
  remove(i);if(!s.tracks[i].length||!s.period)return;
  if(s.tracks[i].some(isNote)){layers.add(s,i,c.currentTime);layers.tick(s,c.currentTime);return}
  const data=renderTrack(s.tracks[i],s.period,c.sampleRate);
  const buffer=c.createBuffer(2,data[0].length,c.sampleRate);
  data.forEach((a,k)=>buffer.getChannelData(k).set(a));
  const node=c.createBufferSource(),g=c.createGain();node.buffer=buffer;node.loop=true;
  g.gain.value=s.muted[i]?0:s.volume[i];node.connect(g).connect(c.destination);
  const now=c.currentTime;node.start(now,s.phase(now)%buffer.duration);
  playheads.current.set(i,{node,gain:g});
 }
 function stop(){
  layers.stop();s.stop();[0,1,2].forEach(remove);
  oneShots.current.forEach(n=>n.stop());oneShots.current.clear();
  pedal.current=false;change();
 }
 function finish(){
  const i=s.selected;
  if(s.close(c.currentTime)){play(i);tell('Piste '+(i+1)+' posée.')}
  else tell(s.active?'Boucle trop courte. Appuie à nouveau.':'Aucune frappe enregistrée.');
  change();
 }
 function press(){
  if(loading)return;
  if(c.state==='suspended')void c.resume();
  if(!ready)s.drums=true;
  if(s.active)return finish();
  if(s.tracks[s.selected].length){
   if(s.running)stop();else{s.running=true;s.origin=c.currentTime;[0,1,2].forEach(play);change()}
   return;
  }
  if(!s.running&&s.period){s.origin=c.currentTime;s.running=true;[0,1,2].forEach(play)}
  s.arm(c.currentTime);tell('');change();
 }
 function strike(i:number,v:number){
  if(loading)return;
  if(oneShots.current.size>=32){const first=oneShots.current.values().next().value!;first.stop();oneShots.current.delete(first)}
  const t=c.currentTime,b=sample(i).audio;
  s.pad=i;s.hit(t,i,v,b);
  const n=c.createBufferSource(),g=c.createGain();n.buffer=b;g.gain.value=.55*v/127*s.volume[s.selected];
  n.connect(g).connect(c.destination);oneShots.current.add(n);
  n.onended=()=>{oneShots.current.delete(n);g.disconnect()};n.start(t);
  pads.current[i]?.animate?.([{background:'#fff4db',color:'#151319'},{background:'#ffffff09'}],{duration:170});
  change();
 }
 useImperativeHandle(ref,()=>({stop,midi(e){
  if(e.kind==='middle'){if(e.down&&!pedal.current)press();pedal.current=e.down;return true}
  if(e.kind==='sustain')s.damper(c.currentTime,e.down);
  if(e.kind==='on'||e.kind==='off'){
   if(s.route(e.note,e.kind==='on')){
    if(e.kind==='on')strike(keys.indexOf(e.note),e.velocity);
    return true;
   }
   s.note(c.currentTime,e.note,e.kind==='on'?e.velocity:0);
   if(s.active&&e.kind==='on')change();
  }
  return false;
 }}));
 useEffect(()=>{
  const timer=window.setInterval(()=>{
   if(s.start!==null&&c.currentTime-s.start>=(s.period||limit))finish();
   layers.tick(s,c.currentTime);
  },6);
  let frame=0;
  const draw=()=>{
   const t=c.currentTime;
   
   const pos=s.running?(s.period?s.phase(t):t-s.origin):0;
   dial.current?.setAttribute('transform','rotate('+(360*pos/(s.period||limit))+' 110 110)');
   if(clock.current)clock.current.textContent=(s.period||pos).toFixed(1)+' s';
   frame=requestAnimationFrame(draw);
  };draw();return()=>{clearInterval(timer);cancelAnimationFrame(frame);stop();s.padKeys.clear();s.sustain=false};
 },[]);
 async function load(file:File){
  const k=s.bank*8+s.pad;lock(true);
  try{
   if(file.size>12*1024*1024||!file.name.toLowerCase().endsWith('.wav'))throw Error('Choisis un WAV de 12 Mo maximum.');
   const audio=await c.decodeAudioData(await file.arrayBuffer());
   if(audio.duration>10||audio.numberOfChannels>2)throw Error('Pad limité à 10 secondes, mono ou stéréo.');
   s.samples.set(k,{name:file.name.slice(0,-4),audio});tell('WAV affecté au pad. Les frappes déjà posées restent intactes.');
  }catch(e){tell(String(e))}finally{lock(false)}
 }
 const [title,rename]=useState('');
 async function save(toAir:boolean,drumsOnly=false){
  if(s.active||loading)return;
  stop();lock(true);
  try{
   const piano=toAir&&!drumsOnly&&hasPiano(s);
   tell(piano?'Capture USB du piano sur deux tours. Ne joue pas pendant le transfert.':'Préparation de la boucle…');
   const pcm=combine(s,c.sampleRate,piano?await bounce():undefined);
   const name=(title.trim()||'Loop '+new Date().toLocaleTimeString('fr-FR').replaceAll(':','-'))+'.wav';
   const blob=wav24(pcm);
   tell('');
   if(toAir){if(!await transfer(new File([blob],name,{type:'audio/wav'})))tell('Transfert impossible. Vérifie le stockage local.')}
   else download(blob,name);
  }catch(e){tell(String(e))}finally{lock(false)}
 }
 return <div className="loops">
 <div className="loop-banks" style={{gridTemplateColumns:'1fr 1fr'}}>
 <button disabled={loading||s.active||!ready} aria-pressed={!drums} onClick={()=>{s.drums=false;tell('');change()}}>Piano · 88 touches</button>
 <button disabled={loading||s.active} aria-pressed={drums} onClick={()=>{s.drums=true;tell('');change()}}>Drums · 8 pads</button>
 </div>
 <div className="loop-top"><div className="loop-orb">
 <svg viewBox="0 0 220 220" aria-hidden="true">
 {s.tracks.map((a,i)=>{
  const radius=99-19*i;
  return <g key={i} stroke={tones[i]} opacity={s.muted[i]?.24:1}>
   <circle cx="110" cy="110" r={radius} fill="none" strokeWidth={s.selected===i?4:1.5} opacity={s.selected===i?.85:.45}/>
   {(s.active&&s.selected===i?s.pending:a).map((hit,j)=>{
    const angle=hit.time/(s.period||limit)*Math.PI*2;
    return <circle key={j} cx={110+radius*Math.sin(angle)} cy={110-radius*Math.cos(angle)} r={1.6+hit.velocity/55} fill={tones[i]}/>
   })}</g>
 })}
 <g ref={dial}><path d="M110 5V54" stroke="#fff" strokeWidth="2"/></g></svg>
 <button className="loop-core" aria-pressed={s.active} disabled={loading} onClick={press}>
 {s.active?'■ Poser':s.tracks[s.selected].length?s.running?'Arrêter':'Écouter':'● Piste '+(s.selected+1)}<output ref={clock}/></button>
 </div>
 <div>{s.tracks.map((a,i)=><div className="loop-row" key={i} style={{'--track':tones[i]} as React.CSSProperties}>
 <button disabled={s.active||loading} aria-pressed={s.selected===i} onClick={()=>{s.selected=i;change()}}>{i+1} · {a.length?isNote(a[0])?'Piano':'Drums':'Libre'}</button>
 <button disabled={loading||!a.length} aria-label={'Muet piste '+(i+1)} aria-pressed={s.muted[i]} onClick={()=>{s.muted[i]=!s.muted[i];gain(i);change()}}>{s.muted[i]?'Muet':'Son'}</button></div>)}
 {s.active?<button onClick={()=>{s.cancel();if(!s.period)stop();tell('Prise annulée.');change()}}>Annuler</button>:<button disabled={loading||!s.period} onClick={()=>{if(s.running)stop();else{s.origin=c.currentTime;s.running=true;[0,1,2].forEach(play);change()}}}>{s.running?'Arrêter':'Relire'}</button>}
 </div></div>
 <p>{!s.active&&s.tracks.every(a=>a.length)?'Trois pistes posées. Transfère le mix ou efface une piste.':!s.active&&s.tracks[s.selected].length?'Sélectionne une piste libre pour ajouter une couche.':s.active?(s.period?'Une révolution complète ou appuie pour poser.':'Joue, puis appuie pour poser la boucle · 30 s max.'):(ready?'Pédale centrale ou bouton central':'Bouton central')} {!s.active&&!s.tracks[s.selected].length&&'· Démarre puis pose ta boucle.'}</p>
 {drums?<><div className="loop-banks">{banks.map((b,i)=><button key={b} disabled={loading} aria-pressed={s.bank===i} onClick={()=>{s.bank=i;change()}}>{b}</button>)}</div>
 <div className="loop-pads">{keys.map((n,i)=><button key={n} ref={el=>{pads.current[i]=el}} disabled={loading} aria-pressed={i===s.pad} onPointerDown={e=>{if(e.button===0)strike(i,100)}} onClick={e=>{if(e.detail===0)strike(i,100)}}><small>{['Do','Ré','Mi','Fa','Sol','La','Si','Do ↑'][i]}</small><span>{sample(i).name}</span></button>)}</div>
 <small>{ready?'Les huit touches blanches à partir du do central pilotent les pads. Une fois la boucle posée, le clavier entier revient au piano.':'Touche les pads pour jouer. Le bouton central démarre et termine la prise.'}</small></>:<small>Tout le clavier est libre. Les pistes piano enregistrent les notes MIDI et les tenues. Relecture sur le piano en CFX.</small>}
 <p role="status">{message}</p>
 <div className="work-actions">
 {drums&&<><button disabled={loading||s.active} onClick={()=>input.current?.click()}>WAV → pad {s.pad+1}</button>
 <input hidden type="file" accept=".wav,audio/wav" ref={input} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void load(f)}}/></>}
 {s.period>0&&<button className="primary" disabled={!s.period||s.active||loading} onClick={()=>void save(true)}>Utiliser en ambiance</button>}
 </div>
 {s.period>0&&hasPiano(s)&&<small>Les pistes piano sont rejouées deux fois sur le Yamaha pour conserver les résonances. Entrée USB stéréo requise.</small>}
 <details><summary>Nom, mixage et export</summary>
 <input aria-label="Nom de la boucle" placeholder="Nom de la boucle" value={title} maxLength={40} onChange={e=>rename(e.target.value)}/>
 {hasPiano(s)&&s.hasDrums&&<button disabled={s.active||loading} onClick={()=>void save(true,true)}>Transférer les drums seuls</button>}
 {s.tracks.map((a,i)=><label key={i}>Piste {i+1}<input type="range" disabled={loading} min="0" max="1" step=".01" value={s.volume[i]} onChange={e=>{s.volume[i]=+e.target.value;gain(i);change()}}/></label>)}
 <div className="work-actions">
 <button disabled={s.active||loading||!s.hasDrums} onClick={()=>void save(false)}>WAV des drums</button>
 <button disabled={s.active||loading||!s.tracks[s.selected].length} onClick={()=>{if(confirm('Effacer la piste '+(s.selected+1)+' ?')){remove(s.selected);s.clear(s.selected);change()}}}>Effacer la piste {s.selected+1}</button>
 {drums&&<button disabled={s.active||loading} onClick={()=>{s.samples.delete(s.bank*8+s.pad);change()}}>Restaurer le pad</button>}</div>
 <small>Les pistes et pads restent en mémoire jusqu’au rechargement. Le transfert conserve le mix dans Mes sons.</small></details>
 </div>
});
