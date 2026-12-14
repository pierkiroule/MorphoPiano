import {TOUCH_KEYS} from './explore.ts';
import {effectiveSettings,type YamahaSettings,type PianoVoice} from './yamaha.ts';
import {pianoWave,SAMPLE_RATE} from './pianoVoice.ts';
export const STYLES=['Intime','Ondulant','Vagabond'] as const;
export type Style=typeof STYLES[number];
export type MidiEvent={at:number;data:number[]};
export class VirtualPianist{
 private random:()=>number;private next=-1;private bar=0;private queue:MidiEvent[]=[];private root:number;private pattern:number[];
 private style:Style;private motif=[0,2,1,3];private phrase=0;
 constructor(style:Style,seed=Date.now()){this.style=style;let s=seed>>>0;this.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);this.pattern=[[0,5,9,7],[0,9,5,7],[2,5,0,9],[0,4,9,5]][Math.floor(this.random()*4)];this.root=[0,2,5,7][Math.floor(this.random()*4)];}
 private note(at:number,n:number,v:number,len:number){n=Math.min(108,Math.max(21,Math.round(n)));v=Math.min(127,Math.max(1,Math.round(v)));this.queue.push({at,data:[144,n,v]},{at:at+len,data:[128,n,0]});}
 private compose(at:number){
  const section=Math.floor(this.bar/4)%4,step=this.bar%4,degree=this.pattern[step],root=this.root+degree,third=[2,4,9].includes(degree)?3:4,beat=(this.style==='Intime'?720:this.style==='Ondulant'?545:460)*(section===2?.89:section===3?1.16:1)*(.94+this.random()*.13),v=(this.style==='Intime'?55:this.style==='Ondulant'?66:73)+(section===2?8:section===3?-9:0);
  if(section!==3||step!==3){
   this.note(at,36+root,v*.8,beat*1.6);
   this.note(at+beat*.55,48+root+7,v*.7,beat*.8);
   this.note(at+beat*2,48+root+third,v*.6,beat*1.2);
   if(this.style!=='Intime'||section===2)this.note(at+beat*2.7,48+root+7,v*.65,beat*.65);
   const chord=[0,third,7,12],count=section===3?2:section===2?6:4,offsets=count===6?[.25,.78,1.3,1.78,2.4,3.05]:count===2?[.5,2.2]:[.42,1.1,2.05,2.85];
   if(step===0){this.phrase++;const motifs=[[0,1,2,1],[2,1,0,3],[0,2,1,3],[1,2,3,2],[3,2,1,0]];this.motif=motifs[Math.floor(this.random()*motifs.length)];}
   for(let i=0;i<count;i++){if(i>0&&i<count-1&&this.random()<.14)continue;const m=chord[this.motif[(i+step)%4]];const reg=section===2&&step%2===0?12:0;this.note(at+beat*offsets[i]+this.random()*37,60+root+m+reg,v+Math.sin((i+1)/(count+1)*Math.PI)*9+this.random()*15-10,beat*(section===3?1.2:.68+this.random()*.40));}
  }
  this.bar++;this.next=at+beat*4+(section===3&&step===3?850:0);
 }
 tick(now:number):MidiEvent[]{
  if(this.next<0)this.next=now+120;
  if(now-this.next>5000){this.queue=[];this.next=now+120;}
  while(this.next<=now+80)this.compose(this.next);
  this.queue.sort((a,b)=>a.at-b.at);const ready:MidiEvent[]=[];
  while(this.queue.length&&this.queue[0].at<=now)ready.push(this.queue.shift()!);
  return ready;
 }
}

// Each note is synthesized once per velocity layer and cached locally.
// AudioBuffer sources replace clusters of oscillators; their envelopes retain
// long string resonance and a natural key-release.
export class PianoSound{
 private partnerWet:GainNode|null=null;private partnerFilter:BiquadFilterNode|null=null;private texture=false;private partnerVoice:PianoVoice='bosendorfer';private partnerPan=.22;private chorusSend:GainNode|null=null;private chorusOsc:OscillatorNode|null=null;
 private analyser:AnalyserNode|null=null;private levelBuffer=new Float32Array(1024);
 outputLevel(){if(!this.analyser||this.context?.state!=='running')return 0;this.analyser.getFloatTimeDomainData(this.levelBuffer);let sum=0;for(const x of this.levelBuffer)sum+=x*x;return Math.min(1,Math.sqrt(sum/this.levelBuffer.length)*9);}
 private cache=new Map<string,AudioBuffer>();private panBus:GainNode[]=[];private voiceSerial=0;
 context:AudioContext|null=null;bus:GainNode|null=null;
 voices=new Map<string,{source:AudioBufferSourceNode;gain:GainNode;pan:StereoPannerNode;id:number}>();
 configure(flags:{reverb:boolean;patine:boolean;texture:boolean},settings:YamahaSettings,presence=1){
  const c=this.context;if(!c)return;const t=c.currentTime,y=effectiveSettings(settings,flags,presence);
  this.partnerVoice=y.voice;this.partnerPan=(y.pan-64)/63*.9;
  this.panBus[1]?.gain.setTargetAtTime(y.volume/100*y.expression/127,t,.13);
  this.partnerWet?.gain.setTargetAtTime(y.reverb/127*1.1,t,.18);
  this.partnerFilter?.frequency.setTargetAtTime(Math.min(18000,Math.max(650,5200*2**((y.brightness-64)/24))),t,.13);
  this.chorusSend?.gain.setTargetAtTime(y.chorus/127*.55,t,.15);this.texture=y.chorus>0;
 }
 async start(interactive=false){
  if(this.context){await this.context.resume();return;}const c=new AudioContext({latencyHint:'interactive'});this.context=c;await c.resume();
  const master=c.createGain();master.gain.value=.78;this.bus=master;
  const hp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=38;hp.Q.value=.5;
  const body=c.createBiquadFilter();body.type='peaking';body.frequency.value=250;body.Q.value=.75;body.gain.value=1.8;
  const comp=c.createDynamicsCompressor();comp.threshold.value=-14;comp.knee.value=18;comp.ratio.value=2.2;comp.attack.value=.012;comp.release.value=.28;
  const analyser=c.createAnalyser();analyser.fftSize=1024;this.analyser=analyser;
  master.connect(hp).connect(body).connect(comp).connect(analyser).connect(c.destination);
  const reverb=c.createConvolver(),buf=c.createBuffer(2,Math.floor(c.sampleRate*2.7),c.sampleRate);let s=42;
  for(let ch=0;ch<2;ch++){const d=buf.getChannelData(ch);let low=0;
   for(let i=0;i<d.length;i++){s=(Math.imul(s,1664525)+1013904223)>>>0;const white=s/2147483648-1;low+=.22*(white-low);const t=i/c.sampleRate;d[i]=t<.018?0:(low*.82+white*.18)*Math.exp(-t*2.6);}
   for(const [ms,a] of [[23,.31],[43,.2],[73,.12],[109,.08]]){const index=Math.floor(c.sampleRate*(ms+(ch?6:0))/1000);d[index]+=a;}
  }reverb.buffer=buf;
  const wet=c.createGain();wet.gain.value=.48;const dark=c.createBiquadFilter();dark.type='lowpass';dark.frequency.value=4600;reverb.connect(dark).connect(wet).connect(master);
  for(let lane=0;lane<2;lane++){const bus=c.createGain();bus.gain.value=lane===0?1:.92;this.panBus.push(bus);
   if(lane===0){bus.connect(master);const send=c.createGain();send.gain.value=.35;bus.connect(send).connect(reverb);}
   else{const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=15000;filter.Q.value=.45;bus.connect(filter);filter.connect(master);this.partnerFilter=filter;const send=c.createGain();send.gain.value=.35;filter.connect(send).connect(reverb);this.partnerWet=send;
    const delay=c.createDelay(.06);delay.delayTime.value=.018;const lfo=c.createOscillator(),depth=c.createGain();lfo.frequency.value=.65;depth.gain.value=.0035;lfo.connect(depth).connect(delay.delayTime);lfo.start();this.chorusOsc=lfo;const chorus=c.createGain();chorus.gain.value=0;filter.connect(delay).connect(chorus).connect(master);this.chorusSend=chorus;}}
  // Prewarm likely registers at soft velocity; the rest are generated lazily.
  for(let n=36;n<=84;n+=6)this.buffer(n,52);
  if(interactive)for(const key of TOUCH_KEYS){this.buffer(key.n,52);this.buffer(key.n,92);}
 }
 private buffer(n:number,v:number,voice:PianoVoice='cfx'){
  const c=this.context!;const anchor=Math.round(n/3)*3,layer=v<65?52:92,key=voice+':'+anchor+':'+layer;
  const existing=this.cache.get(key);if(existing)return existing;
  const data=pianoWave(anchor,layer,undefined,voice);const b=c.createBuffer(1,data.length,SAMPLE_RATE);b.getChannelData(0).set(data);this.cache.set(key,b);
  if(this.cache.size>64)this.cache.delete(this.cache.keys().next().value!);return b;
 }
 on(lane:number,n:number,v:number){const c=this.context,out=this.panBus[lane];if(!c||!out)return;this.off(lane,n);
  const b=this.buffer(n,v,lane===1?this.partnerVoice:'cfx'),t=c.currentTime,source=c.createBufferSource(),g=c.createGain(),pan=c.createStereoPanner(),id=++this.voiceSerial;
  source.buffer=b;source.playbackRate.value=2**((n-Math.round(n/3)*3)/12);source.detune.value=(lane===1&&this.texture?1.9:0)+(Math.random()-.5)*.8;
  pan.pan.value=Math.max(-.8,Math.min(.8,(lane===0?-.23:this.partnerPan)+(n-60)*.008));
  const amp=.30*(v/127)**1.35;g.gain.setValueAtTime(lane===1?0:amp,t);if(lane===1)g.gain.linearRampToValueAtTime(amp,t+.10);source.connect(g).connect(pan).connect(out);
  const key=lane+':'+n;this.voices.set(key,{source,gain:g,pan,id});
  source.onended=()=>{if(this.voices.get(key)?.id===id)this.voices.delete(key);source.disconnect();g.disconnect();pan.disconnect();};
  source.start(t);
  if(this.voices.size>32){const first=this.voices.keys().next().value;if(first){const [l,p]=first.split(':').map(Number);this.off(l,p);}}
 }
 off(lane:number,n:number){const key=lane+':'+n,a=this.voices.get(key),c=this.context;if(!a||!c)return;this.voices.delete(key);const t=c.currentTime;try{a.gain.gain.cancelAndHoldAtTime(t);}catch{a.gain.gain.cancelScheduledValues(t);}a.gain.gain.setTargetAtTime(.0001,t,(lane===1?.26:.15)+Math.max(0,65-n)*.0025);try{a.source.stop(t+(lane===1?1.5:1.05));}catch{}}
 stop(){for(const key of [...this.voices.keys()]){const [l,n]=key.split(':').map(Number);this.off(l,n);}}
 async close(){this.stop();const c=this.context;this.context=null;try{this.chorusOsc?.stop();}catch{}this.chorusOsc=null;this.chorusSend=null;this.panBus=[];this.bus=null;this.analyser=null;this.partnerFilter=null;this.partnerWet=null;this.cache.clear();if(c)await c.close().catch(()=>{});}
}
