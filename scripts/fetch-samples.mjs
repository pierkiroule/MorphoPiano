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

const textures=new URL('../public/textures/',import.meta.url);await mkdir(textures,{recursive:true});
const textureNames=['rain.mp3','ocean.mp3','fireplace.mp3','birds.mp3'];let textureOK=0;
await Promise.all(textureNames.map(async file=>{
 const target=new URL(file,textures);
 try{if((await stat(target)).size>1000){textureOK++;return;}}catch{}
 try{const r=await fetch('https://raw.githubusercontent.com/twtrubiks/moonseal/main/public/audio/'+file,{signal:AbortSignal.timeout(15000)});if(!r.ok||r.headers.get('content-type')?.includes('text/html'))throw Error('HTTP '+r.status);const bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length<1000||bytes.length>12*1024*1024)throw Error('unexpected size');await writeFile(target,bytes);textureOK++;}catch(e){console.warn('Texture unavailable:',file,String(e));}
}));
console.log('Patina textures packaged:',textureOK+'/'+textureNames.length);
await writeFile(new URL('ATTRIBUTION.txt',textures),'Audio loop distribution and preparation: https://github.com/twtrubiks/moonseal/blob/main/public/audio/README.md\nRain: Silencyo — https://freesound.org/s/81818/ (CC0)\nOcean: Rmutt — https://freesound.org/s/156598/ (CC0)\nFire: Red Library R30-09 — https://archive.org/details/Red_Library_Fire (CC0 according to source catalogue)\nBirds: SamsterBirdies — https://freesound.org/s/578523/ (CC0)\nPianorizon trims, crossfades and gain-normalizes these loops.\n');
