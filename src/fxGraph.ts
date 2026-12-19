import {roomImpulse} from './reliefEngine';
export function fxGraph(ctx:BaseAudioContext,node:AudioNode){
   const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=95;
   const sum=ctx.createGain(),duck=ctx.createGain();
   const out=ctx.createGain();out.gain.value=0;
   const limit=ctx.createWaveShaper();
   limit.curve=Float32Array.from({length:2049},(_,i)=>.48*Math.tanh((i-1024)/492));
   sum.connect(duck).connect(limit).connect(out).connect(ctx.destination);
   const soften=ctx.createBiquadFilter();soften.type='highshelf';
   soften.frequency.value=2300;soften.gain.value=-6;
   node.connect(soften).connect(hp);
   // The worklet emits transformed audio only. Keep its articulation ahead of the diffuse tail.
   const early=ctx.createGain();early.gain.value=1.24;
   hp.connect(early).connect(sum);
   function room(seconds:number){
    const reverb=ctx.createConvolver(),level=ctx.createGain();
    reverb.buffer=roomImpulse(ctx,seconds);
    hp.connect(reverb).connect(level).connect(sum);return level;
   }
   const short=room(.55),long=room(2.35);
   // Two filtered taps. No recirculation. Tail ducks when the pianist attacks.
   for(const [delay,pan] of [[.29,-.65],[.475,.65]]){
    const tap=ctx.createDelay(),tone=ctx.createBiquadFilter(),side=ctx.createStereoPanner();
    tap.delayTime.value=delay;side.pan.value=pan;tone.frequency.value=3200;
    const gain=ctx.createGain();gain.gain.value=delay<.4?.14:.07;
    hp.connect(tap).connect(tone).connect(side).connect(gain).connect(sum);
   }
 return {short,long,out,duck};
}
