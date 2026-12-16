import {MORPHS,normalizeMorph,type Morph,type Voice} from './morph.ts';
export const BASES=[
 {name:'Timbres',hint:'Deux voix natives, une matière nouvelle.',color:'#d7b793'},
 {name:'Toucher',hint:'Douceur de la réponse à la vélocité.',color:'#d7b793'},
 {name:'Octaves',hint:'Un reflet de la note à l’octave.',color:'#c6b8eb'},
 {name:'Harmoniques',hint:'Une quinte discrète, dérivée de ta note.',color:'#c6b8eb'},
 {name:'Échos',hint:'Deux retours décroissants de la note.',color:'#9fbfd2'},
 {name:'Résonance',hint:'Profondeur de la réverbération native.',color:'#9fbfd2'},
 {name:'Souffle',hint:'Nappe de cordes, sous le piano.',color:'#b2c4ae'},
 {name:'Attaque',hint:'Enveloppe de l’aperçu tactile uniquement.',color:'#b2c4ae'},
 {name:'Patine',hint:'Chorus du moteur natif.',color:'#d4b8aa'},
 {name:'Dérive',hint:'Panoramique évolutif au fil des notes.',color:'#d4b8aa'},
 {name:'Espace',hint:'Position du paysage dans la stéréo.',color:'#c5ceda'},
 {name:'Brillance',hint:'Coloration du timbre par contrôle MIDI.',color:'#c5ceda'}
] as const;
export type Recipe={levels:number[];voice:Voice;voice2:Voice;low:boolean;left:boolean;dark:boolean;delay:number};
export const initialRecipe:Recipe={levels:[0,0,0,0,0,0,0,0,0,0,0,0],voice:'cfx',voice2:'bosendorfer',low:false,left:false,dark:true,delay:.35};
export function compose(r:Recipe):Morph{
 const l=Array.from({length:12},(_,i)=>Math.min(1,Math.max(0,Number.isFinite(r.levels[i])?r.levels[i]/100:0)));
 const active=BASES.filter((_,i)=>l[i]>0).map(x=>x.name);
 const m:Morph={...MORPHS[0],name:'Nouvel Orizon',description:active.join(' · ')||'Piano pur',voice:r.voice,brightness:Math.round(64+(r.dark?-1:1)*l[11]*63),reverb:Math.round(l[5]*115),chorus:Math.round(l[8]*100),attack:.003+l[7]*.16,release:.24,velocity:1-l[1]*.6,delay:l[4]>0?r.delay:0,echo:l[4]*.45,octave:l[2]*.32*(r.low?-1:1),strings:l[6]*.4,warmth:0,harmony:l[3]*.22,pan:l[10]*(r.left?-1:1),drift:l[9]};
 if(l[0]>0&&r.voice2!==r.voice){m.voice2=r.voice2;m.fusion=.15+l[0]*.7;}
 const signatures=[l[1]+l[11],l[4]+l[9],l[2]+l[3],l[5]+l[7],l[0]+l[8],l[6]+l[10]].map((v,i)=>({v,i})).sort((a,b)=>b.v-a.v);
 m.family=signatures[0].i;m.family2=signatures[1].i;m.visualBlend=signatures[0].v+signatures[1].v>0?signatures[1].v/(signatures[0].v+signatures[1].v):0;
 return normalizeMorph(MORPHS[0],m);
}
