import type {PCM} from './edition';
import type {LoopSet} from './looper';
import {isNote,mixTracks} from './looper.ts';

export function remaining(now:number,start:number,period:number){
 if(period<=0)return 0;
 return period-((now-start)%period+period)%period;
}
export function densityGain(density:number){
 return Math.max(.22,1-Math.max(0,density-2)*.115);
}
export function sections(ids:string[],get:(id:string)=>AudioBuffer|undefined,rate:number){
 let last=0;
 const parts=ids.map(id=>{
  if(!id){if(!last)throw Error('Commence par une boucle.');return {length:last}}
  const b=get(id);
  if(!b||b.sampleRate!==rate)throw Error('Boucle absente. Réimporte le fichier.');
  last=b.length;
  return {length:last,b};
 });
 const frames=parts.reduce((n,x)=>n+x.length,0);
 if(!frames||frames>rate*120||frames*6>39e6)throw Error('Séquence trop longue ou vide. Limite de deux minutes ou 39 Mo.');
 const channels=[new Float32Array(frames),new Float32Array(frames)];
 let pos=0,peak=0;
 for(const part of parts){
  if('b' in part&&part.b){
   const b=part.b;
   channels.forEach((ch,k)=>{
    const a=b.getChannelData(Math.min(k,b.numberOfChannels-1));
    for(let i=0;i<b.length;i++){
     const x=a[i]*Math.min(1,i/(rate*.002),(b.length-1-i)/(rate*.002));
     ch[pos+i]=x;peak=Math.max(peak,Math.abs(x));
    }
   });
  }
  pos+=part.length;
 }
 return {frames,channels,rate,peak};
}
export function hasPiano(s:LoopSet){
 return s.tracks.some((a,i)=>!s.muted[i]&&s.volume[i]>0&&a.some(isNote));
}
export function combine(s:LoopSet,rate:number,piano?:PCM){
 const drums=s.tracks.some((a,i)=>!s.muted[i]&&s.volume[i]>0&&a.some(x=>!isNote(x)));
 if(!piano)return mixTracks(s,rate);
 const frames=Math.round(s.period*rate);
 const channels=drums?mixTracks(s,rate).channels:[new Float32Array(frames),new Float32Array(frames)];
 const start=Math.round((.2+s.period)*piano.rate);
 if(start+Math.ceil(s.period*piano.rate)>piano.frames)throw Error('Capture incomplète.');
 let peak=0;
 channels.forEach((a,k)=>{
  const src=piano.channels[Math.min(k,piano.channels.length-1)];
  for(let i=0;i<frames;i++){
   const j=start+i*piano.rate/rate,idx=Math.floor(j),f=j-idx;
   const y=src[idx]*(1-f)+(src[idx+1]??src[idx])*f;
   a[i]+=y*Math.min(1,i/(rate*.002),(frames-i-1)/(rate*.002));
   peak=Math.max(peak,Math.abs(a[i]));
  }
 });
 if(peak>.92)for(const a of channels)for(let i=0;i<frames;i++)a[i]*=.92/peak;
 return {frames,channels,rate,peak:Math.min(.92,peak)};
}
