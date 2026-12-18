import {captureEdition,discoverInputs} from './edition';
import {choosePianoAudio} from './usbPiano';
import {isolatedCapture} from './air';
import {PianoLayers,type LoopSet} from './looper';
import {delay} from './transport';
import {balanceCapture} from './quality';
export async function captureLoop(s:LoopSet,send:(d:number[])=>unknown,signal:AbortSignal){
 const inputs=await discoverInputs(true);
 let id='';
 try{id=localStorage.getItem('po-usb-input')??''}catch{}
 const device=inputs.find(x=>x.deviceId===id&&x.label)??choosePianoAudio(inputs);
 if(!device)throw Error('Sélectionne l’entrée du piano USB dans le Studio.');
 signal.throwIfAborted();
 return isolatedCapture(async()=>{
  const pcm=await captureEdition(device.deviceId,async()=>{
   const p=new PianoLayers(send);
   const now=()=>performance.now()/1000;
   s.origin=now();s.running=true;
   // Let held notes and release tails settle during the first pass.
   [0,1,2].forEach(i=>p.add(s,i,s.origin));
   p.tick(s,s.origin);
   const timer=setInterval(()=>p.tick(s,now()),5);
   try{await delay(s.period*2000,signal)}
   finally{clearInterval(timer);p.stop();s.running=false}
  },signal,400);
  if(pcm.peak>=.995)throw Error('Capture saturée. Réduis le niveau des pistes piano.');
  balanceCapture(pcm);
  return pcm;
 });
}
