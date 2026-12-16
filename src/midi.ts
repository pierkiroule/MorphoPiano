import {yamahaMessages,type YamahaSettings} from './yamaha.ts';
import {localControlMessage,type UsbPorts} from './usbPiano.ts';
export type MidiCallbacks={message:(data:Uint8Array)=>void;status:(message:string)=>void;lost:()=>void;portsChanged?:(ports:UsbPorts)=>void};
export class PianoMidi{
 access:MIDIAccess|null=null;input:MIDIInput|null=null;output:MIDIOutput|null=null;channel=2;busy=false;
 private active=new Map<number,ReturnType<typeof setTimeout>>();
 private localDisabled=false;private releasing=false;
 private recent=new Map<string,number>();private generation=0;private lastVoice:string|null=null;private lastCC=new Map<number,number>();private callbacks:MidiCallbacks;
 constructor(callbacks:MidiCallbacks){this.callbacks=callbacks;}
 async scan(){
  if(!window.isSecureContext||!navigator.requestMIDIAccess)throw Error('Ouvre Pianorizon dans Chrome ou Edge, sur HTTPS.');
  if(this.access)return this.ports();
  if(this.busy)throw Error('Connexion MIDI déjà en cours.');
  this.busy=true;const g=this.generation;
  try{const a=await navigator.requestMIDIAccess({sysex:false});if(g!==this.generation)throw Error('Connexion annulée.');
   this.access=a;a.onstatechange=()=>{
    if(this.busy||this.releasing)return;
    if(this.input?.state==='disconnected'||this.output?.state==='disconnected'){
     // Let the native engine panic while the surviving output is still open.
     this.callbacks.lost();void this.disconnect().finally(()=>this.callbacks.portsChanged?.(this.ports()));return;
    }
    this.callbacks.portsChanged?.(this.ports());
   };
   return this.ports();
  }catch(e){if(/platform dependent initialization failed/i.test(String(e)))throw Error('Service MIDI indisponible. Ferme les autres applications MIDI, redémarre Chrome et rebranche le piano.');if((e as Error).name==='NotAllowedError'||(e as Error).name==='SecurityError')throw Error('Autorise l’accès MIDI dans les paramètres du site, puis réessaie.');throw e;}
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
   if(i.state!=='connected'||o.state!=='connected')throw Error('Piano débranché pendant la connexion.');
   // Yamaha CLP-825 recognizes channel mode CC122. No SysEx or manual toggle required.
   if(!this.send(localControlMessage(false)))throw Error('Impossible d’activer le routage MIDI du piano.');
   this.localDisabled=true;
   i.onmidimessage=e=>{const d=e.data;if(!d?.length||d[0]>=240)return;const now=performance.now(),k=Array.from(d).join(',');if((this.recent.get(k)??-Infinity)>now-120)return;this.callbacks.message(d);};
  }catch(e){await this.release();throw e;}finally{this.busy=false;}
 }
 send(d:number[]){if(this.output?.state!=='connected')return false;try{const now=performance.now();for(const [k,t] of this.recent)if(t<now-120)this.recent.delete(k);this.recent.set(d.join(','),now);this.output.send(d);return true;}catch{return false;}}
 // Explicitly for a user-selected CLP-825 output. Keep local keyboard untouched.
 applyYamaha(settings:YamahaSettings){if(!this.output)return false;const changed=this.lastVoice!==settings.voice;
  if(changed)this.stop();
  const messages=yamahaMessages(settings,this.channel,changed);let ok=true;
  for(const d of messages){if((d[0]&240)===176&&d[1]!==0&&d[1]!==32&&!changed&&this.lastCC.get(d[1])===d[2])continue;
   if(this.send(d)){if((d[0]&240)===176)this.lastCC.set(d[1],d[2]);}else ok=false;
  }
  if(ok)this.lastVoice=settings.voice;return ok;
 }
 prepare(settings?:YamahaSettings){if(!this.output)return false;
  this.lastVoice=null;this.lastCC.clear();const c=this.channel-1;
  this.send([176+c,64,0]);
  return this.applyYamaha(settings??{voice:'cfx',volume:100,expression:115,pan:75,reverb:64,chorus:0,brightness:64});
 }
 note(n:number,v:number,len:number){const c=this.channel-1;if(!this.output||n<21||n>108)return false;const old=this.active.get(n);if(old){clearTimeout(old);this.send([128+c,n,0]);}if(!this.send([144+c,n,Math.max(1,Math.min(127,Math.round(v)))]))return false;
  const timer=setTimeout(()=>{if(this.active.get(n)!==timer)return;this.active.delete(n);this.send([128+c,n,0]);},Math.max(80,len));this.active.set(n,timer);return true;
 }
 stop(){const c=this.channel-1;for(const [n,t] of this.active){clearTimeout(t);this.send([128+c,n,0]);}this.active.clear();if(this.output){this.send([176+c,64,0]);this.send([176+c,123,0]);}}
 private async release(){this.releasing=true;try{this.stop();const i=this.input,o=this.output;if(i)i.onmidimessage=null;
  if(this.localDisabled){this.send(localControlMessage(true));this.localDisabled=false;}
  this.input=null;this.output=null;this.lastVoice=null;this.lastCC.clear();await Promise.allSettled([i?.close(),o?.close()]);this.recent.clear();
 }finally{this.releasing=false;}}
 async disconnect(){this.generation++;await this.release();}
 async dispose(){if(this.access)this.access.onstatechange=null;await this.disconnect();this.access=null;}
}

