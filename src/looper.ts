export const keys=[60,62,64,65,67,69,71,72];
export const names=['Kick','Caisse','Charleston','Ouvert','Clap','Tom','Bois','Shaker'];
export const banks=['Feutre','Électro','Organique'];
export const limit=30;
export type Hit={time:number;pad:number;velocity:number;buffer:AudioBuffer};
export type Note={time:number;note:number;velocity:number;duration:number};
export type Part=Hit|Note;
export const isNote=(x:Part):x is Note=>'note' in x;
export class LoopSet{
 drums=false;
 lengths=[0,0,0];
 target=0;
 cycle(i:number){return this.lengths[i]||this.period}
 get window(){return this.target||this.period||limit}
 padKeys=new Set<number>();
 route(note:number,down:boolean){
  if(!down)return this.padKeys.delete(note);
  this.padKeys.delete(note);
  if(!this.drums||!keys.includes(note))return false;
  this.padKeys.add(note);return true;
 }
 private sounding=new Map<number,{part:Note;at:number;released:boolean}>();
 sustain=false;
 note(t:number,n:number,v:number){
  const prev=this.sounding.get(n);
  if(prev){
   if(!v&&this.sustain){prev.released=true;return}
   prev.part.duration=Math.max(.015,t-prev.at);
   this.sounding.delete(n);
  }
  if(!v||this.drums||this.start===null||t<this.start||t-this.start>=this.window||this.pending.length>=512)return;
  const part={note:n,velocity:v,time:!this.target&&this.period?this.phase(t):t-this.start,duration:0};
  this.sounding.set(n,{part,at:t,released:false});this.pending.push(part);
 }
 damper(t:number,on:boolean){
  this.sustain=on;
  if(!on)for(const [n,x] of this.sounding)if(x.released)this.note(t,n,0);
 }
 cancel(){this.target=0;this.pending=[];this.start=null;this.sounding.clear();this.drums=false}
 get hasDrums(){return this.tracks.some(a=>a.some(x=>!isNote(x)))}

 tracks:Part[][]=[[],[],[]];
 muted=[false,false,false];
 volume=[.8,.8,.8];
 selected=0;
 period=0;
 origin=0;
 running=false;
 start:number|null=null;
 pending:Part[]=[];
 get active(){return this.start!==null}
 phase(t:number){return this.period?((t-this.origin)%this.period+this.period)%this.period:0}
 arm(t:number,target=0){
  if(this.active||this.tracks[this.selected].length)return false;
  this.start=t;this.target=target;this.pending=[];
  if(!this.running){this.origin=t;this.running=true}
  return true;
 }
 hit(t:number,pad:number,velocity:number,buffer:AudioBuffer){
  if(this.start===null||t<this.start||t-this.start>=this.window||this.pending.length>=512)return;
  this.pending.push({time:!this.target&&this.period?this.phase(t):t-this.start,pad,velocity,buffer});
 }
 close(t:number){
  if(this.start===null)return false;
  const duration=Math.min(this.window,t-this.start);
  if(this.target&&duration+.00001<this.target||!this.period&&duration<.35)return false;
  for(const x of this.sounding.values())x.part.duration=Math.max(.015,this.start+duration-x.at);
  this.sounding.clear();
  this.drums=false;
  this.start=null;
  if(!this.pending.length){this.target=0;if(!this.period)this.running=false;return false}
  if(this.target){
   this.lengths[this.selected]=this.target;this.period=Math.max(...this.lengths);this.target=0;
  }else if(!this.period){this.period=duration;this.origin=t}
  this.tracks[this.selected]=this.pending;
  this.pending=[];
  const next=this.tracks.findIndex(a=>!a.length);
  if(next>=0)this.selected=next;
  return true;
 }
 stop(){this.cancel();this.running=false}
 clear(i:number){
  if(this.lengths[i]){this.lengths[i]=0;this.period=Math.max(...this.lengths)}
  this.tracks[i]=[];this.muted[i]=false;this.selected=i;
  if(!this.tracks.some(a=>a.length)){this.stop();this.period=0}
 }
}
export function drum(bank:number,pad:number,rate:number){
 const a=new Float32Array(Math.ceil(rate*[.58,.31,.12,.66,.29,.45,.17,.19][pad]));
 let seed=127+pad,prev=0;
 for(let j=0;j<a.length;j++){
  const t=j/rate,x=j/a.length,tone=[.88,1.08,1.32][bank];
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const noise=seed/2147483648-1,h=(noise-prev)*.5;prev=noise;
  const sin=(f:number)=>Math.sin(Math.PI*2*f*t*tone);
  let y=0;
  switch(pad){
   case 0:y=Math.sin(6.283*(49*t*tone+1.9*(1-Math.exp(-45*t))));break;
   case 1:y=.52*sin(178)*Math.exp(-20*t)+noise*.65;break;
   case 2:case 3:y=h*.52+.06*sin(4763);break;
   case 4:y=noise*(t<.046?Math.abs(sin(34)):.55);break;
   case 5:y=.76*sin(114)+.21*sin(184);break;
   case 6:y=.43*sin(792)+.34*sin(1214)+.15*noise;break;
   case 7:y=h*.55*Math.sin(x*3.14);break;
  }
  if(bank===1)y=Math.tanh(y*1.65);
  if(bank===2)y=.77*y+.18*noise*Math.exp(-32*t);
  a[j]=y*Math.exp(-x*[7,5,6][bank])*Math.min(1,t*1200,(1-x)*30);
 }
 return a;
}
// Fold the end of each one-shot onto the start of the same bar.
export function renderTrack(events:Part[],period:number,rate:number){
 const frames=Math.max(1,Math.round(period*rate));
 const channels=[new Float32Array(frames),new Float32Array(frames)];
 for(const e of events){
  if(isNote(e))continue;
  const at=Math.round(e.time*rate);
  channels.forEach((out,k)=>{
   const data=e.buffer.getChannelData(Math.min(k,e.buffer.numberOfChannels-1));
   for(let j=0;j<Math.min(frames,data.length);j++){
    const fade=data.length>frames?Math.min(1,(frames-j)/(rate*.005)):1;
    out[(at+j)%frames]+=data[j]*e.velocity/127*.55*fade;
   }
  });
 }
 return channels;
}
export function mixTracks(set:LoopSet,rate:number){
 if(!set.period)throw Error('Pose une boucle avant d’exporter.');
 const frames=Math.round(set.period*rate),channels=[new Float32Array(frames),new Float32Array(frames)];
 set.tracks.forEach((track,i)=>{
  if(set.muted[i]||!track.length)return;
  const cycle=set.cycle(i);
  renderTrack(track,cycle,rate).forEach((a,k)=>{
   for(let j=0;j<frames;j++)channels[k][j]+=a[j%a.length]*set.volume[i]
  });
 });
 let peak=0;for(const a of channels)for(const x of a)peak=Math.max(peak,Math.abs(x));
 if(!peak)throw Error('Toutes les pistes sont silencieuses.');
 const gain=Math.min(1,.9/peak);
 for(const a of channels)for(let i=0;i<frames;i++)a[i]*=gain;
 return {frames,channels,rate,peak:peak*gain};
}

// Channel 15 is independent of both live O banks and the transmitting keyboard.
export class PianoLayers{
 private send:(d:number[])=>unknown;
 private current=new Map<number,{i:number;end:number}>();
 private next=new Map<Note,number>();
 constructor(send:(d:number[])=>unknown){this.send=send}
 private release(n:number){this.send([142,n,0]);this.current.delete(n)}
 remove(i:number,parts:Part[]){
  for(const [n,a] of this.current)if(a.i===i)this.release(n);
  for(const x of parts)if(isNote(x))this.next.delete(x);
 }
 stop(){
  for(const n of this.current.keys())this.release(n);
  this.next.clear();
 }
 add(s:LoopSet,i:number,t:number){
  const notes=s.tracks[i].filter(isNote);
  if(!notes.length||!s.period)return;
  if(!this.next.size){
   for(const msg of [[190,64,0],[190,0,108],[190,32,0],[206,0],[190,7,95],[190,11,110],[190,10,64],[190,91,28]])this.send(msg);
  }
  for(const x of notes){
   const first=s.origin+x.time;
   const period=s.cycle(i);
   const due=first+Math.ceil((t-first-.015)/period)*period;
   this.next.set(x,due);
  }
 }
 tick(s:LoopSet,t:number){
  for(const [n,a] of this.current)if(a.end<=t||s.muted[a.i]||!s.volume[a.i])this.release(n);
  if(!s.running||!s.period||!this.next.size)return;
  s.tracks.forEach((parts,i)=>{
   for(const x of parts){
    if(!isNote(x))continue;
    const due=this.next.get(x);if(due===undefined||due>t)continue;
    const period=s.cycle(i);
    this.next.set(x,due+(1+Math.floor((t-due)/period))*period);
    if(s.muted[i]||!s.volume[i]||t-due>.1)continue;
    if(this.current.has(x.note))this.release(x.note);
    this.send([158,x.note,Math.max(1,Math.round(x.velocity*s.volume[i]))]);
    this.current.set(x.note,{i,end:due+Math.min(period,x.duration)});
   }
  });
 }
}
