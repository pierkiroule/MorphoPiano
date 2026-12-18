export type Hit={time:number,n:number,v:number,ch:number};
export function readMidi(bytes:Uint8Array){
 const fail=():never=>{throw Error('MIDI illisible ou non pris en charge. Choisis un fichier piano de type 0 ou 1.')};
 let pos=0,end=bytes.length;
 const next=()=>pos<end?bytes[pos++]:fail();
 const word=()=>next()*256+next(),long=()=>word()*65536+word();
 function variable(){
  let v=0;
  for(let i=0;i<4;i++){const b=next();v=v*128+(b&127);if(b<128)return v}
  return fail();
 }
 if(end>4194304||long()!==0x4d546864||long()!==6||word()>1)fail();
 const tracks=word(),division=word();
 if(!division||division>=32768||tracks>128)fail();
 const events:Hit[]=[];
 for(let i=0;i<tracks;i++){
  end=bytes.length;
  if(long()!==0x4d54726b)fail();
  const length=long();end=pos+length;if(end>bytes.length)fail();
  let time=0,status=0;
  while(pos<end){
   time+=variable();
   if(bytes[pos]>=128)status=next();
   if(status===255||status===240||status===247){
    const type=status===255?next():-1,len=variable();
    if(type===81&&len===3)events.push({time,n:-2,v:next()*65536+word(),ch:0});
    else pos+=len;
    if(pos>end)fail();
    status=0;continue;
   }
   if(status<128||status>=240)fail();
   const op=status>>4,ch=status&15,n=next(),v=op===12||op===13?0:next();
   if(n>127||v>127)fail();
   if(ch===9)continue;
   if(op===11&&n===64)events.push({time,n:-1,v,ch});
   if((op===8||op===9)&&n>=21&&n<=108)events.push({time,n,v:op===8?0:v,ch});
   if(events.length>100000)fail();
  }
 }
 let bpmUs=500000,tick=0,ms=0,start=-1,count=0,prev=-10;
 const hits:Hit[]=[];
 for(const e of events.sort((a,b)=>a.time-b.time)){
  ms+=(e.time-tick)*bpmUs/(1000*division);tick=e.time;
  if(e.n===-2){if(!e.v)fail();bpmUs=e.v;continue}
  if(e.n>=0&&e.v){
   if(start<0)start=ms;
   count=ms-prev<1?count+1:1;prev=ms;if(count>96)fail();
  }
  hits.push({...e,time:ms});
 }
 if(start<0)throw Error('Aucune note de piano dans ce fichier.');
 for(const h of hits)h.time=Math.max(0,h.time-start);
 if(hits.at(-1)!.time>1800000)throw Error('Choisis un morceau de 30 minutes maximum.');
 return hits;
}
