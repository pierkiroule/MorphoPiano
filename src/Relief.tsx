import React,{useEffect,useRef,useState} from 'react';
import {discoverInputs} from './edition';
import {openPianoInput} from './usbCapture';
import {choosePianoAudio} from './usbPiano';
import {SoundCheck,roomImpulse,reliefSettings} from './reliefEngine';
import './relief.css';

type Session={abort:AbortController;ctx:AudioContext;stream?:MediaStream;node?:AudioWorkletNode;
 short?:GainNode;long?:GainNode;out?:GainNode;timer?:number;ready?:boolean};
const help='Sur le CLP‑825, maintiens DEMO/SONG et PIANO/VOICE, puis appuie sur Do6 pour couper le retour audio. Recommence à faible volume et garde le silence après la note.';
export function Relief({index,mix}:{index:number;mix:number}){
 const ref=useRef<Session|null>(null);
 const [phase,set]=useState('off'),[msg,say]=useState('');
 const current=useRef([index,mix]);current.current=[index,mix];
 function close(reason=''){
  const s=ref.current;ref.current=null;
  if(s){
   s.abort.abort();clearTimeout(s.timer);
   s.out?.disconnect();s.node?.port.postMessage('stop');s.node?.disconnect();
   s.stream?.getTracks().forEach(t=>t.stop());void s.ctx.close().catch(()=>{});
  }
  set('off');say(reason);
 }
 useEffect(()=>()=>close(),[]);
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
  set('on');say('');
 }
 async function prepare(){
  if(ref.current)return;
  set('wait');say('Baisse le volume. Une brève note va tester le son.');
  let ctx:AudioContext;
  try{ctx=new AudioContext({latencyHint:'interactive'})}catch{return close('Relief indisponible sur cet appareil.')}
  const s:Session={ctx,abort:new AbortController()};ref.current=s;
  const signal=s.abort.signal;
  const fail=(why:string)=>{if(ref.current===s)close(why)};
  const changed=()=>fail('Le son a changé de sortie. Relance Relief.');
  window.addEventListener('pagehide',()=>fail(''),{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)fail('')},{signal});
  try{
   await ctx.resume();signal.throwIfAborted();
   const input=choosePianoAudio(await discoverInputs(true));
   signal.throwIfAborted();
   if(!input||/microphone intégré|built.in|webcam|headset/i.test(input.label))
    return fail('Je ne trouve pas le son du piano. Vérifie le câble et réessaie.');
   const stream=await openPianoInput(input.deviceId,signal);
   if(signal.aborted){stream.getTracks().forEach(t=>t.stop());return}
   s.stream=stream;
   const track=stream.getAudioTracks()[0];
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
   await ctx.audioWorklet.addModule(new URL('relief.worklet.js',document.baseURI).href);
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
   node.onprocessorerror=()=>fail('Relief interrompu. Le piano reste disponible.');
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
   let peak=0;
   node.port.onmessage=({data})=>{
    if(signal.aborted)return;
    if(data==='clip')return fail('Son trop fort. Réduis le niveau du piano et réessaie.');
    if(s.ready){
     peak=Math.max(data,peak*.81);
     duck.gain.setTargetAtTime(1/(1+6*peak),ctx.currentTime,data>.04?.016:.24);
     return;
    }
    const result=check.observe(data);
    if(result==='quiet')say('Relâche les touches et la pédale. Écoute le piano.');
    if(result==='tone'){
     const osc=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;
     osc.frequency.value=660;g.gain.setValueAtTime(0,t);
     g.gain.linearRampToValueAtTime(.016,t+.04);g.gain.linearRampToValueAtTime(0,t+.34);
     osc.connect(g).connect(ctx.destination);osc.start(t);osc.stop(t+.36);
    }
    if(result==='return')fail(help);
    if(result==='clear'){
     set('confirm');say('Petite note entendue dans le piano à faible volume et retour audio coupé ?');
    }
   };
   ctx.createMediaStreamSource(stream).connect(node);
   say('Joue une note courte, puis laisse le silence.');
   s.timer=window.setTimeout(()=>fail('Essai terminé. Relance Relief pour réessayer.'),35000);
  }catch(e){
   fail((e as Error).name==='NotAllowedError'?'Autorise l’accès au son du piano dans le navigateur.':'Relief indisponible. Le piano reste jouable.');
  }
 }
 return <div className="po-relief">
  <button type="button" aria-pressed={phase==='on'} onClick={()=>phase==='off'?void prepare():close()}>
   {phase==='off'?'Relief · Essayer':phase==='on'?'Relief · Couper':'Annuler'}
  </button>
  {phase==='confirm'&&<button type="button" onClick={start}>Oui, activer</button>}
  {phase==='confirm'&&<details><summary>Comment vérifier ?</summary><small>{help}</small></details>}
  {msg&&<small role="status">{msg}</small>}
  {phase==='on'&&<small>En direct uniquement · hors export</small>}
 </div>
}
