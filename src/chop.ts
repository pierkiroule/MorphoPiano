export type Kit={cuts:number[];rows:number[];bpm:number};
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
 Number.isFinite(raw.bpm)&&raw.bpm>=50&&raw.bpm<=200)return raw;
 return buildKit(b);
}
export function bounds(k:Kit,i:number,rate:number){
 const start=k.cuts[i],len=Math.min(k.cuts[i+1]-start,Math.round(rate*240/k.bpm));
 return {start,len,fade:Math.max(1,Math.min(Math.floor(len/3),Math.round(rate*.003)))};
}
export function renderBar(b:Audio,k:Kit){
 const rate=b.sampleRate,frames=Math.round(rate*240/k.bpm);
 let peak=0;
 const channels=Array.from({length:b.numberOfChannels},(_,c)=>{
  const src=b.getChannelData(c),out=new Float32Array(frames);
  k.rows.forEach((mask,i)=>{
   const {start,len,fade}=bounds(k,i,rate);
   for(let step=0;step<16;step++)if(mask&(1<<step)){
    const at=Math.round(frames*step/16);
    for(let j=0;j<len;j++)out[(at+j)%frames]+=src[start+j]*Math.min(1,j/Math.max(1,fade*.25),(len-1-j)/fade);
   }
  });
  for(const x of out)peak=Math.max(peak,Math.abs(x));
  return out;
 });
 const gain=peak>.92?.92/peak:1;
 if(gain<1)for(const ch of channels)for(let i=0;i<frames;i++)ch[i]*=gain;
 return {channels,frames,rate,peak:peak*gain};
}
