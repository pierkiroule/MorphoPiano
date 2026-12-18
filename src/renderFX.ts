import {fxGraph} from './fxGraph';
import {ALL} from './morph';
import {reliefSettings} from './reliefEngine';
import type {PCM} from './edition';
import type {Event} from './score';

export async function renderFX(raw:PCM,events:Event[],signal:AbortSignal){
 signal.throwIfAborted();
 const c=new OfflineAudioContext(2,raw.frames,raw.rate);
 await c.audioWorklet.addModule(new URL('relief.worklet.js?v=4',document.baseURI).href);
 const timeline:[number,unknown][]=[],settings:number[][]=[];
 let index=-1,active=false;
 for(const e of events){
  const time=.2+e.t/1000,frame=Math.round(time*raw.rate);
  if(e.kind==='setting'){
   index=ALL.findIndex(m=>m.id===e.morph.id);
   active=index>=0&&!!e.morph.audioFX&&e.mix>0;
   const args=reliefSettings(index,active?e.mix:0);
   timeline.push([frame,[...args,index]]);
   settings.push([time,args[2],active?.29:0]);
  }else if(active&&index>=24&&e.kind==='on'){
   timeline.push([frame,{kind:'cosmos-key',n:e.n}]);
  }else if(e.kind==='boundary'){
   active=false;timeline.push([frame,[0,0,0,0,-1]]);
  }
 }
 for(const item of raw.particles??[])timeline.push([Math.round(item.time*raw.rate),{kind:'cosmos-grain',n:item.n}]);
 timeline.sort((a,b)=>a[0]-b[0]);
 const node=new AudioWorkletNode(c,'relief',{outputChannelCount:[2],processorOptions:{timeline}});
 let failure=false;node.onprocessorerror=()=>{failure=true};
 const g=fxGraph(c,node);
 for(const [t,size,gain] of settings){
  g.short.gain.setTargetAtTime(1-size,t,.09);g.long.gain.setTargetAtTime(size,t,.09);
  g.out.gain.setTargetAtTime(gain,t,.025);
 }
 const b=c.createBuffer(raw.channels.length,raw.frames,raw.rate);
 raw.channels.forEach((v,i)=>b.copyToChannel(v,i));
 const src=c.createBufferSource();src.buffer=b;src.connect(node);src.connect(c.destination);src.start();
 const out=await c.startRendering();signal.throwIfAborted();
 if(failure)throw Error('Effets audio indisponibles pour cet export.');
 const channels=[out.getChannelData(0),out.getChannelData(1)];
 let peak=0;for(const ch of channels)for(const x of ch)peak=Math.max(peak,Math.abs(x));
 if(peak>.95)for(const ch of channels)for(let i=0;i<ch.length;i++)ch[i]*=.95/peak;
 return {...raw,channels,peak:Math.min(.95,peak)};
}
