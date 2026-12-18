import type {Morph} from './morph.ts';
const bound=(v:number)=>Math.max(.7,Math.min(1.22,v));
// CC7 is independent of note velocity. Only change the coloured layers.
export function balanceFactor(m:Morph,mix:number,trim=1){
 const softness=Math.max(0,1-m.velocity);
 const factory=m.color?Math.min(1.2,1+.55*softness):1;
 const x=Math.min(1,Math.max(0,mix));
 return 1+(bound(factory*trim)-1)*x*x*(3-2*x);
}
export function balanceKey(m:Morph){
 return [m.id,m.voice,m.voice2??'',m.color??''].join('/');
}
export function measuredTrim(dry:number,wet:number,peak:number){
 if(![dry,wet,peak].every(Number.isFinite)||Math.min(dry,wet)<.0002||peak>=.985)
  throw Error('Mesure trop faible ou saturée. Aucun réglage modifié.');
 // Partial correction for unknown instrument MIDI volume curves.
 return bound(Math.min(Math.pow(dry/wet,.55),.91/peak));
}
export function rms(channels:Float32Array[]){
 let energy=0,count=0;
 for(const ch of channels)for(const v of ch){energy+=v*v;count++}
 return Math.sqrt(energy/count);
}
