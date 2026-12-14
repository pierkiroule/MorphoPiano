import {PATINAS,REMOTE_BASE,audioURL,vinylWave,type PatinaSettings} from './patina';
const MAX_BYTES=12*1024*1024;
async function readAudio(url:string,signal:AbortSignal){
 const r=await fetch(url,{signal,mode:'cors',credentials:'omit'});
 if(!r.ok||r.headers.get('content-type')?.includes('text/html'))throw Error('Fichier audio inaccessible.');
 if(Number(r.headers.get('content-length'))>MAX_BYTES)throw Error('Fichier trop volumineux (12 Mo maximum).');
 if(!r.body){const b=await r.arrayBuffer();if(b.byteLength>MAX_BYTES)throw Error('Fichier trop volumineux.');return b;}
 const reader=r.body.getReader(),chunks:Uint8Array[]=[];let total=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_BYTES)throw Error('Fichier trop volumineux (12 Mo maximum).');chunks.push(value);}}
 finally{await reader.cancel().catch(()=>{});}
 const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}return bytes.buffer;
}
function seamless(c:AudioContext,input:AudioBuffer){
 const rate=input.sampleRate,size=Math.min(input.length,Math.floor(rate*60)),fade=Math.min(Math.floor(rate*.6),Math.floor(size/4)),len=size-fade;
 if(len<rate*.25)throw Error('Texture trop courte (0,25 s minimum).');
 const out=c.createBuffer(Math.min(2,input.numberOfChannels),len,rate);let sum=0,peak=0,count=0;
 for(let ch=0;ch<out.numberOfChannels;ch++){const src=input.getChannelData(ch),dst=out.getChannelData(ch);for(let i=0;i<len;i++){const t=fade>0?i/fade:1;const x=i<fade?src[len+i]*(1-t)+src[i]*t:src[i];dst[i]=x;sum+=x*x;peak=Math.max(peak,Math.abs(x));count++;}}
 const rms=Math.sqrt(sum/count);const scale=Math.min(8,.078/Math.max(.0001,rms),.65/Math.max(.001,peak));
 for(let ch=0;ch<out.numberOfChannels;ch++){const dst=out.getChannelData(ch);for(let i=0;i<len;i++)dst[i]*=scale;}
 return out;
}
export class PatinaPlayer{
 private c:AudioContext;private owns:boolean;private bus:GainNode;private env:GainNode;private source:AudioBufferSourceNode|null=null;private controller:AbortController|null=null;private generation=0;private closed=false;private settings:PatinaSettings|null=null;private mix=1;
 constructor(shared?:{context:AudioContext;output:AudioNode}){
  this.c=shared?.context??new AudioContext({latencyHint:'interactive'});this.owns=!shared;
  this.bus=this.c.createGain();this.bus.gain.value=0;this.env=this.c.createGain();this.env.gain.value=1;
  const hp=this.c.createBiquadFilter();hp.type='highpass';hp.frequency.value=75;
  const lp=this.c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=6900;
  this.env.connect(hp).connect(lp).connect(this.bus);this.bus.connect(shared?.output??this.c.destination);
 }
 async resume(){await this.c.resume();}
 async select(settings:PatinaSettings,mix:number){
  this.settings=settings;this.mix=mix;
  const g=++this.generation;this.controller?.abort();const controller=new AbortController();this.controller=controller;
  const timeout=setTimeout(()=>controller.abort(),16000);
  try{
   let raw:AudioBuffer;
   if(settings.id==='vinyl'){const rate=24000,data=vinylWave(rate);raw=this.c.createBuffer(1,data.length,rate);raw.getChannelData(0).set(data);}
   else{
    const p=PATINAS.find(x=>x.id===settings.id)!;
    let bytes:ArrayBuffer;
    if(settings.id==='custom')bytes=await readAudio(audioURL(settings.url),controller.signal);
    else {try{bytes=await readAudio(import.meta.env.BASE_URL+'textures/'+p.file,controller.signal);}catch(e){if(controller.signal.aborted)throw e;bytes=await readAudio(REMOTE_BASE+p.file,controller.signal);}}
    raw=await this.c.decodeAudioData(bytes);
   }
   if(this.closed||g!==this.generation)return false;
   const buffer=seamless(this.c,raw),t=this.c.currentTime;
   const old=this.source;const src=this.c.createBufferSource(),fade=this.c.createGain();fade.gain.value=0;src.buffer=buffer;src.loop=true;src.connect(fade).connect(this.env);
   src.onended=()=>{src.disconnect();fade.disconnect();};src.start(t);fade.gain.setTargetAtTime(1,t,.12);this.source=src;
   if(old){try{old.stop(t+.04);}catch{}}
   this.update(this.settings??settings,this.mix,true);return true;
  }finally{clearTimeout(timeout);}
 }
 update(settings:PatinaSettings,mix:number,reset=false){const changed=this.settings?.reactive!==settings.reactive;this.settings=settings;this.mix=mix;if(this.closed)return;const t=this.c.currentTime;
  const a=Math.max(0,Math.min(1,settings.amount))*Math.sin(Math.max(0,Math.min(1,mix))*Math.PI/2);
  this.bus.gain.setTargetAtTime(a,t,.12);
  if(changed||reset){this.env.gain.cancelScheduledValues(t);this.env.gain.setTargetAtTime(settings.reactive?.055:1,t,.15);}
 }
 note(v:number){if(!this.settings?.reactive||!this.source||this.closed)return;const t=this.c.currentTime,p=.55+.45*Math.max(0,Math.min(127,v))/127;this.env.gain.cancelScheduledValues(t);this.env.gain.setTargetAtTime(p,t,.055);this.env.gain.setTargetAtTime(.055,t+.22,1.5);}
 async close(){if(this.closed)return;this.closed=true;this.generation++;this.controller?.abort();try{this.source?.stop();}catch{}this.source=null;this.env.disconnect();this.bus.disconnect();if(this.owns)await this.c.close().catch(()=>{});}
}
