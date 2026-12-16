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

// A momentary expression envelope: duration of the hold determines immersion;
// releasing returns exactly to the level before the gesture.
export type PedalGesture={base:number;value:number;down:boolean};
export function pressPedal(value:number,previous:PedalGesture|null):PedalGesture{
 return {base:previous?.base??value,value:previous?.value??value,down:true};
}
export function stepPedal(g:PedalGesture,dt:number):{value:number;done:boolean}{
 const target=g.down?1:g.base;
 const value=g.value+(target-g.value)*(1-Math.exp(-Math.max(0,dt)*(g.down?1.8:2.5)));
 return Math.abs(target-value)<.003?{value:target,done:!g.down}:{value,done:false};
}
export function choosePianoAudio<T extends {deviceId:string;label:string}>(ports:T[]):T|null{
 const match=ports.filter(p=>p.deviceId&&p.deviceId!=='default'&&p.deviceId!=='communications'&&/\byamaha\b|\bclp[\s_-]*825\b|clavinova|digital\s*piano/i.test(p.label));
 const precise=match.filter(p=>/\bclp[\s_-]*825\b/i.test(p.label));const list=precise.length?precise:match;
 return list.length===1?list[0]:null;
}
