export const clampMix=(n:number)=>Math.round(Math.max(0,Math.min(1,n))*1000)/1000;
export const rotation=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const sector=(angle:number,count=12)=>(Math.round((angle+Math.PI/2)*count/(2*Math.PI))+count)%count;
export function waveform(samples:Float32Array,bins=480){
 let d='';
 for(let i=0;i<bins;i++){
  const start=Math.floor(i*samples.length/bins),end=Math.floor((i+1)*samples.length/bins);
  let min=0,max=0;
  for(let j=start;j<end;j++){min=Math.min(min,samples[j]);max=Math.max(max,samples[j]);}
  d+='M'+i+' '+(32-31*max).toFixed(2)+'V'+(32-31*min).toFixed(2);
 }
 return d;
}
