export type Note={n:number;v:number;t:number};
export type Reply={n:number;v:number;len:number;delay:number};
export type Context={pcs:number[];center:number;confidence:number;root:number;minor:boolean;beat:number;density:number};
export const bound=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const pc=(n:number)=>((n%12)+12)%12;
const major=[0,2,4,5,7,9,11],minor=[0,2,3,5,7,8,10];
export function analyze(notes:Note[],now:number):Context{
 const recent=notes.filter(x=>now-x.t<=10000),weights=Array(12).fill(0);
 for(const x of recent)weights[pc(x.n)]+=Math.exp(-(now-x.t)/4000)*(.4+x.v/127);
 const total=weights.reduce((a,b)=>a+b,0),rank:{root:number;minor:boolean;score:number;pcs:number[]}[]=[];
 for(let root=0;root<12;root++)for(const isMinor of [false,true]){
  const pcs=(isMinor?minor:major).map(x=>pc(x+root));
  let score=weights.reduce((s,w,i)=>s+(pcs.includes(i)?w:-1.6*w),0)+.16*weights[root]+.12*weights[pc(root+7)];
  rank.push({root,minor:isMinor,score,pcs});
 }
 rank.sort((a,b)=>b.score-a.score);const best=rank[0],confidence=total?bound((best.score-rank[1].score)/total*5,0,1):0;
 const last=recent.slice(-12),center=last.length?last.reduce((a,n)=>a+n.n,0)/last.length:60;
 const intervals:number[]=[];for(let i=1;i<last.length;i++){const d=last[i].t-last[i-1].t;if(d>=100&&d<=1400)intervals.push(d);}
 intervals.sort((a,b)=>a-b);let beat=intervals[Math.floor(intervals.length/2)]||480;while(beat<310)beat*=2;while(beat>850)beat/=2;
 return {pcs:best.pcs,root:best.root,minor:best.minor,confidence,center,beat,density:recent.filter(x=>x.t>=now-2000).length/2};
}
const consonant=[0,3,4,5,7,8,9];
export function candidates(ctx:Context,last:number[],previous:number,occupied:number[]){
 const observed=new Set(last.map(pc));const anchor=last.at(-1)??60;
 const result:{n:number;score:number}[]=[];
 for(let n=36;n<=91;n++){
  if(occupied.includes(n))continue;
  const consonance=occupied.length?occupied.every(x=>consonant.includes(pc(n-x))):consonant.includes(pc(n-anchor));
  if(!consonance)continue;
  const safe=observed.has(pc(n))||(ctx.confidence>.16&&ctx.pcs.includes(pc(n)));
  if(!safe)continue;
  const register=Math.abs(n-ctx.center),step=Math.abs(n-previous);
  let score=2.2-Math.abs(register-12)*.075-Math.max(0,step-7)*.15+(step===0?-.8:.2);
  if(pc(n)===pc(anchor))score-=.45;
  if(observed.has(pc(n)))score+=.6;
  if(occupied.some(x=>Math.abs(n-x)<5))score-=2;
  result.push({n,score});
 }
 return result.sort((a,b)=>b.score-a.score);
}
export type Mode='tressage'|'echo'|'derive'|'retrait';
export class Interweaver{
 notes:Note[]=[];held=new Set<number>();sustained=new Set<number>();pedal=false;last=-Infinity;next=0;previous=67;mode:Mode='tressage';modeUntil=0;motifs:Note[][]=[];echoIndex=0;random:()=>number;lastMotif=0;played=0;private lastChoice:Mode='tressage';
 constructor(seed=Date.now()){let s=seed>>>0;this.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);}
 on(n:number,v:number,t:number){if(!v){this.off(n);return;}this.held.add(n);this.sustained.delete(n);this.notes.push({n,v,t});if(this.notes.length>160)this.notes.shift();this.last=t;if(!this.next)this.next=t+550;
  if(this.notes.length>=4&&this.played-this.lastMotif>=4){const m=this.notes.slice(-4);if(m[3].t-m[0].t>180&&m[3].t-m[0].t<7000){this.motifs.push(m);if(this.motifs.length>12)this.motifs.shift();this.lastMotif=this.played;}}
  this.played++;
 }
 off(n:number){this.held.delete(n);if(this.pedal)this.sustained.add(n);else this.sustained.delete(n);}
 sustain(on:boolean){this.pedal=on;if(!on)this.sustained.clear();}
 reset(){this.notes=[];this.held.clear();this.sustained.clear();this.pedal=false;this.last=-Infinity;this.next=0;this.motifs=[];this.lastMotif=0;this.played=0;this.mode='tressage';this.modeUntil=0;this.echoIndex=0;this.previous=67;}
 tick(now:number,presence=0.6):Reply[]{
  if(!this.notes.length||now<this.next||now-this.last>7200||presence<=0)return [];
  const ctx=analyze(this.notes,now),silence=now-this.last,active=[...new Set([...this.held,...this.sustained])],recent=this.notes.filter(n=>now-n.t<4200).map(n=>n.n);
  if(now>=this.modeUntil){
   const pool:Mode[]=ctx.density>5?['retrait','tressage']:silence>1600?['echo','derive','tressage']:['tressage','echo','derive','retrait'];
   const choices=pool.filter(x=>x!==this.lastChoice);this.mode=(choices.length?choices:pool)[Math.floor(this.random()*(choices.length||pool.length))];this.lastChoice=this.mode;this.modeUntil=now+3800+this.random()*4800;this.echoIndex=0;
  }
  const beat=ctx.beat;this.next=now+beat*(ctx.density>4?1.5:.85+this.random()*.55)/Math.max(.35,presence);
  if(this.mode==='retrait'||(ctx.density>6&&this.random()<.7))return [];
  const ref=recent.length?recent:this.notes.slice(-8).map(n=>n.n),options=candidates(ctx,ref,this.previous,active);
  if(!options.length)return [];
  let n=options[Math.floor(this.random()*Math.min(3,options.length))].n;
  if(this.mode==='echo'&&this.motifs.length){
   const motif=this.motifs[this.motifs.length-1],wanted=pc(motif[this.echoIndex++%motif.length].n);
   const fit=options.find(x=>pc(x.n)===wanted);if(fit)n=fit.n;
  }
  if(this.mode==='derive'){const fit=options.filter(x=>Math.abs(x.n-this.previous)>=3&&Math.abs(x.n-this.previous)<=12);if(fit.length)n=fit[Math.floor(this.random()*Math.min(fit.length,3))].n;}
  this.previous=n;
  const avg=this.notes.slice(-8).reduce((a,b)=>a+b.v,0)/Math.min(8,this.notes.length);
  const v=Math.round(bound(avg*.63*presence*(.83+this.random()*.25),20,75));
  const len=bound(beat*(this.mode==='derive'?1.5:.65+this.random()*.45),140,1150);
  return [{n,v,len,delay:0}];
 }
}
