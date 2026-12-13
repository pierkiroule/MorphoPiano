export type MidiCallbacks={message:(data:Uint8Array)=>void;status:(message:string)=>void;lost:()=>void};
export class PianoMidi{
 access:MIDIAccess|null=null;input:MIDIInput|null=null;output:MIDIOutput|null=null;channel=2;busy=false;
 private active=new Map<number,ReturnType<typeof setTimeout>>();
 private recent=new Map<string,number>();private generation=0;private callbacks:MidiCallbacks;
 constructor(callbacks:MidiCallbacks){this.callbacks=callbacks;}
 async scan(){
  if(!window.isSecureContext||!navigator.requestMIDIAccess)throw Error('Ouvre Pianorizon dans Chrome ou Edge, sur HTTPS.');
  if(this.access)return this.ports();
  if(this.busy)throw Error('Connexion MIDI déjà en cours.');
  this.busy=true;const g=this.generation;
  try{const a=await navigator.requestMIDIAccess({sysex:false});if(g!==this.generation)throw Error('Connexion annulée.');
   this.access=a;a.onstatechange=()=>{if(this.input?.state==='disconnected'||this.output?.state==='disconnected'){void this.disconnect();this.callbacks.lost();}this.callbacks.status('Ports MIDI actualisés.');};
   return this.ports();
  }catch(e){if(/platform dependent initialization failed/i.test(String(e)))throw Error('Service MIDI indisponible. Ferme les autres applications MIDI, redémarre Chrome et rebranche le piano.');throw e;}
  finally{this.busy=false;}
 }
 ports(){return {inputs:[...(this.access?.inputs.values()??[])].filter(p=>p.state==='connected'),outputs:[...(this.access?.outputs.values()??[])].filter(p=>p.state==='connected')};}
 async bind(inId:string,outId:string,channel=2){
  if(this.busy)throw Error('Connexion en cours.');
  this.busy=true;const g=++this.generation;
  try{await this.release();if(g!==this.generation)throw Error('Connexion annulée.');
   const i=this.access?.inputs.get(inId),o=this.access?.outputs.get(outId);if(!i||!o)throw Error('Choisis une entrée et une sortie MIDI.');
   await i.open();if(g!==this.generation){await i.close();throw Error('Connexion annulée.');}this.input=i;
   await o.open();if(g!==this.generation){await o.close();throw Error('Connexion annulée.');}this.output=o;this.channel=channel;
   i.onmidimessage=e=>{const d=e.data;if(!d?.length||d[0]>=240)return;const now=performance.now(),k=Array.from(d).join(',');if((this.recent.get(k)??-Infinity)>now-120)return;this.callbacks.message(d);};
  }catch(e){await this.release();throw e;}finally{this.busy=false;}
 }
 send(d:number[]){if(this.output?.state!=='connected')return false;try{const now=performance.now();for(const [k,t] of this.recent)if(t<now-120)this.recent.delete(k);this.recent.set(d.join(','),now);this.output.send(d);return true;}catch{return false;}}
 prepare(){if(!this.output)return false;const c=this.channel-1,yamaha=/yamaha|clavinova|clp/i.test((this.output.name||'')+' '+(this.output.manufacturer||''));
  this.send([176+c,0,yamaha?108:0]);this.send([176+c,32,0]);this.send([192+c,0]);this.send([176+c,7,100]);this.send([176+c,11,115]);this.send([176+c,10,75]);this.send([176+c,91,64]);this.send([176+c,64,0]);return true;
 }
 note(n:number,v:number,len:number){const c=this.channel-1;if(!this.output||n<21||n>108)return false;const old=this.active.get(n);if(old){clearTimeout(old);this.send([128+c,n,0]);}if(!this.send([144+c,n,Math.max(1,Math.min(127,Math.round(v)))]))return false;
  const timer=setTimeout(()=>{if(this.active.get(n)!==timer)return;this.active.delete(n);this.send([128+c,n,0]);},Math.max(80,len));this.active.set(n,timer);return true;
 }
 stop(){const c=this.channel-1;for(const [n,t] of this.active){clearTimeout(t);this.send([128+c,n,0]);}this.active.clear();if(this.output){this.send([176+c,64,0]);this.send([176+c,123,0]);}}
 private async release(){this.stop();const i=this.input,o=this.output;this.input=null;this.output=null;if(i)i.onmidimessage=null;await Promise.allSettled([i?.close(),o?.close()]);this.recent.clear();}
 async disconnect(){this.generation++;await this.release();}
 async dispose(){if(this.access)this.access.onstatechange=null;await this.disconnect();this.access=null;}
}
