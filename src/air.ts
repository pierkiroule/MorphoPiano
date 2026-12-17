import type {Morph} from './morph.ts';
import type {Event} from './score.ts';
import type {PCM} from './edition.ts';

export const skies=['Aucune','Embruns','Cosmos','Pulsation'];
export const hints=['','Une vague se lève avec ton toucher.','Une lueur prolonge tes notes à l’octave.','Joue des basses régulières pour guider les percussions.'];

// The same MIDI-driven score feeds the live output and the offline renderer.
export class Pattern{
 last=-Infinity; beat=.52; count=0;
 hit(mode:number,n:number,v:number,t:number){
   const gap=t-this.last;
   if(gap<(mode===1?.36:mode===2?.18:.24)||!mode||mode===3&&n>55)return [];
   if(gap>1.6){this.count=0;this.beat=.52;}
   if(mode===3&&gap<=1)this.beat=.35*this.beat+.65*gap;
   this.last=t;
   const i=this.count++,amp=(.32+.68*v/127);
   if(mode===1)return [[0,0,.8+.11*(i%4),amp*.46]];
   if(mode===2)return [[1,.08,2**((Math.min(96,n+12)-69)/12),amp*.13]];
   return [[2,0,1,amp*.32],[3,this.beat/2,1,amp*(i%2?.13:.08)]];
 }
}
function sample(c:BaseAudioContext,k:number){
 const rate=c.sampleRate,b=c.createBuffer(1,Math.ceil(rate*[2.6,2.4,.36,.13][k]),rate);
 const a=b.getChannelData(0);
 let seed=2147,low=0,slow=0;
 for(let i=0;i<a.length;i++){
   const t=i/rate,x=i/a.length;
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const noise=seed/2147483648-1;
   low+=.16*(noise-low);slow+=.024*(low-slow);
   a[i]=k===0?(low-slow)*Math.sin(Math.PI*x)**2*(.8+.2*Math.sin(10*t)):
     k===1?(Math.sin(2764.6015*t)+.21*Math.sin(5531*t))*Math.sin(Math.PI*x)*Math.exp(-2*x):
     k===2?Math.sin(2*Math.PI*(54*t+1.6*(1-Math.exp(-38*t))))*Math.exp(-17*t)*(1-x):
     (noise-low)*Math.exp(-41*t)*Math.min(1,t*500)*(1-x);
 }
 return b;
}
class Layer{
 pattern=new Pattern();mode=0;level=-1;
 out:GainNode;bus:GainNode;ctx:BaseAudioContext;buffers:AudioBuffer[]=[];
 constructor(c:BaseAudioContext){this.ctx=c;this.out=c.createGain();this.out.connect(c.destination);this.bus=c.createGain();this.bus.connect(this.out);}
 set(m:Morph,t:number){
   const mode=m.air??0,level=m.airLevel??.48;
   if(mode!==this.mode){
     this.bus.gain.setTargetAtTime(0,t,.014);
     this.bus=this.ctx.createGain();this.bus.connect(this.out);
     this.pattern=new Pattern();this.mode=mode;this.level=-1;this.bus.gain.value=0;
     if(mode){const k=mode-1;this.buffers[k]??=sample(this.ctx,k);if(mode===3)this.buffers[3]??=sample(this.ctx,3);}
   }
   if(level!==this.level){this.level=level;this.bus.gain.setTargetAtTime(level,t,.02);}
 }
 hit(n:number,v:number,t:number){
   for(const [k,wait,speed,amp] of this.pattern.hit(this.mode,n,v,t)){
     const s=this.ctx.createBufferSource(),g=this.ctx.createGain();
     s.buffer=this.buffers[k]??=sample(this.ctx,k);
     s.playbackRate.value=speed;g.gain.value=amp;
     s.connect(g).connect(this.bus);s.start(t+wait);
   }
 }
}
let live:Layer|undefined,ctx:AudioContext|undefined;
export function silence(){live?.out.disconnect();live=undefined;}
export async function unlock(){
 ctx??=new AudioContext({latencyHint:'interactive'});
 await ctx.resume();
}
export function configureAir(m:Morph){
 if(!ctx)return;
 if(!m.air){silence();return;}
 live??=new Layer(ctx);live.set(m,ctx.currentTime);
}
export function airNote(n:number,v:number){if(live)live.hit(n,v,live.ctx.currentTime);}
export function usesAir(events:Event[]){return events.some(e=>e.kind==='setting'&&e.morph.air);}
export async function mixAir(raw:PCM,events:Event[]){
 if(raw.peak>=.9999||!usesAir(events))return;
 const c=new OfflineAudioContext(1,raw.frames,raw.rate),layer=new Layer(c);
 for(const e of events){
   const t=.2+e.t/1000;
   if(e.kind==='setting')layer.set(e.morph,t);
   if(e.kind==='on')layer.hit(e.n,e.v,t);
 }
 const a=(await c.startRendering()).getChannelData(0);
 let peak=0;
 for(const ch of raw.channels)for(let i=0;i<ch.length;i++)peak=Math.max(peak,Math.abs(ch[i]+=a[i]));
 const gain=peak>.98?.98/peak:1;
 if(gain<1)for(const ch of raw.channels)for(let i=0;i<ch.length;i++)ch[i]*=gain;
 raw.peak=peak*gain;
}
