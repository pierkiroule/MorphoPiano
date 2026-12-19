import {fxGraph} from './fxGraph';
import {createPortal} from 'react-dom';
import type {NativeMorph} from './nativeMorph';
import React,{useEffect,useRef,useState} from 'react';
import {discoverInputs} from './edition';
import {openPianoInput} from './usbCapture';
import {choosePianoAudio,reliefInputs} from './usbPiano';
import {SoundCheck,reliefSettings} from './reliefEngine';
import './relief.css';

let serial=0
async function nativeInput(ctx:AudioContext,node:AudioWorkletNode,id:string,signal:AbortSignal,fail:(s:string)=>void){
 const host=window as any,api=host.PianoAndroid
 if(!api.permission()){
  const allowed=await new Promise<boolean>(resolve=>{
   host.permissionDone=resolve
   signal.addEventListener('abort',()=>resolve(false),{once:true})
  })
  signal.throwIfAborted()
  if(!allowed)throw new DOMException('Permission','NotAllowedError')
 }
 const token=++serial
 const rate=api.monitor(Number(id.slice(7)),token)
 if(rate<=0)return fail('Entrée USB occupée ou stéréo indisponible. Ferme les autres applis audio et réessaie.')
 let next=0,last=performance.now()
 const pump=window.setInterval(()=>{
  if(signal.aborted)return
  try{
   for(let i=0;i<4&&next<ctx.currentTime+.065;i++){
    const block=api.pollAudio(token)
    if(block==='lost')return fail('Entrée USB interrompue. Vérifie le câble.')
    if(!block)break
    last=performance.now()
    const bytes=atob(block),raw=new Uint8Array(bytes.length)
    for(let k=0;k<bytes.length;k++)raw[k]=bytes.charCodeAt(k)
    const pcm=new Float32Array(raw.buffer),buffer=ctx.createBuffer(2,pcm.length/2,rate)
    const l=buffer.getChannelData(0),r=buffer.getChannelData(1)
    for(let k=0;k<l.length;k++){l[k]=pcm[2*k];r[k]=pcm[2*k+1]}
    const src=ctx.createBufferSource()
    src.buffer=buffer;src.connect(node)
    if(next<ctx.currentTime)next=ctx.currentTime+.022
    src.start(next);next+=buffer.duration
   }
   if(performance.now()-last>1600)fail('Le flux USB ne répond plus.')
  }catch{fail('Lecture USB interrompue.')}
 },10)
 signal.addEventListener('abort',()=>{clearInterval(pump);api.stopMonitor(token)},{once:true})
}


type Session={restore?:()=>void;inputId?:string;abort:AbortController;ctx:AudioContext;stream?:MediaStream;node?:AudioWorkletNode;
 short?:GainNode;long?:GainNode;out?:GainNode;timer?:number;ready?:boolean};
const help='Sur le CLP‑825, maintiens DEMO/SONG et PIANO/VOICE, puis appuie sur Do6 pour couper le retour audio. Recommence à faible volume et garde le silence après la note.';
export function Relief({pending,enable,slot,requested,consume,live,index,mix,engine}:{pending:(v:boolean)=>void;enable:(v:boolean)=>void;slot:HTMLDivElement|null;requested:boolean;consume:()=>void;live:(on:boolean)=>void;index:number;mix:number;engine:NativeMorph|null}){
 const ref=useRef<Session|null>(null);
 const [phase,set]=useState('off'),[msg,say]=useState('');
 const [choices,options]=useState<MediaDeviceInfo[]>([]);
 const current=useRef([index,mix]);current.current=[index,mix];
 function close(reason=''){
  const s=ref.current;ref.current=null;
  if(s){
   s.abort.abort();clearTimeout(s.timer);
   s.out?.disconnect();s.restore?.();s.node?.port.postMessage('stop');s.node?.disconnect();
   s.stream?.getTracks().forEach(t=>t.stop());void s.ctx.close().catch(()=>{});
  }
  enable(false);set('off');say(reason);
 }
 useEffect(()=>()=>close(),[]);
 useEffect(()=>{if(requested){consume();if(ref.current)close();else void prepare()}},[requested]);
 useEffect(()=>{pending(phase==='wait'||phase==='confirm');return()=>pending(false)},[phase,pending]);
 useEffect(()=>{live(phase==='on');return()=>live(false)},[phase,live]);
 function adjust(){
  const s=ref.current;if(!s?.ready)return;
  const [id,value]=current.current,params=reliefSettings(id,value);
  s.node!.port.postMessage([...params,id]);
  const t=s.ctx.currentTime;
  s.short!.gain.setTargetAtTime(1-params[2],t,.09);
  s.long!.gain.setTargetAtTime(params[2],t,.09);
  s.out!.gain.setTargetAtTime(value>0?.29:0,t,.025);
 }
 useEffect(adjust,[index,mix]);
 function start(){
  const s=ref.current;if(!s||s.ctx.state!=='running')return close('Audio en pause. Réessaie.');
  clearTimeout(s.timer);s.ready=true;adjust();s.node!.port.postMessage('start');
  try{if(s.inputId)localStorage.setItem('po-usb-input',s.inputId)}catch{}
  enable(true);set('on');say('');
 }
 async function prepare(choice=""){
  if(ref.current)return;
  options([]);
  set('wait');say('Baisse le volume. Une brève note va tester le son.');
  let ctx:AudioContext;
  try{ctx=new AudioContext({latencyHint:'interactive'})}catch{return close('Effets indisponibles sur cet appareil.')}
  const s:Session={ctx,abort:new AbortController()};ref.current=s;
  const signal=s.abort.signal;
  const fail=(why:string)=>{if(ref.current===s)close(why)};
  const changed=()=>fail('Le son a changé de sortie. Relance la connexion.');
  window.addEventListener('pagehide',()=>fail(''),{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)fail('')},{signal});
  try{
   await ctx.resume();signal.throwIfAborted();
   let saved='';
   try{saved=localStorage.getItem('po-usb-input')||''}catch{}
   const native=!!(window as any).PianoAndroid?.monitor;
   const ports:MediaDeviceInfo[]=native?(window as any).usbInputs():await discoverInputs(true);
   signal.throwIfAborted();
   const {selected:input,eligible}=reliefInputs(ports,choice||saved);
   if(!input){
    options(eligible);
    return fail(eligible.length?'Plusieurs appareils détectés. Lequel est ton piano ?':
     native?'Aucune entrée USB détectée. Vérifie le câble et reconnecte le piano.':!ports.some(d=>d.label)?'Aucune entrée audio visible. Autorise le micro pour accéder au son du piano, puis réessaie.':
     'Le piano transmet les notes, mais son entrée audio est invisible. Ferme les autres applis audio, rebranche le piano puis relance la connexion.');
   }
   s.inputId=input.deviceId;
   if(!native){
   const stream=await openPianoInput(input.deviceId,signal);
   if(signal.aborted){stream.getTracks().forEach(t=>t.stop());return}
   s.stream=stream;
   const track=stream.getAudioTracks()[0];
   if(track?.muted)await new Promise<void>(resolve=>{const done=()=>resolve();track.addEventListener('unmute',done,{once:true,signal});setTimeout(done,800)});
   signal.throwIfAborted();
   if(!track||track.getSettings().deviceId!==input.deviceId||track.muted||track.readyState!=='live')
    return fail('Impossible de vérifier le son du piano.');
   track.onended=track.onmute=changed;
   const devices=await navigator.mediaDevices.enumerateDevices();signal.throwIfAborted();
   const outputs=devices.filter(d=>d.kind==='audiooutput'&&!['','default','communications'].includes(d.deviceId));
   const paired=outputs.filter(d=>input.groupId&&d.groupId===input.groupId);
   const output=paired.length===1?paired[0]:choosePianoAudio(outputs);
   const route=ctx as AudioContext&{setSinkId?:(id:string)=>Promise<void>};
   if(output&&route.setSinkId)await route.setSinkId(output.deviceId);
   signal.throwIfAborted();
   }
   await ctx.audioWorklet.addModule(new URL('relief.worklet.js?v=4',document.baseURI).href);
   signal.throwIfAborted();
   if(!native)navigator.mediaDevices.addEventListener('devicechange',changed,{signal});
   ctx.addEventListener('sinkchange',changed,{signal});
   ctx.onstatechange=()=>{if(ctx.state!=='running')changed()};
   const node=s.node=new AudioWorkletNode(ctx,'relief',{outputChannelCount:[2]});
   for(const kind of ['cosmos-key','cosmos-grain']){
    window.addEventListener(kind,e=>{
     if(s.ready&&current.current[0]>=24)node.port.postMessage({kind,...(e as CustomEvent).detail});
    },{signal});
   }
   node.onprocessorerror=()=>fail('Son interrompu. Le piano reste disponible.');
   const graph=fxGraph(ctx,node);
   const {duck}=graph;
   Object.assign(s,graph);
   const check=new SoundCheck();
   let peak=0,level=1,hotFrames=0,cooldown=0;
   node.port.onmessage=({data})=>{
    if(signal.aborted)return;
    if(data==='clip')return fail('Effets coupés par sécurité. Vérifie que le retour audio est désactivé avant de reprendre.');
    if(data==='hot'){
     if(check.phase==='probe')return fail(help);
     hotFrames++;
     if(!cooldown&&engine&&level>.36){
      level=Math.max(.36,level*.72);
      engine.setReliefLevel(level);
      s.restore=()=>engine.setReliefLevel(1);
      cooldown=6;
     }
     if(hotFrames>=5)return fail('Le signal reste saturé. Relâche la pédale et réessaie avec une seule note douce.');
    }else hotFrames=0;
    cooldown=Math.max(0,cooldown-1);
    const amplitude=data==='hot'?1:data;
    if(s.ready){
     peak=Math.max(amplitude,peak*.81);
     duck.gain.setTargetAtTime(1/(1+3*peak),ctx.currentTime,amplitude>.04?.016:.24);
     return;
    }
    const result=check.observe(amplitude);
    if(result==='quiet')say('Relâche les touches et la pédale. Écoute le piano.');
    if(result==='tone'){
     const osc=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;
     osc.frequency.value=660;g.gain.setValueAtTime(0,t);
     g.gain.linearRampToValueAtTime(.016,t+.04);g.gain.linearRampToValueAtTime(0,t+.34);
     osc.connect(g).connect(ctx.destination);osc.start(t);osc.stop(t+.36);
    }
    if(result==='return')fail('Le test a capté un son. '+help);
    if(result==='clear'){
     set('confirm');say('As-tu entendu le son test sur ton piano ? Vérifie que le retour audio est coupé.');
    }
   };
   if(native)await nativeInput(ctx,node,input.deviceId,signal,fail)
   else ctx.createMediaStreamSource(s.stream!).connect(node)
   signal.throwIfAborted();
   say('Joue une note courte, puis laisse le silence.');
   s.timer=window.setTimeout(()=>fail('Essai terminé. Relance la connexion pour réessayer.'),35000);
  }catch(e){
   fail((e as Error).name==='NotAllowedError'?'Autorise le microphone pour accéder à l’entrée USB.':'Effets indisponibles. Le piano reste jouable.');
  }
 }
 if(!slot&&(phase==='on'||phase==='off'&&!msg&&!choices.length))return null;
 const panel=<div className="po-relief" data-setup={!slot}>
  {msg&&<small role="status">{msg}</small>}
  <button className={slot&&phase==="off"?"resume-sound":""} type="button" aria-pressed={phase==='on'} onClick={()=>phase==='off'?void prepare():close()}>
   {phase==='off'?(slot?'Connecter l’audio USB':'Réessayer'):phase==='on'?'Déconnecter l’audio':'Annuler'}
  </button>
  {phase==='off'&&!slot&&<button type="button" onClick={()=>{options([]);say('')}}>Fermer</button>}
  {phase==='confirm'&&<button type="button" onClick={start}>Oui, activer les effets</button>}
  {phase==='confirm'&&<details><summary>Comment vérifier ?</summary><small>{help}</small></details>}
  {choices.map(d=><button type="button" key={d.deviceId} onClick={()=>void prepare(d.deviceId)}>{d.label}</button>)}
  {phase==='on'&&<small>Audio connecté · effets inclus dans le master</small>}
 </div>
 return slot?createPortal(panel,slot):panel;
}
