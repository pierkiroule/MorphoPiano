export const COMMANDS=[
 {id:'echo',label:'Écho',icon:'≈'},{id:'tressage',label:'Tressage',icon:'⤨'},{id:'derive',label:'Dérive',icon:'↝'},
 {id:'octaves',label:'Octaves',icon:'8ᵛᵃ'},{id:'arpeges',label:'Arpèges',icon:'⋰'},{id:'harmonies',label:'Harmonies',icon:'≋'},
 {id:'reverb',label:'Réverb.',icon:'◌'},{id:'patine',label:'Patine',icon:'◒'},{id:'texture',label:'Texture',icon:'░'},
 {id:'initiative',label:'Initiative',icon:'✧'},{id:'retrait',label:'Retrait',icon:'◐'},{id:'surprise',label:'Surprise',icon:'↯'}
] as const;
export type Command=typeof COMMANDS[number]['id'];
export type Flags=Record<Command,boolean>;
export type Orizon={id:string;name:string;palette:number;density:number;bias:number[];defaults:Command[]};
export const ORIZONS:Orizon[]=[
 {id:'sillage',name:'Sillage',palette:0,density:.85,bias:[3,4,1,1],defaults:['echo','tressage','reverb','patine','initiative']},
 {id:'tresse',name:'Tresse',palette:2,density:1.28,bias:[1,6,2,.4],defaults:['tressage','derive','harmonies','reverb','initiative']},
 {id:'ressac',name:'Ressac',palette:1,density:1,bias:[4,2,2,2],defaults:['echo','tressage','arpeges','reverb','texture','retrait']},
 {id:'eclipse',name:'Éclipse',palette:3,density:.60,bias:[2,1,3,5],defaults:['echo','derive','patine','retrait','surprise']}
];
export type Config={slots:Command[];flags:Flags;palette:number};
export function defaultConfig(o:Orizon):Config{return {slots:COMMANDS.map(c=>c.id),flags:Object.fromEntries(COMMANDS.map(c=>[c.id,o.defaults.includes(c.id)])) as Flags,palette:o.palette};}
export function normalizeConfig(o:Orizon,raw:unknown):Config{
 const base=defaultConfig(o);if(!raw||typeof raw!=='object')return base;const x=raw as Partial<Config>;
 if(Array.isArray(x.slots)&&x.slots.length===12&&new Set(x.slots).size===12&&x.slots.every(id=>COMMANDS.some(c=>c.id===id)))base.slots=[...x.slots];
 for(const c of COMMANDS)if(typeof x.flags?.[c.id]==='boolean')base.flags[c.id]=x.flags[c.id];
 if(Number.isInteger(x.palette)&&x.palette!>=0&&x.palette!<5)base.palette=x.palette!;
 return base;
}
export function moveCommand(slots:Command[],index:number,id:Command):Command[]{const result=[...slots],other=result.indexOf(id);if(other>=0&&index>=0&&index<12)[result[index],result[other]]=[result[other],result[index]];return result;}
