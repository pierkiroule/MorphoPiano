// Port identity and channel filtering for the CLP-825 native USB path.
export type UsbPort={id:string;name:string|null;manufacturer?:string|null};
export type UsbPorts={inputs:UsbPort[];outputs:UsbPort[]};
const identity=(p:UsbPort)=>[p.name,p.manufacturer].filter(Boolean).join(' ');
const rank=(p:UsbPort)=>/clp[\s_-]*825\b/i.test(identity(p))?3:/clavinova|\bclp[\s_-]*\d+/i.test(identity(p))?2:/\byamaha\b/i.test(identity(p))?1:0;
const unique=(ports:UsbPort[])=>{const best=Math.max(0,...ports.map(rank));const selected=ports.filter(p=>best>0&&rank(p)===best);return selected.length===1?selected[0]:null;};
export function choosePianoPorts(ports:UsbPorts){
 const input=unique(ports.inputs),output=unique(ports.outputs);
 if(!input||!output)return null;
 const model=(p:UsbPort)=>identity(p).match(/clp[\s_-]*(\d+)/i)?.[1];
 const a=model(input),b=model(output);
 if(a&&b&&a!==b)return null;
 return {input:input.id,output:output.id,name:output.name||input.name||'Yamaha'};
}
export function localControlMessage(on:boolean){return [0xb0,122,on?127:0];}
export type PianoEvent={kind:'on';note:number;velocity:number}|{kind:'off';note:number}|{kind:'sustain'|'middle';down:boolean};
export function decodePianoMessage(d:Uint8Array):PianoEvent|null{
 if(d.length<3||(d[0]&15)!==0||d[1]>127||d[2]>127)return null; // CLP default TX ch 1, never re-route our ch 2–6.
 const type=d[0]&240;
 if((type===0x90||type===0x80)&&d[1]>=21&&d[1]<=108)return type===0x90&&d[2]>0?{kind:'on',note:d[1],velocity:d[2]}:{kind:'off',note:d[1]};
 if(type===0xb0&&d[1]===64)return {kind:'sustain',down:d[2]>=64};
 if(type===0xb0&&d[1]===66)return {kind:'middle',down:d[2]>=64};
 return null;
}

// Pianobasique's bidirectional gated oscillator: advance while held,
// freeze and invert direction on release, reflect at either endpoint.
// The shared mix uses the original progressive smoothstep curve.
export type PedalGesture={phase:number;value:number;down:boolean};
export const PEDAL_LEG_SECONDS=8;
const smooth=(p:number)=>p*p*(3-2*p);
const position=(phase:number)=>phase<=1?phase:2-phase;
function inverseSmooth(x:number){if(x===0||x===1)return x;let lo=0,hi=1;for(let i=0;i<48;i++){const m=(lo+hi)/2;if(smooth(m)<x)lo=m;else hi=m;}return (lo+hi)/2;}
export function pressPedal(value:number,previous:PedalGesture|null):PedalGesture{
 if(previous)return {...previous,down:true};
 const x=Math.max(0,Math.min(1,Number.isFinite(value)?value:0));
 return {phase:inverseSmooth(x),value:x,down:true};
}
export function releasePedal(g:PedalGesture):PedalGesture{
 if(!g.down)return g;
 return {...g,phase:(2-g.phase)%2,down:false};
}
export function stepPedal(g:PedalGesture,dt:number,seconds=PEDAL_LEG_SECONDS):{phase:number;value:number}{
 if(!g.down||!Number.isFinite(dt)||dt<=0)return {phase:g.phase,value:g.value};
 const duration=Math.max(2,Math.min(20,Number.isFinite(seconds)?seconds:PEDAL_LEG_SECONDS));
 const phase=(g.phase+dt/duration)%2;
 return {phase,value:smooth(position(phase))};
}
export function choosePianoAudio<T extends {deviceId:string;label:string}>(ports:T[]):T|null{
 const match=ports.filter(p=>p.deviceId&&p.deviceId!=='default'&&p.deviceId!=='communications'&&/\byamaha\b|\bclp[\s_-]*825\b|clavinova|digital\s*piano/i.test(p.label));
 const precise=match.filter(p=>/\bclp[\s_-]*825\b/i.test(p.label));const list=precise.length?precise:match;
 return list.length===1?list[0]:null;
}

// Live monitoring must never fall back to the phone's microphone.
export function reliefInputs<T extends {deviceId:string;label:string}>(ports:T[],preferred=''){
 const eligible=ports.filter(p=>p.deviceId&&!['default','communications'].includes(p.deviceId)
  &&p.label&&!/built[ -]?in|internal|intégré|webcam|headset|earbuds|bluetooth|casque|speakerphone|caméra|phone mic/i.test(p.label)
  &&(!/mic(ro(phone)?)?\b/i.test(p.label)||/clp[ _-]*825|clavinova|digital[ _-]*piano/i.test(p.label))
  &&(/usb|piano|clavinova|clp[ _-]*825|yamaha/i.test(p.label)));
 const saved=eligible.find(p=>p.deviceId===preferred);
 const named=choosePianoAudio(eligible);
 return {eligible,selected:saved??named??(eligible.length===1?eligible[0]:null)};
}
