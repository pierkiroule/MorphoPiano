// Session-only. Observe physical MIDI input, never the generated voices.
const clamp=(x:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,x));
const median=(xs:number[])=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
export class Listening {
 private held=new Set<number>();
 private ringing=new Set<number>();
 private down=false;
 private attacks:number[]=[];
 private levels:number[]=[];
 private intervals:number[]=[];
 private last=-Infinity;
 private previous=-Infinity;
 private motion=0;
 private weight=0;
 private releaseTime=-Infinity;
 private remembered:number[]=[];
 private cluster=new Set<number>();
 private phraseLevels:number[]=[];
 // Exact triads only. Inversions keep their root. Extensions stay ambiguous.
 get harmony(){
  const pcs=this.ringing.size?new Set([...this.ringing].map(n=>n%12)):this.cluster;
  if(pcs.size!==3)return null;
  for(const root of pcs){
   if(!pcs.has((root+7)%12))continue;
   if(pcs.has((root+4)%12))return {root,quality:'major'};
   if(pcs.has((root+3)%12))return {root,quality:'minor'};
  }
  return null;
 }
 get replyGain(){
  const pcs=new Set([...this.ringing].map(k=>k%12));
  if(!pcs.size)for(const pc of this.cluster)pcs.add(pc);
  if(pcs.size<3||this.harmony)return this.gain;
  return this.gain*(pcs.size>4?.42:.72);
 }

 on(n:number,v:number,t:number){
  const gap=t-this.last;
  if(gap>2400){
   this.intervals=[];this.attacks=[];this.motion=0;this.remembered=[];
   if(gap>30000)this.levels=[];
  }
  if(gap>1100)this.phraseLevels=[];
  if(gap>55)this.cluster.clear();
  this.cluster.add(n%12);
  this.held.add(n);this.ringing.add(n);
  this.remembered=[...this.remembered.slice(-5),n%12];
  if(gap>55){
   const delta=t-this.previous;
   if(delta>=115&&delta<=1100)this.intervals=[...this.intervals.slice(-6),delta];
   else this.intervals=[];
   this.previous=t;
   this.phraseLevels=[...this.phraseLevels.slice(-3),v];
   this.levels=[...this.levels.slice(-31),v];
   this.attacks=this.attacks.filter(a=>t-a<1200);
   this.attacks.push(t);
  }else{
   const i=this.levels.length-1;
   this.phraseLevels[this.phraseLevels.length-1]=Math.max(v,this.levels[i]);
   this.levels[i]=Math.max(v,this.levels[i]);
  }
  this.last=t;
  const recent=this.phraseLevels;
  this.motion=recent.length===4&&gap<=2400?clamp((recent[2]+recent[3]-recent[0]-recent[1])/65,-1,1):0;
  this.weight=Math.max(0,this.attacks.length-4);
 }
 off(n:number,t:number){
  if(this.held.delete(n)&&!this.held.size)this.releaseTime=t;
  if(!this.down)this.ringing.delete(n);
 }
 pedal(on:boolean){
  this.down=on;
  if(!on)this.ringing=new Set(this.held);
 }
 get touch(){
  return this.levels.length<6?0:clamp((median(this.levels)-68)*.58,-24,18);
 }
 get pulse(){
  const xs=this.intervals.slice(-5);
  if(xs.length<3)return 0;
  const p=median(xs);
  return xs.filter(x=>Math.abs(x-p)<p*.19).length>=Math.ceil(.8*xs.length)
   && Math.abs(xs[xs.length-1]-p)<p*.25?p:0;
 }
 pace(base:number){
  const p=this.pulse;
  if(!p)return base;
  const nearest=[p/4,p/3,p/2,p,p*2].sort((a,b)=>Math.abs(a-base)-Math.abs(b-base))[0];
  return clamp(nearest,.78*base,1.24*base);
 }
 // Scale only the response. A fading phrase and a crowded pedal both need space.
 get gain(){
  return clamp((.91+.09*this.motion)/(1+.19*this.weight+.12*Math.max(0,this.ringing.size-3)),.24,1);
 }
 get breath(){return clamp((this.pulse||480)*1.5-130*this.motion,490,1150)}
 canRecall(t:number){return !this.held.size&&t-this.releaseTime>=160&&this.motion>-.85}
 allows(n:number){
  const pc=n%12;
  if(!this.ringing.size)return this.remembered.includes(pc);
  let present=false;
  for(const k of this.ringing){
   const d=(k+120-pc)%12;
   if(d===1||d===11)return false;
   if(!d)present=true;
  }
  return present;
 }
 reset(){Object.assign(this,new Listening())}
}
