// Procedural piano string model, no external recordings or network.
export const SAMPLE_RATE=24000;
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export function pianoWave(note:number,velocity:number,seconds?:number):Float32Array{
 const f=440*2**((note-69)/12),v=clamp(velocity/127,0,1),duration=seconds??clamp(5.2-(note-48)*.055,2.1,6.2),length=Math.max(1,Math.floor(SAMPLE_RATE*duration)),data=new Float32Array(length);
 const stretch=.000055+Math.max(0,note-55)*.000005+Math.max(0,40-note)*.000009;
 const partials=Math.min(17,Math.floor(SAMPLE_RATE*.44/f));let seed=(note*7919+Math.round(velocity)*97)>>>0;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let h=1;h<=partials;h++){
  const hz=f*h*Math.sqrt(1+stretch*h*h),rolloff=Math.exp(-h*(.09+.22*(1-v))),hammer=Math.abs(Math.sin(h*Math.PI*.124))+.23;
  const amplitude=(h===1?.92:hammer*rolloff/Math.pow(h,1.08))*(h===2?.85:1);
  const decay=(.72+Math.max(0,note-48)*.021)*Math.pow(h,.62);
  const strings=note<42?1:note<58?2:3;
  for(let k=0;k<strings;k++){
   const cents=(k-(strings-1)/2)*(h===1?1.3:2.1),w=2*Math.PI*hz*2**(cents/1200)/SAMPLE_RATE;
   const co=Math.cos(w),si=Math.sin(w),phase=rand()*.16;let x=Math.cos(phase),y=Math.sin(phase),env=amplitude/strings;
   const damp=Math.exp(-decay*(.88+k*.12)/SAMPLE_RATE);
   const max=Math.min(length,Math.ceil(SAMPLE_RATE*9/(decay*(.88+k*.12))));
   for(let i=0;i<max;i++){data[i]+=y*env;const nx=x*co-y*si;y=y*co+x*si;x=nx;env*=damp;}
  }
 }
 // Small filtered hammer transient, plus a smooth attack and tail.
 let low=0,peak=0;for(let i=0;i<length;i++){const t=i/SAMPLE_RATE;const noise=rand()*2-1;low+=.18*(noise-low);
  const strike=(noise-low)*.055*v*Math.exp(-t*95);
  const attack=1-Math.exp(-t*(260+v*360)),tail=Math.min(1,(length-i)/(SAMPLE_RATE*.22));
  data[i]=(data[i]*attack+strike)*Math.max(0,tail);peak=Math.max(peak,Math.abs(data[i]));
 }
 const gain=.82/Math.max(.7,peak);for(let i=0;i<length;i++)data[i]*=gain;
 return data;
}
