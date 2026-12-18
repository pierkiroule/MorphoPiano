export const keys=[60,62,64,65,67,69,71,72];
export const names=['Kick','Caisse','Charleston','Ouvert','Clap','Tom','Bois','Shaker'];
export const banks=['Feutre','Électro','Organique'];
export const limit=30;
export type Hit={time:number;pad:number;velocity:number;buffer:AudioBuffer};
export class LoopSet{
 tracks:Hit[][]=[[],[],[]];
 muted=[false,false,false];
 volume=[.8,.8,.8];
 selected=0;
 period=0;
 origin=0;
 running=false;
 start:number|null=null;
 pending:Hit[]=[];
 get active(){return this.start!==null}
 phase(t:number){return this.period?((t-this.origin)%this.period+this.period)%this.period:0}
 arm(t:number){
  if(this.active||this.tracks[this.selected].length)return false;
  this.start=t;this.pending=[];
  if(!this.running){this.origin=t;this.running=true}
  return true;
 }
 hit(t:number,pad:number,velocity:number,buffer:AudioBuffer){
  if(this.start===null||t-this.start>=(this.period||limit)||this.pending.length>=512)return;
  this.pending.push({time:this.period?this.phase(t):t-this.start,pad,velocity,buffer});
 }
 close(t:number){
  if(this.start===null)return false;
  const duration=Math.min(limit,t-this.start);
  if(!this.period&&duration<.35)return false;
  this.start=null;
  if(!this.pending.length){if(!this.period)this.running=false;return false}
  if(!this.period){this.period=duration;this.origin=t}
  this.tracks[this.selected]=this.pending;
  this.pending=[];
  const next=this.tracks.findIndex(a=>!a.length);
  if(next>=0)this.selected=next;
  return true;
 }
 stop(){this.start=null;this.pending=[];this.running=false}
 clear(i:number){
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
export function renderTrack(events:Hit[],period:number,rate:number){
 const frames=Math.max(1,Math.round(period*rate));
 const channels=[new Float32Array(frames),new Float32Array(frames)];
 for(const e of events){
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
  renderTrack(track,set.period,rate).forEach((a,k)=>{for(let j=0;j<frames;j++)channels[k][j]+=a[j]*set.volume[i]});
 });
 let peak=0;for(const a of channels)for(const x of a)peak=Math.max(peak,Math.abs(x));
 if(!peak)throw Error('Toutes les pistes sont silencieuses.');
 const gain=Math.min(1,.9/peak);
 for(const a of channels)for(let i=0;i<frames;i++)a[i]*=gain;
 return {frames,channels,rate,peak:peak*gain};
}
