import {particles} from './particles.ts';
// Octave, reversed grains, room size and send gain, in stable factory order.
const colours=[
 [0,.08,.28,.53],[.08,.24,.8,.55],[.43,0,.4,.42],[0,.16,1,.65],
 [.15,.05,1,.57],[0,.4,.25,.45],[.29,.17,.63,.52],[.52,.1,.76,.44],
 [.06,.56,.95,.58],[0,.05,.22,.38],[.32,.08,.85,.58],[.18,.43,.48,.42],
 [0,.04,.32,.6],[.05,0,.18,.38],[0,.11,.44,.54],[0,.35,.4,.51],
 [.04,.21,.3,.43],[.13,.53,1,.6],[.27,.05,.55,.49],[.08,.43,.85,.62],
 [0,.12,.19,.38],[0,.12,.24,.67],[.29,.04,.38,.65],[.14,.6,.77,.53]
, ...particles.map(p=>[...p[5]])];
export function reliefSettings(index:number,mix:number){
 const [oct,grain,size,volume]=colours[index]??colours[0];
 return [oct*.38,grain*.72,size*.65,volume*.8*Math.sin(Math.PI*.5*Math.sqrt(Math.min(1,Math.max(0,mix))))];
}
export function roomImpulse(c:BaseAudioContext,seconds:number){
 const b=c.createBuffer(2,Math.round(c.sampleRate*seconds),c.sampleRate);
 let seed=217;
 for(let ch=0;ch<2;ch++){
  const a=b.getChannelData(ch);
  for(let i=0;i<a.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   a[i]=(seed/2147483648-1)*Math.exp(-6*i/a.length)*Math.min(1,i/(.008*c.sampleRate));
  }
 }
 return b;
}
export class SoundCheck {
 phase:'note'|'quiet'|'probe'|'confirmed'='note';
 quiet=0;frames=0;
 observe(peak:number){
  if(!Number.isFinite(peak))return 'clip';
  if(this.phase==='note'&&peak>.002)this.phase='quiet';
  if(this.phase==='quiet'){
   this.quiet=peak<.00015?this.quiet+1:0;
   if(this.quiet>=10){this.phase='probe';return 'tone'}
  }else if(this.phase==='probe'){
   if(peak>.0003)return 'return';
   if(++this.frames>=32){this.phase='confirmed';return 'clear'}
  }
  return this.phase;
 }
}

