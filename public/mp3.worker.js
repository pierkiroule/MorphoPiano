/* SPDX-License-Identifier: LGPL-3.0-only
 * Worker adapter for the unmodified @breezystack/lamejs 1.2.7 module.
 */
import {Mp3Encoder} from './vendor/lamejs.js';
self.onmessage=e=>{try{
 const {rate,channels}=e.data,n=channels.length;if(![1,2].includes(n)||![32000,44100,48000].includes(rate))throw Error('Fréquence MP3 non prise en charge : conserve le WAV original.');
 const encoder=new Mp3Encoder(n,rate,320),out=[];const samples=channels[0].length;
 const pcm=(a,start,end)=>{const b=new Int16Array(end-start);for(let i=start;i<end;i++){const x=Math.max(-1,Math.min(1,a[i]||0));b[i-start]=Math.round(x*(x<0?32768:32767));}return b;};
 for(let i=0;i<samples;i+=1152){const end=Math.min(samples,i+1152),left=pcm(channels[0],i,end);const data=n===2?encoder.encodeBuffer(left,pcm(channels[1],i,end)):encoder.encodeBuffer(left);if(data.length)out.push(new Uint8Array(data));if(i%115200===0)self.postMessage({progress:i/samples});}
 const last=encoder.flush();if(last.length)out.push(new Uint8Array(last));self.postMessage({blob:new Blob(out,{type:'audio/mpeg'})});
 }catch(error){self.postMessage({error:String(error)});}};
