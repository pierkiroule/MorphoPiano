export const MAX_AIR=2;
export function airVolume(value?:number){
 return Number.isFinite(value)?Math.min(MAX_AIR,Math.max(0,value!)):.48;
}
// Linear up to 0.8, then softly round the peaks of layered sounds.
export function airCeiling(x:number){
 const a=Math.abs(x);
 return a<=.8?x:Math.sign(x)*(.8+.18*Math.tanh((a-.8)/.18));
}
