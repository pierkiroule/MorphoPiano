export const gestures:Record<string,[string,string]>={
  felt:['Seuil du feutre','Progressivité du toucher'],
  cinema:['Distance des échos','Force du second écho'],
  dream:['Retard du scintillement','Seuil de l’accent'],
  noir:['Attente de la basse','Durée de sa montée'],
  vintage:['Attente de la nappe','Durée du crescendo'],
  ether:['Tolérance du staccato','Durée de l’éclat'],
  archipel:['Intervalle entre les notes','Tenue de chaque note'],
  pluie:['Espacement des gouttes','Durée des gouttes'],
  vestige:['Silence avant la réponse','Étirement du motif'],
  pulsar:['Intervalle entre les pulsations','Durée de la pulsation'],
  aurore:['Temps pour lier deux notes','Écart mélodique admis'],
  balancier:['Intervalle du trémolo','Nombre de frappes']
};

import type {Morph} from './morph.ts';

// The last two numbers specify the direction and depth of the paired gesture.
const character:Record<string,[string,string,string,number,number]>={
  felt:['Feutre','Pianissimo','Jeu appuyé',1,-.55],
  cinema:['Échos','Proches','Lointains',1,-.7],
  dream:['Scintillement','Rare','Fréquent',-1,-1],
  noir:['Basse','Franche','Progressive',1,1],
  vintage:['Cordes','Immédiates','Suspendues',1,1],
  ether:['Reflet','Furtif','Persistant',1,1],
  archipel:['Arpège','Paisible','Vif',-1,-.45],
  pluie:['Pluie','Goutte à goutte','Averse',-1,-.65],
  vestige:['Réponse','Vive','Rêveuse',1,.8],
  pulsar:['Battement','Lent','Rapide',-1,-.65],
  aurore:['Octaves','Sélectives','Généreuses',1,1],
  balancier:['Trémolo','Calme','Fébrile',-1,.8]
};
type Control={key:'brightness'|'reverb'|'shapeA'|'fusion';title:string;left:string;right:string;value:number;max:number};
export function controls(m:Morph):Control[]{
  const result:Control[]=[
    {key:'brightness',title:'Toucher',left:'Doux',right:'Éclatant',value:m.brightness,max:127},
    {key:'reverb',title:'Espace',left:'Intime',right:'Immense',value:m.reverb,max:127}
  ];
  if(m.color&&character[m.id]){
    const [title,left,right,sign]=character[m.id];
    result.push({key:'shapeA',title,left,right,value:Math.round(50+100*sign*((m.shapeA??1)-1)),max:100});
  }else if(m.voice2){
    result.push({key:'fusion',title:'Équilibre',left:'Premier son',right:'Second son',value:Math.round(100*(m.fusion??.5)-15),max:70});
  }
  return result;
}

// Keep the original secondary values across drags, even when a limit is reached.
const anchors=new WeakMap<Morph,Morph>();
const limit=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function adjust(m:Morph,key:Control['key'],value:number):Morph{
  const base=anchors.get(m)??m;
  const next={...m};
  if(key==='brightness'){
    next.brightness=value;
    next.velocity=limit(base.velocity+(value-base.brightness)*.0025,.4,1.15);
  }else if(key==='reverb'){
    next.reverb=value;
    next.chorus=limit(base.chorus+Math.round((value-base.reverb)*.22),0,127);
  }else if(key==='fusion'){
    next.fusion=(15+value)/100;
  }else{
    const [,,,sign,depth]=character[m.id];
    next.shapeA=1+sign*(value-50)/100;
    next.shapeB=limit((base.shapeB??1)+(next.shapeA-(base.shapeA??1))*sign*depth,.5,1.5);
  }
  anchors.set(next,base);
  return next;
}
