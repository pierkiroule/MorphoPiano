import {createPortal} from 'react-dom';
import type {NativeMorph} from './nativeMorph';
import React,{useEffect,useRef,useState} from 'react';
import {discoverInputs} from './edition';
import {openPianoInput} from './usbCapture';
import {choosePianoAudio,reliefInputs} from './usbPiano';
import {SoundCheck,roomImpulse,reliefSettings} from './reliefEngine';
import './relief.css';

type Session={restore?:()=>void;inputId?:string;abort:AbortController;ctx:AudioContext;stream?:MediaStream;node?:AudioWorkletNode;
 short?:GainNode;long?:GainNode;out?:GainNode;timer?:number;ready?:boolean};
const help='Sur le CLP‑825, maintiens DEMO/SONG et PIANO/VOICE, puis appuie sur Do6 pour couper le retour audio. Recommence à faible volume et garde le silence après la note.';
export function Relief({slot,requested,consume,live,index,mix,engine}:{slot:HTMLDivElement|null;requested:boolean;consume:()=>void;live:(on:boolean)=>void;index:number;mix:number;engine:NativeMorph|null}){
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
  set('off');say(reason);
 }
 useEffect(()=>()=>close(),[]);
 useEffect(()=>{if(requested){consume();void prepare()}},[requested]);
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
  const s=ref.current;if(!s||s.ctx.state!=='running')return;
  clearTimeout(s.timer);s.ready=true;adjust();s.node!.port.postMessage('start');
  try{if(s.inputId)localStorage.setItem('po-usb-input',s.inputId)}catch{}
  set('on');say('');
 }
 async function prepare(choice=""){
  options([]);
  if(ref.current)return;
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
   const ports=await discoverInputs(true);
   signal.throwIfAborted();
   const {selected:input,eligible}=reliefInputs(ports,choice||saved);
   if(!input){
    options(eligible);
    return fail(eligible.length?'Plusieurs appareils détectés. Lequel est ton piano ?':
     !ports.some(d=>d.label)?'Aucune entrée audio visible. Autorise le micro pour accéder au son du piano, puis réessaie.':
     'Le piano transmet les notes, mais son entrée audio est invisible. Ferme les autres applis audio, rebranche le piano puis relance la connexion.');
   }
   s.inputId=input.deviceId;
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
   await ctx.audioWorklet.addModule(new URL('relief.worklet.js?v=2',document.baseURI).href);
   signal.throwIfAborted();
   navigator.mediaDevices.addEventListener('devicechange',changed,{signal});
   ctx.addEventListener('sinkchange',changed,{signal});
   ctx.onstatechange=()=>{if(ctx.state!=='running')changed()};
   const node=s.node=new AudioWorkletNode(ctx,'relief',{outputChannelCount:[2]});
   for(const kind of ['cosmos-key','cosmos-grain']){
    window.addEventListener(kind,e=>{
     if(s.ready&&current.current[0]>=24)node.port.postMessage({kind,...(e as CustomEvent).detail});
    },{signal});
   }
   node.onprocessorerror=()=>fail('Son interrompu. Le piano reste disponible.');
   const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=165;
   const sum=ctx.createGain(),duck=ctx.createGain();
   const out=s.out=ctx.createGain();out.gain.value=0;
   const limit=ctx.createWaveShaper();
   limit.curve=Float32Array.from({length:2049},(_,i)=>.48*Math.tanh((i-1024)/492));
   sum.connect(duck).connect(limit).connect(out).connect(ctx.destination);
   node.connect(hp);
   function room(seconds:number){
    const reverb=ctx.createConvolver(),level=ctx.createGain();
    reverb.buffer=roomImpulse(ctx,seconds);
    hp.connect(reverb).connect(level).connect(sum);return level;
   }
   s.short=room(.82);s.long=room(4.6);
   // Two filtered taps. No recirculation. Tail ducks when the pianist attacks.
   for(const [delay,pan] of [[.29,-.65],[.475,.65]]){
    const tap=ctx.createDelay(),tone=ctx.createBiquadFilter(),side=ctx.createStereoPanner();
    tap.delayTime.value=delay;side.pan.value=pan;tone.frequency.value=3200;
    const gain=ctx.createGain();gain.gain.value=delay<.4?.24:.12;
    hp.connect(tap).connect(tone).connect(side).connect(gain).connect(sum);
   }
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
     duck.gain.setTargetAtTime(1/(1+6*peak),ctx.currentTime,amplitude>.04?.016:.24);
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
   ctx.createMediaStreamSource(stream).connect(node);
   say('Joue une note courte, puis laisse le silence.');
   s.timer=window.setTimeout(()=>fail('Essai terminé. Relance la connexion pour réessayer.'),35000);
  }catch(e){
   fail((e as Error).name==='NotAllowedError'?'Autorise l’accès au son du piano dans le navigateur.':'Effets indisponibles. Le piano reste jouable.');
  }
 }
 const panel=<div className="po-relief">
  {msg&&<small role="status">{msg}</small>}
  <button className={slot&&phase==="off"?"resume-sound":""} type="button" aria-pressed={phase==='on'} onClick={()=>phase==='off'?void prepare():close()}>
   {phase==='off'?(slot?'Connecter mon piano':'Activer les effets audio'):phase==='on'?'Couper les effets':'Annuler'}
  </button>
  {phase==='confirm'&&<button type="button" onClick={start}>Oui, activer les effets</button>}
  {phase==='confirm'&&<details><summary>Comment vérifier ?</summary><small>{help}</small></details>}
  {choices.map(d=><button type="button" key={d.deviceId} onClick={()=>void prepare(d.deviceId)}>{d.label}</button>)}
  {phase==='on'&&<small>Piano et effets connectés · jeu en direct</small>}
 </div>
 return slot?createPortal(panel,slot):panel;
}
