import {analyze,bound,type Note,type Reply} from './engine.ts';
import {ORIZONS,defaultConfig,type Orizon,type Flags} from './orizons.ts';

const pc=(n:number)=>((n%12)+12)%12;
const consonant=[0,3,4,5,7,8,9];
export function supports(n:number,player:number){
 return n!==player&&Math.abs(n-player)>=5&&consonant.includes(pc(n-player));
}
// A harmonic environment, not a second improvising soloist.
const CHARACTERS:Record<string,{gap:number;length:number;gain:number;voices:number}> = {
 sillage:{gap:2250,length:2600,gain:.52,voices:1},
 tresse:{gap:2100,length:2300,gain:.54,voices:2},
 ressac:{gap:1550,length:1850,gain:.51,voices:1},
 eclipse:{gap:3200,length:3300,gain:.48,voices:1},
 elan:{gap:1350,length:1550,gain:.56,voices:1}
};
export class Horizon{
 notes:Note[]=[];held=new Set<number>();sustained=new Set<number>();pedal=false;
 mode='écoute';last=-Infinity;next=0;
 private profile:Orizon=ORIZONS[0];private flags:Flags=defaultConfig(ORIZONS[0]).flags;
 private scale:readonly number[]|null=null;private sounding=new Map<number,number>();
 private previous:number|null=null;private previousRoot:number|null=null;
 private random:()=>number;
 constructor(seed=Date.now()){let s=seed>>>0;this.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);}
 guide(scale:readonly number[]|null){this.scale=scale;}
 configure(profile:Orizon,flags:Flags){this.profile=profile;this.flags=flags;}
 on(n:number,v:number,t:number){if(!v){this.off(n);return;}if(t-this.last>3500&&!this.held.size&&!this.sustained.size){this.next=t+320;this.notes=[];this.previous=null;this.previousRoot=null;}this.last=t;this.held.add(n);this.sustained.delete(n);this.notes.push({n,v,t});if(this.notes.length>128)this.notes.shift();}
 off(n:number){this.held.delete(n);if(this.pedal)this.sustained.add(n);else this.sustained.delete(n);}
 sustain(on:boolean){this.pedal=on;if(!on)this.sustained.clear();}
 forget(n:number){this.sounding.delete(n);}
 clearSupport(){this.sounding.clear();this.mode='écoute';}
 reset(){this.notes=[];this.held.clear();this.sustained.clear();this.pedal=false;this.last=-Infinity;this.next=0;this.previous=null;this.previousRoot=null;this.clearSupport();}
 tick(now:number,presence=.65):Reply[]{
  for(const [n,end] of this.sounding)if(end<=now)this.sounding.delete(n);
  const active=[...new Set([...this.held,...this.sustained])],silence=now-this.last;
  const f=this.flags;
  if(!this.notes.length||presence<=0||(!f.echo&&!f.tressage&&!f.derive)){this.mode='écoute';return [];}
  // Let silence remain silence: never launch a new phrase as an answer to a pause.
  if(!active.length&&silence>(f.initiative?1250:750)){this.mode=this.sounding.size?'résonance':'écoute';return [];}
  if(now<this.next||this.sounding.size){return [];}
  const recent=this.notes.filter(n=>now-n.t<=5500);
  const ref=recent.length?recent:this.notes.slice(-6);
  const ctx=analyze(ref,now);
  const character=CHARACTERS[this.profile.id]??CHARACTERS.sillage;
  const busy=Math.min(1,ctx.density/6);
  const register=active.length?Math.min(...active):ctx.center;
  const target=bound(register-16,38,57);
  const observed=new Set(ref.map(n=>pc(n.n)));
  const guard=active.length?active:ref.slice(-1).map(n=>n.n);
  const permitted=this.scale??(ctx.confidence>.20?ctx.pcs:[...observed]);
  const weights=Array(12).fill(0);
  for(const n of ref)weights[pc(n.n)]+=Math.exp(-(now-n.t)/2300)*(.5+n.v/127);
  // Slow harmonic stability, based on several notes rather than a copied motif.
  const rootOptions=Array.from(permitted).map(root=>({root,score:weights[root]*.65+weights[pc(root+7)]*.30+weights[pc(root+3)]*.16+weights[pc(root+4)]*.16+(root===this.previousRoot?.38:0)+(root===ctx.root?.22:0)})).sort((a,b)=>b.score-a.score);
  const root=rootOptions[0]?.root??pc(ref.at(-1)!.n);
  const options:{n:number;score:number}[]=[];
  for(let n=36;n<=72;n++){
   if(n>register-5||!permitted.includes(pc(n))||!guard.every(p=>supports(n,p)))continue;
   const interval=pc(n-root);
   let score=2-Math.abs(n-target)*.105+(interval===0?1.35:interval===7?1.05:interval===3||interval===4?.50:.12);
   if(f.echo&&observed.has(pc(n)))score+=.35;
   if(f.tressage&&n<=register-12)score+=.28;
   if(this.previous!==null)score+=.45-Math.min(18,Math.abs(n-this.previous))*.025;
   if(f.derive&&this.previous!==null&&n!==this.previous)score+=.18;
   if(f.surprise&&[2,9].includes(interval))score+=.18;
   options.push({n,score});
  }
  options.sort((a,b)=>b.score-a.score);
  this.next=now+Math.max(950,character.gap*(1+busy*.55+(f.retrait?.25:0))/(.70+.30*presence)/(f.arpeges?1.12:1));
  if(!options.length){this.mode='espace';return [];}
  const n=options[0].n;
  const avg=ref.slice(-10).reduce((sum,x)=>sum+x.v,0)/Math.min(10,ref.length);
  const v=Math.round(bound(avg*character.gain*(1-.18*busy),23,48));
  const len=Math.round(bound(character.length*(.90+.20*this.random())*(f.retrait?.85:1),1250,3500));
  const out:Reply[]=[{n,v,len,delay:0}];
  if((f.harmonies||f.octaves||character.voices===2)&&presence>.5&&busy<.8){
   const companion=options.find(x=>x.n!==n&&Math.abs(x.n-n)>=5&&Math.abs(x.n-n)<=16&&(f.octaves?Math.abs(x.n-n)===12:[0,3,4,5,7,8,9].includes(pc(x.n-n))));
   if(companion)out.push({n:companion.n,v:Math.max(16,Math.round(v*.65)),len:Math.round(len*.94),delay:0});
  }
  for(const note of out)this.sounding.set(note.n,now+note.len);
  this.previous=n;this.previousRoot=root;
  this.mode=out.length>1?'harmonie':f.arpeges?'ondulation':'assise';
  return out;
 }
}
