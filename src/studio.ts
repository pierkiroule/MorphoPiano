import {inspectAudio} from './quality.ts';
import type {PCM} from './edition';
import {stereoField,measure,MASTER_PRESETS,type MasterSettings} from './mastering.ts';
export const modes:Record<string,string>={
 Naturel:'Équilibre discret, nuances préservées',
 Intime:'Piano proche, image resserrée',
 Velours:'Graves chaleureux, aigus adoucis',
 Horizon:'Scène large, résonance ample',
 Cristal:'Attaques claires, médium allégé',
 Présence:'Jeu dense et lisible à faible volume'
};
export type Recipe={mode:string;amount:number;settings:MasterSettings};
export function automatic(raw:PCM,mode:string,amount=80):Recipe{
 const s={...MASTER_PRESETS[mode]};const {rms,peak}=measure(raw.channels);
 const crest=20*Math.log10(Math.max(1,peak/Math.max(1e-8,rms)));
 s.dynamics=Math.min(60,Math.max(0,Math.round(s.dynamics+(crest-16)*1.3)));
 const image=(raw.input??inspectAudio(raw.channels)).image;
 if(raw.channels.length===1)s.width=100;
 else if(image==='Phase à vérifier')s.width=Math.min(100,s.width);
 else if(image==='Stéréo étroite'&&mode!=='Intime')s.width=Math.min(135,s.width+12);
 if(mode==='Horizon')s.space=image==='Double mono'||image==='Mono'?22:16;
 return {mode,amount,settings:s};
}
export function effective(r:Recipe,rawLevel:number):MasterSettings{
 const a=r.amount/100,s=r.settings;
 return {warmth:a*s.warmth,air:a*s.air,space:a*s.space,width:100+a*(s.width-100),dynamics:a*s.dynamics,level:rawLevel+a*(s.level-rawLevel)};
}
export function level(raw:PCM){return 20*Math.log10(Math.max(1e-8,measure(raw.channels).rms));}
export async function archive(key:string,raw?:PCM|null):Promise<PCM|undefined>{
 const db=await new Promise<IDBDatabase>((ok,fail)=>{const r=indexedDB.open('pianorizon-audio-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('audio');r.onerror=()=>fail(r.error);r.onsuccess=()=>ok(r.result);});
 try{return await new Promise<PCM|undefined>((ok,fail)=>{
 const tx=db.transaction('audio',raw===undefined?'readonly':'readwrite'),s=tx.objectStore('audio');
 const req=raw===undefined?s.get(key):raw===null?s.delete(key):s.put(raw,key);
 tx.oncomplete=()=>ok(raw===undefined?req.result as PCM:undefined);tx.onabort=()=>fail(tx.error);
 });}finally{db.close();}
}
export type Listen={settings:MasterSettings;dry:boolean;loop:boolean;from:number;to:number;rawLevel:number};
export async function audition(raw:PCM,params:{current:Listen},signal:AbortSignal,progress:(ms:number)=>void){
 const c=new AudioContext({sampleRate:raw.rate});let timer=0;
 try{
 await c.resume();signal.throwIfAborted();
 const n=raw.channels.length,b=c.createBuffer(n,raw.frames,raw.rate),src=c.createBufferSource();
 raw.channels.forEach((v,i)=>b.getChannelData(i).set(v));src.buffer=b;
 const original=c.createGain(),fx=c.createGain(),out=c.createGain();out.gain.value=.55;
 src.connect(original).connect(out);fx.connect(out);const guard=c.createDynamicsCompressor();
 guard.threshold.value=-4;guard.knee.value=2;guard.ratio.value=18;guard.attack.value=.001;guard.release.value=.15;
 out.connect(guard).connect(c.destination);
 const low=c.createBiquadFilter(),warm=c.createBiquadFilter(),air=c.createBiquadFilter();
 low.type='highpass';low.frequency.value=25;low.Q.value=.707;
 warm.type='lowshelf';warm.frequency.value=240;air.type='highshelf';air.frequency.value=3500;
 src.connect(low).connect(warm).connect(air);
 const comp=c.createDynamicsCompressor(),dry=c.createGain(),wet=c.createGain(),room=c.createConvolver();
 comp.attack.value=.035;comp.release.value=.28;comp.knee.value=24;
 const impulse=c.createBuffer(2,Math.round(c.sampleRate*1.6),c.sampleRate);let seed=17;
 for(let k=0;k<2;k++){const a=impulse.getChannelData(k);for(let i=0;i<a.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const t=i/a.length;a[i]=(seed/2147483648-1)*Math.pow(1-t,4)*(1-Math.exp(-t*100));}}
 room.buffer=impulse;air.connect(room).connect(wet).connect(comp);air.connect(dry).connect(comp);
 const side=n===1?stereoField(c,air,comp):null;
 const matrix:GainNode[]=[];
 if(n===2||side){const split=c.createChannelSplitter(2),join=c.createChannelMerger(2);comp.connect(split);
 for(let i=0;i<4;i++){const g=c.createGain();matrix.push(g);split.connect(g,i>>1);g.connect(join,0,i%2);}join.connect(fx);}
 else comp.connect(fx);
 let previous:Listen|undefined;
 function apply(){
 const p=params.current;if(previous===p)return;
 const s=p.settings;
 const set=(param:AudioParam,v:number)=>{if(!previous)param.value=v;else param.setTargetAtTime(v,c.currentTime,.015);};
 if(side)set(side.gain,s.spatial?1:0);
 set(warm.gain,s.warmth);set(air.gain,s.air);set(comp.threshold,-16-s.dynamics*.18);set(comp.ratio,1+s.dynamics*.035);
 set(dry.gain,1-s.space/200);set(wet.gain,s.space/100);
 matrix.forEach((g,i)=>set(g.gain,(1+(i===0||i===3?1:-1)*s.width/100)/2));
 set(original.gain,p.dry?1:0);set(fx.gain,p.dry?0:Math.min(4,Math.pow(10,(s.level-p.rawLevel)/20),1.2/raw.peak));
 src.loop=p.loop;src.loopStart=p.from;src.loopEnd=p.to;previous=p;
 }
 apply();const initial=params.current,start=c.currentTime,offset=initial.loop?initial.from:0;
 await new Promise<void>((ok,fail)=>{
 const abort=()=>{try{src.stop();}catch{}fail(new DOMException('Interrompu','AbortError'));};
 src.onended=()=>{signal.removeEventListener('abort',abort);ok();};signal.addEventListener('abort',abort,{once:true});
 src.start(0,offset);timer=window.setInterval(()=>{apply();const t=c.currentTime-start;progress(1000*(initial.loop?offset+t%(initial.to-offset):t));},35);
 });
 }finally{clearInterval(timer);await c.close();}
}
