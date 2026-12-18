// No dry path. Measure both input channels before enabling any wet output.
class Relief extends AudioWorkletProcessor {
 constructor(){
  super()
  this.rings=[new Float32Array(65536),new Float32Array(65536)]
  this.pos=0;this.frames=0;this.peak=0;this.enabled=false;this.dead=false
  this.phase=0;this.window=Math.round(sampleRate*.095)
  this.pitch=0;this.cloud=0;this.level=0
  this.target=[0,0,0,0];this.energy=0
  this.port.onmessage=({data})=>{
   if(data==='start')this.enabled=true
   else if(data==='stop')this.dead=true
   else if(Array.isArray(data))this.target=data
  }
 }
 process(inputs,outputs){
  if(this.dead)return false
  const input=inputs[0],out=outputs[0]
  if(!input.length)return true
  const N=this.window
  for(let i=0;i<out[0].length;i++){
   const l=input[0][i],r=(input[1]||input[0])[i],p=Math.max(Math.abs(l),Math.abs(r))
   if(!Number.isFinite(p)||p>=.995){
    this.port.postMessage('clip');this.dead=true;return false
   }
   this.peak=Math.max(this.peak,p)
   if(++this.frames>=sampleRate/25){
    this.port.postMessage(this.peak);this.frames=0;this.peak=0
   }
   if(!this.enabled)continue
   this.energy+=(p-this.energy)*(p>this.energy?.003:.00007)
   this.level+=(this.target[3]-this.level)*.0008
   this.pitch+=(this.target[0]-this.pitch)*.00045
   this.cloud+=(this.target[1]-this.cloud)*.00045
   const j=this.pos,phase=this.phase,other=(phase+Math.floor(N/2))%N
   const fade=.5-.5*Math.cos(phase*2*Math.PI/N)
   for(let c=0;c<2;c++){
    const ring=this.rings[c],offset=c*307
    ring[j]=c?r:l
    // Crossfade two overlapping grains at twice the source speed.
    const octave=ring[(j+phase-N-900-offset)&65535]*fade+
     ring[(j+other-N-900-offset)&65535]*(1-fade)
    const dust=ring[(j-3*N-phase-offset)&65535]*fade+
     ring[(j-3*N-other-offset)&65535]*(1-fade)
    const room=ring[(j-1150-offset)&65535]
    out[c][i]=this.level*(room*(1-this.pitch-this.cloud)+octave*this.pitch+dust*this.cloud)/(1+5*this.energy)
   }
   this.phase=(phase+1)%N;this.pos=(j+1)&65535
  }
  return true
 }
}
registerProcessor('relief',Relief)
