import {mkdir,writeFile,stat} from 'node:fs/promises';
// Self-host compact, credited MP3 derivatives from Tone.js on GitHub Pages.
// Keep runtime remote/fallback support if an upstream file is temporarily unavailable.
const names=['A0','C1','Fs1','C2','Fs2','C3','Ds3','Fs3','A3','C4','Ds4','Fs4','A4','C5','Fs5','C6','Fs6','C7','Fs7','C8'];
const dir=new URL('../public/samples/',import.meta.url);await mkdir(dir,{recursive:true});
let ok=0;
for(let i=0;i<names.length;i+=5)await Promise.all(names.slice(i,i+5).map(async name=>{
 const target=new URL(name+'.mp3',dir);
 try{if((await stat(target)).size>1000){ok++;return;}}catch{}
 for(const base of ['https://tonejs.github.io/audio/salamander/','https://raw.githubusercontent.com/Tonejs/audio/master/salamander/']){
  try{const r=await fetch(base+name+'.mp3',{signal:AbortSignal.timeout(12000)});if(!r.ok||r.headers.get('content-type')?.includes('text/html'))continue;const bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length<1000)continue;await writeFile(target,bytes);ok++;return;}catch{}
 }
 console.warn('Sample not downloaded:',name);
}));
console.log('Salamander samples packaged:',ok+'/'+names.length);
await writeFile(new URL('ATTRIBUTION.txt',dir),'Salamander Grand Piano V3 — Alexander Holm\nCreative Commons Attribution 3.0 Unported: https://creativecommons.org/licenses/by/3.0/\nOriginal: https://archive.org/details/SalamanderGrandPianoV3\nMP3 conversion and distribution: https://github.com/Tonejs/audio/tree/master/salamander\nPianorizon uses a subset of pitches, resampling, gain shaping and real-time effects.\n');
