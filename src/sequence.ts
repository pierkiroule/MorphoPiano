import {LoopSet,isNote,type Part} from './looper.ts';
export function stepTime(bpm:number){return 15/bpm}
export function activePads(rows:number[],step:number){
 return rows.flatMap((mask,i)=>mask&(1<<step)?[i]:[]);
}
export function correct(parts:Part[],step:number,duration:number,strength:number,swing=0){
 return parts.map(x=>{
  const j=Math.round(x.time/step);
  const target=(j+(j%2?swing:0))*step;
  const time=(duration+x.time+(target-x.time)*strength)%duration;
  return {...x,time};
 });
}
export class Sequence extends LoopSet{
 bpm=80;beats=4;bars=[4,4,4];click=false;count=true;strength=.5;
 history:{i:number;parts:Part[];bars:number;muted:boolean}[]=[];
 get beat(){return 60/this.bpm}
 get step(){return stepTime(this.bpm)}
 get bar(){return this.beat*this.beats}
 length(i:number){return this.bars[i]*this.bar}
 schedule(t:number){
  const cycle=this.period||this.length(this.selected);
  const phase=this.phase(t);
  const start=this.running?t+cycle-phase:t+(this.count?this.bar:0);
  return this.arm(start,this.length(this.selected));
 }
 remember(i:number){
  this.history.push({i,parts:this.tracks[i],bars:this.bars[i],muted:this.muted[i]});
  if(this.history.length>32)this.history.shift();
 }
 write(i:number,a:Part[],bars=this.bars[i]){
  this.bars[i]=bars;this.tracks[i]=a;
  this.lengths[i]=a.length?this.length(i):0;
  this.period=Math.max(...this.lengths);
  if(!this.period)this.running=false;
 }
 edit(i:number,a:Part[],bars=this.bars[i]){
  this.remember(i);this.write(i,a,bars)
 }
 undo(){
  const h=this.history.pop();if(!h)return;
  this.selected=h.i;this.muted[h.i]=h.muted;this.write(h.i,h.parts,h.bars);
 }
 close(t:number){
  const i=this.selected,start=this.start,previous=this.period;
  if(!super.close(t))return false;
  // A longer layer starts on an old cycle boundary. Rebase without shifting shorter layers.
  if(start!==null&&this.period>previous)this.origin=start;
  this.history.push({i,parts:[],bars:this.bars[i],muted:false});
  if(this.history.length>32)this.history.shift();
  const a=this.tracks[i];
  if(!isNote(a[0])&&this.strength)this.tracks[i]=correct(a,this.step,this.length(i),this.strength);
  return true;
 }
 duplicate(i:number){
  const a=this.tracks[i],offset=this.length(i);
  if(this.bars[i]>=8||!a.length)return;
  this.edit(i,[...a,...a.map(x=>({...x,time:x.time+offset}))],this.bars[i]*2)
 }
 tempo(bpm:number){
  const ratio=this.bpm/bpm;
  this.bpm=bpm;
  const scale=(a:Part[])=>a.map(x=>isNote(x)?{...x,time:x.time*ratio,duration:x.duration*ratio}:{...x,time:x.time*ratio});
  this.tracks.forEach((a,i)=>this.write(i,scale(a)));
  this.history.forEach(h=>h.parts=scale(h.parts))
 }
}
