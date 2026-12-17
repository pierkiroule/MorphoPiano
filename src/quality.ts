export function inspectAudio(ch:Float32Array[]){
 const [l,r]=ch;
 let left=0,right=0,side=0,total=0;
 for(let i=0;i<l.length;i++){
   const a=l[i],b=r?.[i]??a;
   left=Math.max(left,Math.abs(a));right=Math.max(right,Math.abs(b));
   side+=(a-b)**2;total+=2*(a*a+b*b);
 }
 const width=Math.sqrt(side/Math.max(1e-12,total));
 const image=!r?'Mono':Math.min(left,right)<Math.max(left,right)*.01?'Canal manquant':width<.002?'Double mono':width<.075?'Stéréo étroite':width>.8?'Phase à vérifier':'Stéréo';
 return {left,right,width,image};
}
export function dbPeak(v:number){return v>0?(20*Math.log10(v)).toFixed(1)+' dBFS':'−∞'}
export function captureVolume(value:number,factor:number){
 return Math.round(value*Math.max(.2,Math.min(1,factor)));
}

// Restore headroom after the quieter hardware pass, without changing channel balance.
export function balanceCapture(pcm:{peak:number;channels:Float32Array[]}){
 if(pcm.peak<.001||pcm.peak>=.995)return;
 const gain=Math.min(3,.71/pcm.peak);
 for(const ch of pcm.channels)for(let i=0;i<ch.length;i++)ch[i]*=gain;
 pcm.peak*=gain;
}

export function verifyStereo(channels:Float32Array[]){
 const input=inspectAudio(channels);
 if(['Mono','Double mono','Canal manquant'].includes(input.image)){
  throw Error(input.image+' · capture interrompue. Vérifie que l’entrée audio sélectionnée est celle du piano USB et que ton appareil transmet deux canaux distincts. Essaie un ordinateur si nécessaire.');
 }
 return input;
}
