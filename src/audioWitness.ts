// Optional real audio analysis, strictly silent: no audio monitoring or recording.
export class AudioWitness{
 private context:AudioContext|null=null;private stream:MediaStream|null=null;private analyser:AnalyserNode|null=null;private source:MediaStreamAudioSourceNode|null=null;private generation=0;private buffer=new Float32Array(1024);
 async devices(){if(!navigator.mediaDevices?.enumerateDevices)throw Error('Capture audio indisponible sur ce navigateur.');return (await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default'&&d.deviceId!=='communications');}
 async start(id:string){if(!id)throw Error('Sélectionne une entrée audio explicite.');await this.stop();const g=++this.generation;
  const c=new AudioContext({latencyHint:'interactive'});this.context=c;
  try{await c.resume();const stream=await navigator.mediaDevices.getUserMedia({video:false,audio:{deviceId:{exact:id},echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:{ideal:2}}});
   if(g!==this.generation){stream.getTracks().forEach(t=>t.stop());return false;}this.stream=stream;
   const track=stream.getAudioTracks()[0];if(track?.getSettings().deviceId&&track.getSettings().deviceId!==id)throw Error('Le périphérique ouvert ne correspond pas au choix.');
   this.source=c.createMediaStreamSource(stream);this.analyser=c.createAnalyser();this.analyser.fftSize=1024;
   // Analyser is connected to a zero-gain sink, never to an audible output.
   const mute=c.createGain();mute.gain.value=0;this.source.connect(this.analyser).connect(mute).connect(c.destination);return true;
  }catch(e){if(g===this.generation)await this.stop();throw e;}
 }
 level(){if(!this.analyser||!this.stream?.getAudioTracks().some(t=>t.readyState==='live'))return 0;this.analyser.getFloatTimeDomainData(this.buffer);let sum=0;for(const x of this.buffer)sum+=x*x;return Math.min(1,Math.sqrt(sum/this.buffer.length)*8);}
 async stop(){this.generation++;this.source?.disconnect();this.analyser?.disconnect();this.source=null;this.analyser=null;this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;const c=this.context;this.context=null;if(c)await c.close().catch(()=>{});}
}
