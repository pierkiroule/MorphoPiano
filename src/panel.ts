export const tools={mix:'Morphing',record:'Enregistrement',air:'Atmosphère',edit:'Modifier cet O°',pedal:'Pédale',guide:'Geste à essayer',pins:'Favoris',studio:'Mes prises'};
export type Tool=keyof typeof tools;
export const layouts:Record<string,Tool[]>={
 Essentiel:['mix','record','edit','guide','pins','air','pedal'],
 Immersion:['mix','pins'],
 Exploration:['pins','mix','pedal','air','edit','guide','record'],
 Studio:['record','studio','mix','air']
};
export function panel(raw:any){
 const keys=Object.keys(tools) as Tool[];
 const valid=(v:unknown):v is Tool=>keys.includes(v as Tool);
 const order=Array.isArray(raw?.order)?raw.order.filter(valid):[];
 return {order:[...new Set<Tool>([...order,...keys])],
   show:Array.isArray(raw?.show)?raw.show.filter(valid) as Tool[]:layouts.Essentiel,
   wide:Array.isArray(raw?.wide)?raw.wide.filter(valid) as Tool[]:['mix','guide','pins'] as Tool[],
   pins:Array.isArray(raw?.pins)?raw.pins.filter((x:unknown)=>typeof x==='string') as string[]:[] as string[]};
}
export function toggle<T>(list:T[],item:T){return list.includes(item)?list.filter(x=>x!==item):[...list,item];}
