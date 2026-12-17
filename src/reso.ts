import type {Morph} from './morph.ts';
const clamp=(x:number,min=0,max=1)=>Math.max(min,Math.min(max,x));
const avg=(xs:number[])=>xs.reduce((a,b)=>a+b,0)/Math.max(xs.length,1);
type Stroke={n:number;v:number;t:number;end?:number;pedal:boolean};
export class Ear {
 notes:Stroke[]=[];
 five:Stroke[]|null=null;
 pedal=false;
 on(n:number,v:number,t:number){
  this.off(n,t);
  const x={n,v,t,pedal:this.pedal};
  this.notes.push(x);
  if(this.notes.length>128)this.notes.shift();
  this.five?.push(x);
 }
 off(n:number,t:number){
  for(let i=this.notes.length-1;i>=0;i--){
   const x=this.notes[i];
   if(x.n===n&&x.end===undefined){x.end=t;break}
  }
 }
 recent(now:number){return this.notes.filter(x=>now-x.t<=90000)}
}
export function listen(notes:Stroke[]){
 const pitches=notes.map(x=>x.n),vel=notes.map(x=>x.v);
 const steps=notes.slice(1).map((x,i)=>Math.abs(x.n-pitches[i])%12);
 const gaps=notes.slice(1).map((x,i)=>x.t-notes[i].t);
 const beats=gaps.filter(t=>t>48);
 const period=beats.length?[...beats].sort((a,b)=>a-b)[Math.floor(beats.length/2)]:400;
 const joined=gaps.flatMap((g,i)=>g>48?[clamp(((notes[i].end??notes[i+1].t)-notes[i].t)/g)]:[]);
 const span=Math.max(...pitches)-Math.min(...pitches);
 return {
  light:clamp((avg(pitches)-41)/43),force:clamp((avg(vel)-25)/78),
  accent:clamp((Math.max(...vel)-avg(vel))/38),
  open:clamp(span/42+avg(steps.map(x=>Number(x===5||x===7)))*.52),
  tension:avg(steps.map(x=>Number([1,6,11].includes(x)))),
  rise:clamp((pitches.at(-1)!-pitches[0])/36+.5),
  bass:avg(pitches.map(n=>Number(n<=52))),chord:avg(gaps.map(t=>Number(t<=48))),
  legato:joined.length?avg(joined):.5,pedal:avg(notes.map(x=>+x.pedal)),
  regular:beats.length<2?0:1-avg(beats.map(t=>clamp(Math.abs(t-period)/period))),
  pace:clamp((period-100)/650),
  dense:clamp((notes.length-1)*150/Math.max(1,notes.at(-1)!.t-notes[0].t)),
  rest:avg(beats.map(t=>clamp((t-400)/1000)))
 };
}
type Stats=ReturnType<typeof listen>;
const fields=['brightness','reverb','presence','shapeA','shapeB','velocity'] as const;
type Tone=Record<typeof fields[number],number>;
export type Memory={count:number;mean?:Stats;last?:Stats;arp?:Stats;base:Tone;result:Tone};
const tone=(m:Morph):Tone=>({brightness:m.brightness,reverb:m.reverb,presence:m.presence??.7,shapeA:m.shapeA??1,shapeB:m.shapeB??1,velocity:m.velocity});
export function valid(x:any):x is Memory{
 const stats=(s:any)=>s&&Object.keys(listen([{n:60,v:80,t:0,pedal:false}])).every(k=>Number.isFinite(s[k])&&s[k]>=0&&s[k]<=1);
 return !!x&&Number.isSafeInteger(x.count)&&x.count>=0&&(!x.count||stats(x.mean)&&stats(x.last))&&(!x.arp||stats(x.arp))&&fields.every(k=>Number.isFinite(x.base?.[k])&&Number.isFinite(x.result?.[k]));
}
export function learn(m:Morph,old:Memory|undefined,notes:Stroke[],arp=false):Memory|null{
 if(arp?notes.length!==5:notes.length<6)return null;
 const s=listen(notes),prev=arp?old?.arp:old?.last;
 const keys=Object.keys(s) as (keyof Stats)[];
 if(prev&&keys.every(k=>Math.abs(s[k]-prev[k])<.055))return null;
 const current=tone(m),base={...(old?.base??current)};
 for(const k of fields)if(old&&current[k]!==old.result[k])base[k]=current[k];
 const mem:Memory={count:0,...old,base,result:current};
 if(arp)mem.arp=s;
 else{
  const w=1/Math.min(8,++mem.count);
  mem.last=s;mem.mean={...s};
  if(old?.mean)for(const k of keys)mem.mean[k]=old.mean[k]*(1-w)+s[k]*w;
 }
 const h=mem.arp??mem.mean!,r=mem.mean??h;
 const space=1-r.dense,soft=1-r.force;
 // Each pair drives the two gesture parameters in nativeMorph, relative to the player's own settings.
 const rules:Record<string,[number,number]>={
  felt:[.36*(r.force-.3),.28*(.7-r.accent)],
  cinema:[.42*r.rest+.2*r.pace-.26*r.dense,.32*h.open-.34*r.dense],
  dream:[.24*r.pace-.17*r.regular,.38*(r.force-.68)-.12*r.accent],
  noir:[.34*r.dense-.29*r.bass,.31*r.legato+.18*r.rest-.2*r.dense],
  vintage:[.4*r.dense-.32*r.chord-.13*r.legato,.4*r.pace-.24*r.dense],
  ether:[.32*(r.legato-.53),.29*r.pace-.25*r.dense],
  archipel:[.58*(r.pace-.5),.33*r.legato-.26*r.chord],
  pluie:[.32*h.open-.24*r.dense,.24*soft-.27*r.pedal],
  vestige:[.34*r.rest+.22*r.dense-.16*r.regular,.38*(r.pace-.4)],
  pulsar:[.68*(r.pace-.3),.24*r.legato-.21*r.dense],
  aurore:[.36*(r.pace-.32),.43*(h.open-.28)],
  balancier:[.3*h.tension+.24*r.pace-.17*r.dense,.32*space-.24*r.dense]
 };
 const family=["felt","dream","noir","ether","dream","cinema","archipel","pluie","pulsar","balancier","ether","vestige"];const [a,b]=rules[m.id.startsWith("pat")?family[Number(m.id.slice(3))]:m.id]??[0,0];
 const dark=['felt','noir','vestige'].includes(m.id);
 const hall=['vintage','cinema','noir'].includes(m.id);
 mem.result={
  brightness:Math.round(clamp(base.brightness+16*(h.light-.5)+9*(h.rise-.5)+(dark?-10*soft:9*r.accent)-6*h.tension,0,127)),
  reverb:Math.round(clamp(base.reverb+(hall?22:13)*space+10*h.open-18*r.dense-10*r.pedal,0,127)),
  shapeA:clamp(base.shapeA+a,.5,1.5),shapeB:clamp(base.shapeB+b,.5,1.5),
  presence:clamp(base.presence+.19*space-.28*r.dense-.09*r.chord+.08*soft),
  velocity:clamp(base.velocity+.13*(.5-r.force),.4,1.15)
 };
 return mem;
}
export function explain(m:Memory){
 const {base:b,result:r}=m;
 const s=m.mean??m.arp!;
 const feel=s.chord>.45?'Accords serrés':s.dense>.65?'Jeu dense':s.bass>.55?'Registre grave':s.legato>.88?'Jeu lié':s.pace>.6?'Phrasé ample':s.force<.4?'Toucher doux':'Jeu nuancé';
 const space=r.reverb-b.reverb,light=r.brightness-b.brightness;
 return feel+' · '+(Math.abs(space)>=Math.abs(light)&&space!==0?space>0?'résonance prolongée':'résonance réduite':light?light>0?'timbre éclairci':'timbre assombri':'articulation ajustée');
}
export function intention(id:string,m:Memory){
 const a=m.result.shapeA-m.base.shapeA,b=m.result.shapeB-m.base.shapeB;
 const choices:Record<string,[number,string,string]>={
  felt:[a,'Le feutre accompagne un toucher plus appuyé','Le feutre se réserve aux notes douces'],
  cinema:[a,'Le premier écho attend davantage','Le premier écho revient plus tôt'],
  dream:[b,'Seuls les accents forts scintillent','Les accents légers scintillent aussi'],
  noir:[b,'L’orgue monte plus lentement','L’orgue monte plus vite'],
  vintage:[a,'Les cordes attendent davantage','Les cordes entrent plus tôt'],
  ether:[a,'Le rebond tolère des notes plus longues','Le rebond se réserve au jeu très court'],
  archipel:[a,'L’arpège respire davantage','L’arpège accélère'],
  pluie:[a,'Les gouttes s’espacent','Les gouttes se rapprochent'],
  vestige:[a,'Le souvenir attend davantage','Le souvenir revient plus tôt'],
  pulsar:[a,'La pulsation ralentit','La pulsation accélère'],
  aurore:[b,'Les cordes suivent de plus grands intervalles','Les cordes privilégient les petits intervalles'],
  balancier:[a,'L’oscillation ralentit','L’oscillation accélère']
 };
 const choice=choices[id];
 return choice&&Math.abs(choice[0])>.035?choice[choice[0]>0?1:2]:explain(m);
}
