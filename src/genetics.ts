import {CATALOG as MORPHS,normalizeMorph,type Morph,type Voice} from './morph.ts';
const traits=['brightness','reverb','chorus','attack','release','velocity','delay','echo','octave','strings','warmth'] as const;
export function cross(a:Morph,b:Morph,weight=.5,variation=.12,random=Math.random):Morph{
 const w=Math.min(.85,Math.max(.15,Number.isFinite(weight)?weight:.5)),v=Math.min(.3,Math.max(0,Number.isFinite(variation)?variation:0));
 const out:Morph={...a,name:'Nouvel Orizon',description:'Fusion · '+a.name+' × '+b.name};
 for(const k of traits){const x=a[k]*(1-w)+b[k]*w;out[k]=x+(random()-.5)*2*v*Math.max(Math.abs(a[k]-b[k]),Math.abs(x)*.25);}
 for(const k of ['harmony','pan','drift'] as const)out[k]=(a[k]??0)*(1-w)+(b[k]??0)*w;
 const weights=new Map<Voice,number>();function add(m:Morph,total:number){const q=m.voice2?(m.fusion??.5):0;weights.set(m.voice,(weights.get(m.voice)??0)+total*(1-q));if(m.voice2)weights.set(m.voice2,(weights.get(m.voice2)??0)+total*q);}
 add(a,1-w);add(b,w);const ranked=[...weights].sort((x,y)=>y[1]-x[1]);out.voice=ranked[0][0];delete out.voice2;delete out.fusion;
 if(ranked.length>1){out.voice2=ranked[1][0];out.fusion=ranked[1][1]/(ranked[0][1]+ranked[1][1]);}
 const family=(m:Morph)=>m.family??Math.max(0,MORPHS.findIndex(x=>x.id===m.id));
 out.family=family(a);out.family2=family(b);out.visualBlend=w;
 return normalizeMorph(MORPHS.find(x=>x.id===a.id)??MORPHS[0],out);
}

