import {MORPHS,blend,transformedNotes,type Morph} from './morph';
import {pianoWave,SAMPLE_RATE} from './pianoVoice';
// Salamander Grand Piano V3 — Alexander Holm, CC BY 3.0.
// MP3 conversion distributed by Tone.js: https://github.com/Tonejs/audio/tree/master/salamander
export const SAMPLE_FILES:Record<number,string>={21:'A0',24:'C1',30:'Fs1',36:'C2',42:'Fs2',48:'C3',51:'Ds3',54:'Fs3',57:'A3',60:'C4',63:'Ds4',66:'Fs4',69:'A4',72:'C5',78:'Fs5',84:'C6',90:'Fs6',96:'C7',102:'Fs7',108:'C8'};
type Voice={source:AudioScheduledSourceNode;gain:GainNode;release:number};
const nearest=(n:number,keys:number[])=>keys.reduce((a,b)=>Math.abs(a-n)<=Math.abs(b-n)?a:b);
export class MorphPiano{
 context:AudioContext|null=null;private master:GainNode|null=null;private original:GainNode|null=null;private wet:GainNode|null=null;
 private filter:BiquadFilterNode|null=null;private eq:BiquadFilterNode|null=null;private reverb:GainNode|null=null;private echo:GainNode|null=null;private feedback:GainNode|null=null;private delay:DelayNode|null=null;private chorus:GainNode|null=null;private lfo:OscillatorNode|null=null;
 private analyser:AnalyserNode|null=null;private meter=new Float32Array(1024);
 private samples=new Map<number,AudioBuffer>();private pending=new Map<number,Promise<void>>();private electric=new Map<number,AudioBuffer>();private voices=new Map<number,Voice[]>();private sustained=new Set<number>();private held=new Set<number>();private pedal=false;
 private profile=MORPHS[0];private mix=.8;private closed=false;
 get sampled(){return this.samples.size;}
 patinaOutput(){return this.context&&this.master?{context:this.context,output:this.master}:undefined;}
 async start(progress:(done:number,total:number)=>void=()=>{}){
  const c=new AudioContext({latencyHint:'interactive'});this.context=c;await c.resume();
  const master=c.createGain();master.gain.value=.62;this.master=master;
  const limiter=c.createDynamicsCompressor();limiter.threshold.value=-10;limiter.knee.value=12;limiter.ratio.value=5;limiter.attack.value=.004;limiter.release.value=.15;
  this.analyser=c.createAnalyser();this.analyser.fftSize=1024;master.connect(limiter).connect(this.analyser).connect(c.destination);
  this.original=c.createGain();this.original.connect(master);
  this.wet=c.createGain();this.filter=c.createBiquadFilter();this.filter.type='lowpass';this.filter.Q.value=.55;
  this.eq=c.createBiquadFilter();this.eq.type='lowshelf';this.eq.frequency.value=230;this.wet.connect(this.filter).connect(this.eq);this.eq.connect(master);
  const convolver=c.createConvolver(),ir=c.createBuffer(2,Math.floor(c.sampleRate*4.2),c.sampleRate);
  let seed=817;for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);let low=0;for(let i=0;i<d.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const w=seed/2147483648-1;low+=(w-low)*.24;const t=i/c.sampleRate;d[i]=t<.018?0:(low*.65+w*.35)*Math.exp(-t*1.65);}}convolver.buffer=ir;
  this.reverb=c.createGain();this.eq.connect(this.reverb).connect(convolver).connect(master);
  this.delay=c.createDelay(1);this.echo=c.createGain();this.feedback=c.createGain();const damp=c.createBiquadFilter();damp.type='lowpass';damp.frequency.value=2400;
  this.eq.connect(this.echo).connect(this.delay);this.delay.connect(damp).connect(master);damp.connect(this.feedback).connect(this.delay);
  const cd=c.createDelay(.08);cd.delayTime.value=.021;this.lfo=c.createOscillator();this.lfo.frequency.value=.68;const depth=c.createGain();depth.gain.value=.0045;this.lfo.connect(depth).connect(cd.delayTime);this.lfo.start();this.chorus=c.createGain();this.eq.connect(cd).connect(this.chorus).connect(master);
  this.configure(this.profile,this.mix);
  const core=[42,48,51,54,57,60,63,66,69,72,78];let done=0;
  await Promise.all(core.map(async n=>{await this.load(n);progress(++done,core.length);}));
  if(this.closed)return;
  // Wider keyboard loads lazily; all central notes are ready before playing.
  for(const n of Object.keys(SAMPLE_FILES).map(Number))if(!this.samples.has(n))void this.load(n);
 }
 private load(n:number):Promise<void>{
  if(this.samples.has(n))return Promise.resolve();const old=this.pending.get(n);if(old)return old;
  const c=this.context;if(!c||this.closed)return Promise.resolve();
  const work=(async()=>{try{const file=SAMPLE_FILES[n]+'.mp3';let r=await fetch(import.meta.env.BASE_URL+'samples/'+file,{signal:AbortSignal.timeout(9000)});if(!r.ok||r.headers.get('content-type')?.includes('text/html'))r=await fetch('https://tonejs.github.io/audio/salamander/'+file,{signal:AbortSignal.timeout(9000)});if(!r.ok)throw Error('sample unavailable');const decoded=await c.decodeAudioData(await r.arrayBuffer());if(!this.closed)this.samples.set(n,decoded);}catch{}finally{this.pending.delete(n);}})();this.pending.set(n,work);return work;
 }
 configure(m:Morph,mix:number){this.profile=m;this.mix=mix;const c=this.context;if(!c)return;const t=c.currentTime,b=blend(mix);
  this.original?.gain.setTargetAtTime(b.original,t,.045);this.wet?.gain.setTargetAtTime(b.morph,t,.045);
  this.filter?.frequency.setTargetAtTime(Math.max(380,Math.min(19000,15000*2**((m.brightness-74)/16))),t,.08);
  this.eq?.gain.setTargetAtTime(m.warmth,t,.09);this.reverb?.gain.setTargetAtTime(m.reverb/127*.68,t,.10);
  this.echo?.gain.setTargetAtTime(m.echo,t,.1);this.feedback?.gain.setTargetAtTime(Math.min(.36,m.echo*.85),t,.1);this.delay?.delayTime.setTargetAtTime(Math.max(.04,m.delay),t,.12);this.chorus?.gain.setTargetAtTime(m.chorus/127*.44,t,.08);
 }
 outputLevel(){if(!this.analyser)return 0;this.analyser.getFloatTimeDomainData(this.meter);let sum=0;for(const x of this.meter)sum+=x*x;return Math.min(1,Math.sqrt(sum/this.meter.length)*8);}
 private buffer(n:number,ep=false){const c=this.context!;if(!ep&&this.samples.size){const keys=[...this.samples.keys()];const root=nearest(n,keys);const desired=nearest(n,Object.keys(SAMPLE_FILES).map(Number));if(!this.samples.has(desired))void this.load(desired);return {buffer:this.samples.get(root)!,rate:2**((n-root)/12)};}
  const root=Math.round(n/3)*3,key=root+(ep?200:0);let b=this.electric.get(key);if(!b){const data=pianoWave(root,72,undefined,ep?'stage':'cfx');b=c.createBuffer(1,data.length,SAMPLE_RATE);b.getChannelData(0).set(data);this.electric.set(key,b);}return {buffer:b,rate:2**((n-root)/12)};
 }
 private note(n:number,v:number,out:AudioNode,m:Morph|null,scale=1):Voice{
  const c=this.context!,t=c.currentTime;const data=this.buffer(n,m?.voice==='stage'||m?.voice==='dx'),src=c.createBufferSource(),g=c.createGain();
  src.buffer=data.buffer;src.playbackRate.value=data.rate;const amp=.30*Math.pow(v/127,1.35)*scale;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp,t+(m?.attack??.003));src.connect(g).connect(out);src.onended=()=>{src.disconnect();g.disconnect();};src.start(t);
  return {source:src,gain:g,release:m?.release??.24};
 }
 private pad(n:number,v:number,amount:number):Voice[]{
  const c=this.context!,out=this.wet!,t=c.currentTime,result:Voice[]=[];
  for(const detune of [-6,6]){const osc=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();osc.type='triangle';osc.frequency.value=440*2**((n-69)/12);osc.detune.value=detune;f.type='lowpass';f.frequency.value=950;g.gain.value=0;g.gain.linearRampToValueAtTime(.052*amount*(v/127),t+.48);osc.connect(f).connect(g).connect(out);osc.onended=()=>{osc.disconnect();f.disconnect();g.disconnect();};osc.start(t);result.push({source:osc,gain:g,release:1.25});}return result;
 }
 on(n:number,v:number){if(!this.context||!this.original||!this.wet||this.closed||n<21||n>108)return;this.release(n);this.held.add(n);this.sustained.delete(n);const m=this.profile;
  const a=[this.note(n,v,this.original,null)];
  const fusion=m.voice2?(m.fusion??.5):0;for(const p of transformedNotes(n,v,m))a.push(this.note(p.n,p.v,this.wet,m,(p.gain===1?1:.8)*Math.sqrt(1-fusion)));if(m.voice2)a.push(this.note(n,v,this.wet,{...m,voice:m.voice2},Math.sqrt(fusion)));
  if(m.strings>0)a.push(...this.pad(n,v,m.strings));
  this.voices.set(n,a);if(this.voices.size>32){const first=this.voices.keys().next().value;if(first!==undefined)this.release(first);}
 }
 off(n:number){this.held.delete(n);if(this.pedal)this.sustained.add(n);else this.release(n);}
 sustain(on:boolean){this.pedal=on;if(!on){for(const n of this.sustained)if(!this.held.has(n))this.release(n);this.sustained.clear();}}
 private release(n:number){const voices=this.voices.get(n),c=this.context;this.voices.delete(n);this.sustained.delete(n);if(!voices||!c)return;for(const a of voices){const t=c.currentTime;try{a.gain.gain.cancelAndHoldAtTime(t);}catch{a.gain.gain.cancelScheduledValues(t);}a.gain.gain.setTargetAtTime(.00001,t,a.release/3);try{a.source.stop(t+a.release*1.6+.1);}catch{}}}
 panic(){this.pedal=false;this.held.clear();this.sustained.clear();for(const n of this.voices.keys())this.release(n);}
 async close(){this.closed=true;this.panic();try{this.lfo?.stop();}catch{}const c=this.context;this.context=null;this.samples.clear();this.electric.clear();if(c)await c.close().catch(()=>{});}
}
