// Yamaha CLP-825 MIDI Reference, 08/2024, pp. 3-4.
// Program numbers below are MIDI wire values (manual's 1-based values minus 1).
export const YAMAHA_VOICES=[
 {id:'cfx',name:'CFX Grand',msb:108,lsb:0,program:0},
 {id:'bosendorfer',name:'Bösendorfer',msb:108,lsb:6,program:0},
 {id:'pop',name:'Pop Grand',msb:108,lsb:1,program:1},
 {id:'stage',name:'Stage E.Piano',msb:108,lsb:0,program:4},
 {id:'dx',name:'DX E.Piano',msb:108,lsb:0,program:5},
 {id:'harpsichord',name:'Harpsichord',msb:108,lsb:0,program:6},
 {id:'vibraphone',name:'Vibraphone',msb:108,lsb:0,program:11},
 {id:'pipe',name:'Pipe Organ',msb:108,lsb:1,program:19},
 {id:'jazz',name:'Jazz Organ',msb:108,lsb:0,program:16},
 {id:'strings',name:'Strings',msb:108,lsb:0,program:48}
] as const;
export type YamahaVoice=typeof YAMAHA_VOICES[number]['id'];
export type PianoVoice=Extract<YamahaVoice,'cfx'|'bosendorfer'|'pop'|'stage'|'dx'>;
export type YamahaSettings={voice:YamahaVoice;volume:number;pan:number;expression:number;reverb:number;chorus:number;brightness:number};
export const MIDI_CONTROLS={volume:7,pan:10,expression:11,reverb:91,chorus:93,brightness:74,damper:64,soft:67} as const;
export const ccValue=(v:number)=>Math.max(0,Math.min(127,Math.round(Number.isFinite(v)?v:64)));
export function effectiveSettings(settings:YamahaSettings,flags:{reverb:boolean;patine:boolean;texture:boolean},presence=1):YamahaSettings{
 return {...settings,reverb:flags.reverb?settings.reverb:0,chorus:flags.texture?settings.chorus:0,brightness:flags.patine?settings.brightness:64,expression:ccValue(settings.expression*Math.max(0,Math.min(1,presence)))};
}
export function yamahaMessages(settings:YamahaSettings,channel=2,includeProgram=true):number[][]{
 if(!Number.isInteger(channel)||channel<1||channel>16)throw Error('Canal MIDI invalide');
 const voice=YAMAHA_VOICES.find(v=>v.id===settings.voice);
 if(!voice)throw Error('Sonorité Yamaha inconnue');
 const cc=176+channel-1,pc=192+channel-1;
 const result:number[][]=includeProgram?[[cc,0,voice.msb],[cc,32,voice.lsb],[pc,voice.program]]:[];
 for(const k of ['volume','pan','expression','reverb','chorus','brightness'] as const)result.push([cc,MIDI_CONTROLS[k],ccValue(settings[k])]);
 return result;
}
