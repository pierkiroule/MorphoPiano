import {ccValue,YAMAHA_VOICES,type YamahaSettings,type PianoVoice} from './yamaha.ts';
export const COMMANDS=[
 {id:'echo',label:'Résonance',icon:'≈'},{id:'tressage',label:'Assise',icon:'⤨'},{id:'derive',label:'Couleur',icon:'↝'},
 {id:'octaves',label:'Octaves',icon:'8ᵛᵃ'},{id:'arpeges',label:'Ondulation',icon:'⋰'},{id:'harmonies',label:'Harmonies',icon:'≋'},
 {id:'reverb',label:'Réverb.',icon:'◌'},{id:'patine',label:'Feutré',icon:'◒'},{id:'texture',label:'Chorus',icon:'░'},
 {id:'initiative',label:'Continuité',icon:'✧'},{id:'retrait',label:'Retrait',icon:'◐'},{id:'surprise',label:'Nuance',icon:'↯'}
] as const;
export type Command=typeof COMMANDS[number]['id'];
export type Flags=Record<Command,boolean>;
export type Orizon={id:string;name:string;palette:number;density:number;bias:number[];defaults:Command[];description:string;yamaha:YamahaSettings};
export const ORIZONS:Orizon[]=[
 {id:'sillage',name:'Sillage',palette:0,density:.85,bias:[3,4,1,1],defaults:['echo','tressage','reverb','patine','initiative'],description:'Intime, ample et feutré',yamaha:{voice:'bosendorfer',volume:87,pan:74,expression:112,reverb:53,chorus:0,brightness:45}},
 {id:'tresse',name:'Tresse',palette:2,density:1.28,bias:[1,6,2,.4],defaults:['tressage','derive','harmonies','reverb','initiative'],description:'Assise harmonique lumineuse',yamaha:{voice:'cfx',volume:94,pan:77,expression:115,reverb:34,chorus:0,brightness:64}},
 {id:'ressac',name:'Ressac',palette:1,density:1,bias:[4,2,2,2],defaults:['echo','tressage','arpeges','reverb','texture','retrait'],description:'Velouté, ondulant et électrique',yamaha:{voice:'stage',volume:91,pan:79,expression:111,reverb:48,chorus:45,brightness:54}},
 {id:'eclipse',name:'Éclipse',palette:3,density:.60,bias:[2,1,3,5],defaults:['echo','derive','patine','reverb','retrait','surprise'],description:'Cristallin, rare et suspendu',yamaha:{voice:'dx',volume:81,pan:82,expression:104,reverb:72,chorus:24,brightness:52}},
 {id:'elan',name:'Élan',palette:4,density:1.32,bias:[2,5,4,.5],defaults:['tressage','derive','arpeges','reverb','initiative'],description:'Pulsation douce et régulière',yamaha:{voice:'pop',volume:93,pan:74,expression:115,reverb:26,chorus:15,brightness:72}}
];
export type Config={slots:Command[];flags:Flags;palette:number;yamaha:YamahaSettings};
export function defaultConfig(o:Orizon):Config{return {slots:COMMANDS.map(c=>c.id),flags:Object.fromEntries(COMMANDS.map(c=>[c.id,o.defaults.includes(c.id)])) as Flags,palette:o.palette,yamaha:{...o.yamaha}};}
export function normalizeConfig(o:Orizon,raw:unknown):Config{
 const base=defaultConfig(o);if(!raw||typeof raw!=='object')return base;const x=raw as Partial<Config>;
 if(Array.isArray(x.slots)&&x.slots.length===12&&new Set(x.slots).size===12&&x.slots.every(id=>COMMANDS.some(c=>c.id===id)))base.slots=[...x.slots];
 for(const c of COMMANDS)if(typeof x.flags?.[c.id]==='boolean')base.flags[c.id]=x.flags[c.id];
 if(Number.isInteger(x.palette)&&x.palette!>=0&&x.palette!<5)base.palette=x.palette!;
 if(x.yamaha&&typeof x.yamaha==='object'){const y=x.yamaha;const pianoIds=['cfx','bosendorfer','pop','stage','dx'];if(pianoIds.includes(y.voice))base.yamaha.voice=y.voice;for(const k of ['volume','pan','expression','reverb','chorus','brightness'] as const)if(typeof y[k]==='number'&&Number.isFinite(y[k]))base.yamaha[k]=ccValue(y[k]);}
 return base;
}
export function moveCommand(slots:Command[],index:number,id:Command):Command[]{const result=[...slots],other=result.indexOf(id);if(other>=0&&index>=0&&index<12)[result[index],result[other]]=[result[other],result[index]];return result;}
