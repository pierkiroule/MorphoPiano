// Sound beds are optional; they never generate piano notes.
export const PATINAS=[
 {id:'rain',name:'Pluie',file:'rain.mp3',credit:'Silencyo — Rain on Window Reverberant (CC0)',source:'https://freesound.org/s/81818/'},
 {id:'vinyl',name:'Vinyle',file:'',credit:'Synthèse originale Pianorizon',source:''},
 {id:'ocean',name:'Océan',file:'ocean.mp3',credit:'Rmutt — oceanwaves-10 (CC0)',source:'https://freesound.org/s/156598/'},
 {id:'fireplace',name:'Feu',file:'fireplace.mp3',credit:'Red Library — R30-09 (CC0, selon le catalogue source)',source:'https://archive.org/details/Red_Library_Fire'},
 {id:'birds',name:'Aube',file:'birds.mp3',credit:'SamsterBirdies — Birds singing, Dawn chorus (CC0)',source:'https://freesound.org/s/578523/'},
 {id:'custom',name:'URL',file:'',credit:'Source personnelle',source:''}
] as const;
export type PatinaId=typeof PATINAS[number]['id'];
export type PatinaSettings={id:PatinaId;url:string;amount:number;reactive:boolean};
export const REMOTE_BASE='https://raw.githubusercontent.com/twtrubiks/moonseal/main/public/audio/';
export const DEFAULT_PATINA:PatinaSettings={id:'rain',url:'',amount:.22,reactive:true};
export function audioURL(value:string){const u=new URL(value.trim());if(u.protocol!=='https:'||u.username||u.password)throw Error('Utilise une URL HTTPS directe vers un fichier audio.');if(u.hostname==='github.com'&&u.pathname.includes('/blob/'))return 'https://raw.githubusercontent.com'+u.pathname.replace('/blob/','/')+u.search;return u.href;}
export function normalizePatina(raw:unknown):PatinaSettings{const r=(raw&&typeof raw==='object'?raw:{}) as Partial<PatinaSettings>;return {id:PATINAS.some(p=>p.id===r.id)?r.id!:DEFAULT_PATINA.id,url:typeof r.url==='string'?r.url.slice(0,2048):'',amount:typeof r.amount==='number'&&Number.isFinite(r.amount)?Math.max(0,Math.min(1,r.amount)):DEFAULT_PATINA.amount,reactive:typeof r.reactive==='boolean'?r.reactive:true};}
// Original, deterministic record-surface noise, with soft crackles and no recorded music.
export function vinylWave(rate:number,seconds=16,seed=817):Float32Array{
 const out=new Float32Array(Math.round(rate*seconds));let low=0,slow=0,click=0,phase=0;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<out.length;i++){const w=rand()*2-1;low+=(w-low)*.13;slow+=(low-slow)*.0015;if(rand()<9/rate)click+=(rand()-.5)*(.12+rand()*.45);click*=Math.exp(-1/(rate*.0015));phase+=2*Math.PI*.56/rate;out[i]=.10*(low-slow)+.006*w+.017*Math.sin(phase)*slow+click;}
 return out;
}
