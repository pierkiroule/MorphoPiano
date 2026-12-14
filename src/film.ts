import type {PCM} from './edition';
import {sequence,type Clip} from './score';
import {MORPHS} from './morph';
import {Sculpture,ATELIER,calm} from './sculpture';
export function videoMime(){
 if(typeof MediaRecorder==='undefined')return '';
 return ['video/mp4;codecs=avc1.420028,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))??'';
}
export async function renderFilm(pcm:PCM,clips:Clip[],title:string,signal:AbortSignal,progress:(t:number)=>void):Promise<{blob:Blob;ext:string}>{
 const mime=videoMime();if(!mime||!HTMLCanvasElement.prototype.captureStream)throw Error('Encodeur vidéo indisponible sur ce navigateur.');
 if(signal.aborted)throw new DOMException('Interrompu','AbortError');
 const small=matchMedia('(pointer:coarse)').matches||innerWidth<700,W=small?720:1080,H=small?1280:1920;
 const host=document.createElement('div');host.style.cssText='position:fixed;left:-10000px;top:0;width:'+W+'px;height:'+W+'px;pointer-events:none;';document.body.appendChild(host);
 let sculpture:Sculpture|null=null;let context:AudioContext|null=null;let stream:MediaStream|null=null;let recorder:MediaRecorder|null=null;let source:AudioBufferSourceNode|null=null;let raf=0;
 try{
  sculpture=new Sculpture(host);sculpture.resize(W,W);sculpture.renderer.setPixelRatio(1);sculpture.renderer.setSize(W,W);
  const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{alpha:false});if(!g)throw Error('Canvas vidéo indisponible.');
  context=new AudioContext({sampleRate:pcm.rate,latencyHint:'playback'});await context.resume();
  const audio=context.createBuffer(pcm.channels.length,pcm.frames,pcm.rate);for(let i=0;i<pcm.channels.length;i++)audio.copyToChannel(pcm.channels[i],i);
  const dest=context.createMediaStreamDestination();source=context.createBufferSource();source.buffer=audio;source.connect(dest); // no destination / no audible output
  stream=c.captureStream(30);for(const t of dest.stream.getAudioTracks())stream.addTrack(t);
  const events=sequence(clips);let cursor=0,morph=clips[0].settings[0].morph,mix=clips[0].settings[0].mix,held=new Set<number>(),pulse=calm(),last=0;
  const scale=W/1080,gradient=g.createRadialGradient(W/2,H*.45,0,W/2,H*.45,H*.65);gradient.addColorStop(0,'#26262b');gradient.addColorStop(1,'#09090b');
  function frame(t:number){
   const elapsed=Math.max(0,t*1000-200),dt=Math.max(0,Math.min(.1,t-last));last=t;
   while(cursor<events.length&&events[cursor].t<=elapsed){const e=events[cursor++];if(e.kind==='setting'){morph=e.morph;mix=e.mix;}else if(e.kind==='on'){held.add(e.n);sculpture!.note(e.n,e.v);pulse.energy=Math.min(1,pulse.energy+e.v/127*.45);}else if(e.kind==='off')held.delete(e.n);else if(e.kind==='pedal')sculpture!.sustain(e.on);else if(e.kind==='boundary'){held.clear();sculpture!.sustain(false);}}
   pulse.energy*=Math.exp(-dt*1.25);const ix=Math.max(0,MORPHS.findIndex(m=>m.id===morph.id));sculpture!.draw(t,pulse,mix,ix,0,held.size);
   g!.fillStyle=gradient;g!.fillRect(0,0,W,H);g!.drawImage(sculpture!.renderer.domElement,0,(H-W)/2-45*scale,W,W);
   g!.fillStyle='#d9cbb5';g!.font=(25*scale)+'px system-ui';g!.fillText('M O R P H O P I A N O  •°',64*scale,112*scale);
   g!.fillStyle='#eee8df';g!.font=(65*scale)+'px Georgia';g!.fillText(title.slice(0,36),64*scale,H-200*scale,W-128*scale);g!.fillStyle=ATELIER[ix].color;g!.font=(23*scale)+'px system-ui';g!.fillText('ÉDITION  /  '+ATELIER[ix].name.toUpperCase(),64*scale,H-138*scale);
  }
  frame(0);const chunks:Blob[]=[];recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:small?4500000:7500000,audioBitsPerSecond:256000});
  const result=new Promise<Blob>((resolve,reject)=>{recorder!.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder!.onerror=()=>reject(Error('Encodage vidéo interrompu.'));recorder!.onstop=()=>resolve(new Blob(chunks,{type:recorder!.mimeType}));});
  const cxt=context;const stop=()=>{try{source?.stop();}catch{}if(recorder?.state!=='inactive')recorder?.stop();};signal.addEventListener('abort',stop,{once:true});
  if(signal.aborted)throw new DOMException('Interrompu','AbortError');
  try{recorder.start(500);const start=cxt.currentTime+.08;source.start(start);const duration=pcm.frames/pcm.rate;const loop=()=>{if(signal.aborted)return;const t=Math.max(0,cxt.currentTime-start);frame(t);progress(t*1000);if(t>=duration+.05){if(recorder?.state==='recording')recorder.stop();return;}raf=requestAnimationFrame(loop);};loop();const blob=await result;if(signal.aborted)throw new DOMException('Interrompu','AbortError');if(!blob.size)throw Error('Vidéo vide.');return {blob,ext:blob.type.includes('mp4')?'mp4':'webm'};}finally{signal.removeEventListener('abort',stop);}
 }finally{cancelAnimationFrame(raf);if(recorder&&recorder.state!=='inactive')try{recorder.stop();}catch{}try{source?.stop();}catch{}stream?.getTracks().forEach(t=>t.stop());if(context)await context.close().catch(()=>{});sculpture?.dispose();host.remove();}
}
