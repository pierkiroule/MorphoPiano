export type Pad={start:number;end:number;pitch:number;gain:number;tone:number;decay:number;reverse:boolean};
export type Kit={pads?:Pad[];cuts:number[];rows:number[];bpm:number};
type Audio=Pick<AudioBuffer,'sampleRate'|'length'|'numberOfChannels'|'getChannelData'>;
export const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(n,b));
export function buildKit(b:Audio,even=false):Kit{
 const n=b.length,sr=b.sampleRate,hop=Math.max(1,Math.round(sr*.005));
 const cuts=[0,n],a=b.getChannelData(0),r=b.getChannelData(b.numberOfChannels-1);
 if(!even){
   const peaks:{t:number;score:number}[]=[];
   let avg=0;
   for(let i=0;i<n;i+=hop){
     let power=0;
     for(let j=i;j<Math.min(n,i+hop);j++)power+=a[j]*a[j]+r[j]*r[j];
     const rms=Math.sqrt(power/hop);
     if(rms>avg*1.65+.005)peaks.push({t:Math.max(0,i-hop),score:rms-avg});
     avg=avg*.78+rms*.22;
   }
   for(const {t} of peaks.sort((x,y)=>y.score-x.score)){
     if(cuts.length===9)break;
     if(cuts.every(x=>Math.abs(x-t)>sr*.075))cuts.push(t);
   }
 }
 cuts.sort((x,y)=>x-y);
 while(cuts.length<9){
   let j=1;
   for(let i=2;i<cuts.length;i++)if(cuts[i]-cuts[i-1]>cuts[j]-cuts[j-1])j=i;
   cuts.splice(j,0,Math.floor((cuts[j]+cuts[j-1])/2));
 }
 let bpm=240*sr/n;
 while(bpm<75)bpm*=2;
 while(bpm>150)bpm/=2;
 return {cuts,rows:Array.from({length:8},(_,i)=>1<<(2*i)),bpm:Math.round(bpm*10)/10};
}
export function readKit(b:Audio,raw?:Kit):Kit{
 if(raw?.cuts?.length===9&&raw.cuts[0]===0&&raw.cuts[8]===b.length&&
 raw.cuts.every((v,i)=>Number.isInteger(v)&&(!i||v>raw.cuts[i-1]))&&
 raw.rows?.length===8&&raw.rows.every(v=>Number.isInteger(v)&&v>=0&&v<=65535)&&
 Number.isFinite(raw.bpm)&&raw.bpm>=50&&raw.bpm<=200)return raw.pads?{...raw,pads:raw.rows.map((_,i)=>padAt(raw,i))}:raw;
 return buildKit(b);
}
export function padAt(k:Kit,i:number):Pad{
 const a=k.cuts[i],b=k.cuts[i+1],p=k.pads?.[i];
 const val=(v:number|undefined,f:number,l:number,h:number)=>Number.isFinite(v)?clamp(v!,l,h):f;
 const start=Math.round(val(p?.start,a,a,b-1));
 return {start,end:Math.round(val(p?.end,b,start+1,b)),pitch:val(p?.pitch,0,-12,12),
 gain:val(p?.gain,100,0,150),tone:val(p?.tone,100,0,100),decay:val(p?.decay,100,0,100),reverse:p?.reverse===true};
}
export function editPad(k:Kit,i:number,patch:Partial<Pad>):Kit{
 const pads=k.rows.map((_,j)=>padAt(k,j));
 pads[i]={...pads[i],...patch};
 const next={...k,pads};
 pads[i]=padAt(next,i);
 return next;
}
// Identical sample processing for finger hits, sequencer and WAV bounce.
export function renderPad(b:Audio,k:Kit,i:number){
 const p=padAt(k,i),step=2**(p.pitch/12),rate=b.sampleRate;
 const n=Math.max(1,Math.min(Math.ceil((p.end-p.start)/step),Math.round(rate*240/k.bpm)));
 const fade=Math.max(1,Math.min(Math.floor(n/3),Math.round(rate*.003)));
 const alpha=p.tone===100?1:1-Math.exp(-2*Math.PI*180*100**(p.tone/100)/rate);
 const attenuation=Math.exp(-9*(1-p.decay/100)/n);
 return Array.from({length:b.numberOfChannels},(_,ch)=>{
   const src=b.getChannelData(ch),out=new Float32Array(n);
   let low=0,gain=p.gain/100;
   for(let j=0;j<n;j++){
     const x=clamp(p.reverse?p.end-1-j*step:p.start+j*step,p.start,p.end-1);
     const a=Math.floor(x),y=src[a]+(src[Math.min(a+1,p.end-1)]-src[a])*(x-a);
     low+=alpha*(y-low);
     out[j]=low*gain*Math.min(1,j/Math.max(1,fade*.25),(n-1-j)/fade);
     gain*=attenuation;
   }
   return out;
 });
}
export function renderBar(b:Audio,k:Kit){
 const rate=b.sampleRate,frames=Math.round(rate*240/k.bpm);
 const sounds=k.rows.map((m,i)=>m?renderPad(b,k,i):null);
 let peak=0;
 const channels=Array.from({length:b.numberOfChannels},(_,c)=>{
  const out=new Float32Array(frames);
  k.rows.forEach((mask,i)=>{
   const src=sounds[i]?.[c];if(!src)return;
   for(let step=0;step<16;step++)if(mask&(1<<step)){
    const at=Math.round(frames*step/16);
    for(let j=0;j<src.length;j++)out[(at+j)%frames]+=src[j];
   }
  });
  for(const x of out)peak=Math.max(peak,Math.abs(x));
  return out;
 });
 const gain=peak>.92?.92/peak:1;
 if(gain<1)for(const ch of channels)for(let i=0;i<frames;i++)ch[i]*=gain;
 return {channels,frames,rate,peak:peak*gain};
}
