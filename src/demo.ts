export const STYLES=['Intime','Ondulant','Vagabond'] as const;
export type Style=typeof STYLES[number];
export type MidiEvent={at:number;data:number[]};
export class VirtualPianist{
 private random:()=>number;private next=-1;private bar=0;private queue:MidiEvent[]=[];private root:number;private pattern:number[];
 private style:Style;
 constructor(style:Style,seed=Date.now()){this.style=style;let s=seed>>>0;this.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);this.pattern=[[0,5,9,7],[0,9,5,7],[2,5,0,9],[0,4,9,5]][Math.floor(this.random()*4)];this.root=[0,2,5,7][Math.floor(this.random()*4)];}
 private note(at:number,n:number,v:number,len:number){n=Math.min(108,Math.max(21,Math.round(n)));v=Math.min(127,Math.max(1,Math.round(v)));this.queue.push({at,data:[144,n,v]},{at:at+len,data:[128,n,0]});}
 private compose(at:number){
  const section=Math.floor(this.bar/4)%4,step=this.bar%4,degree=this.pattern[step],root=this.root+degree,third=[2,4,9].includes(degree)?3:4,beat=(this.style==='Intime'?640:this.style==='Ondulant'?490:420)*(section===2?.86:section===3?1.18:1),v=this.style==='Intime'?55:this.style==='Ondulant'?66:73;
  if(section!==3||step!==3){
   this.note(at,36+root,v*.8,beat*1.6);
   this.note(at+beat*.55,48+root+7,v*.7,beat*.8);
   this.note(at+beat*2,48+root+third,v*.6,beat*1.2);
   if(this.style!=='Intime'||section===2)this.note(at+beat*2.7,48+root+7,v*.65,beat*.65);
   const chord=[0,third,7,12],count=section===3?2:section===2?6:4,offsets=count===6?[.25,.78,1.3,1.78,2.4,3.05]:count===2?[.5,2.2]:[.42,1.1,2.05,2.85];
   const motif=section===0?[0,1,2,1]:section===1?[2,1,0,3]:[0,2,1,3];
   for(let i=0;i<count;i++){const m=chord[motif[(i+step)%4]];this.note(at+beat*offsets[i]+this.random()*32,60+root+m+(section===2?12:0),v+this.random()*14-7,beat*(section===3?1.1:.48+this.random()*.32));}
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
// Lightweight synthesized piano approximation, no sample download or MIDI hardware.
export class PianoSound{
 private partnerWet:GainNode|null=null;private partnerFilter:BiquadFilterNode|null=null;private texture=false;
 configure(flags:{reverb:boolean;patine:boolean;texture:boolean}){const c=this.context;if(!c)return;const t=c.currentTime;this.partnerWet?.gain.setTargetAtTime(flags.reverb?.32:0,t,.12);this.partnerFilter?.frequency.setTargetAtTime(flags.patine?1300:18000,t,.08);this.texture=flags.texture;}
 context:AudioContext|null=null;bus:GainNode|null=null;channels:StereoPannerNode[]=[];voices=new Map<string,{nodes:OscillatorNode[];gain:GainNode}>();
 async start(){if(this.context){await this.context.resume();return;}const c=new AudioContext();this.context=c;await c.resume();
  const master=c.createGain();master.gain.value=.65;this.bus=master;
  const comp=c.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=3;master.connect(comp).connect(c.destination);
  const reverb=c.createConvolver(),buf=c.createBuffer(2,Math.floor(c.sampleRate*1.5),c.sampleRate);let s=42;
  for(let ch=0;ch<2;ch++){const d=buf.getChannelData(ch);for(let i=0;i<d.length;i++){s=(Math.imul(s,1664525)+1013904223)>>>0;d[i]=(s/2147483648-1)*Math.pow(1-i/d.length,3);}}reverb.buffer=buf;
  const wet=c.createGain();wet.gain.value=.48;reverb.connect(wet).connect(master);
  for(const [lane,pan] of [-.38,.38].entries()){const p=c.createStereoPanner();p.pan.value=pan;this.channels.push(p);if(lane===0){p.connect(master);p.connect(reverb);}else{const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=18000;p.connect(filter);filter.connect(master);this.partnerFilter=filter;const send=c.createGain();send.gain.value=0;filter.connect(send).connect(reverb);this.partnerWet=send;}}
 }
 on(lane:number,n:number,v:number){const c=this.context,out=this.channels[lane];if(!c||!out)return;this.off(lane,n);const t=c.currentTime,f=440*2**((n-69)/12),g=c.createGain(),amp=.16*(v/127)**1.5;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,amp),t+.009);g.gain.exponentialRampToValueAtTime(Math.max(.00015,amp*.20),t+.58);g.gain.exponentialRampToValueAtTime(.0001,t+3.1);g.connect(out);
  const nodes=(lane===1&&this.texture?[1,2,3,4,6,7.03,9.015]:[1,2,3,4,6]).map((h,i)=>{const o=c.createOscillator(),a=c.createGain();o.frequency.value=f*h*(1+.00025*h*h);a.gain.value=[1,.27,.11,.05,.025,.021,.014][i]*(lane===1&&i>0?.75:1);o.connect(a).connect(g);o.start(t);o.stop(t+3.2);return o;});
  this.voices.set(lane+':'+n,{nodes,gain:g});nodes[0].onended=()=>{if(this.voices.get(lane+':'+n)?.gain===g)this.voices.delete(lane+':'+n);g.disconnect();};
 }
 off(lane:number,n:number){const key=lane+':'+n,a=this.voices.get(key),c=this.context;if(!a||!c)return;this.voices.delete(key);const t=c.currentTime;try{a.gain.gain.cancelAndHoldAtTime(t);}catch{a.gain.gain.cancelScheduledValues(t);}a.gain.gain.setTargetAtTime(.0001,t,.09);for(const o of a.nodes)try{o.stop(t+.5);}catch{}}
 stop(){for(const key of [...this.voices.keys()]){const [l,n]=key.split(':').map(Number);this.off(l,n);}}
 async close(){this.stop();const c=this.context;this.context=null;this.channels=[];this.bus=null;this.partnerFilter=null;this.partnerWet=null;if(c)await c.close().catch(()=>{});}
}
