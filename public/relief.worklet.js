// No dry path. Measure both input channels before enabling any wet output.
class Relief extends AudioWorkletProcessor {
 constructor(options){
  super()
  this.rings=[new Float32Array(65536),new Float32Array(65536)]
  this.hot=0;this.run=0;this.pos=0;this.frames=0;this.peak=0;this.enabled=false;this.dead=false
  this.phase=0;this.window=Math.min(8000,2*Math.round(sampleRate*.0475))
  this.warm=[0,0];this.drift=0;this.blend=1;this.previous=[0,0];this.last=[0,0]
  this.pitch=0;this.cloud=0;this.level=0
  this.target=[0,0,0,0];this.energy=0
  this.modes=[];this.grains=[]
  this.timeline=options?.processorOptions?.timeline
  this.cursor=0;this.clock=0
  if(this.timeline)this.enabled=true
  this.receive=data=>{
   if(data==='start')this.enabled=true
   else if(data==='stop')this.dead=true
   else if(Array.isArray(data)){
    if(data[4]!==this.target[4]){this.modes=[];this.grains=[]
     this.previous[0]=this.last[0];this.previous[1]=this.last[1];this.blend=0
    }
    this.target=data
   }else if(this.enabled&&this.target[4]>=24&&Number.isInteger(data.n)&&data.n>=21&&data.n<=108){
    const id=this.target[4]-24
    if(data.kind==='cosmos-key'){
     // Complex resonators extract only the energy actually present near a partial.
     for(const m of this.modes){
      const d=Math.abs(m.n-data.n)%12
      if(d===1||d===11)m.decay=.995
     }
     for(const multiple of [1,2,4]){
      const f=440*2**((data.n-69)/12)*multiple
      if(f>8500)continue
      const angle=2*Math.PI*f/sampleRate
      const decay=Math.exp(-1/(sampleRate*(.05+.28*this.target[2])))
      this.modes.push({n:data.n,x:0,y:0,a:Math.cos(angle),b:Math.sin(angle),decay,
       drive:2*(1-decay)/multiple,left:Math.round(sampleRate*(id===8?1.8:.58))})
      if(this.modes.length>12)this.modes.shift()
     }
    }else if(data.kind==='cosmos-grain'){
     const len=Math.round(sampleRate*(.038+.14*this.target[1]))
     this.grains.push({age:0,len,start:this.pos-400-(id===9?this.window*4:0),pan:(data.n%9)/10+.1})
     if(this.grains.length>6)this.grains.shift()
    }
   }
  }
  this.port.onmessage=({data})=>this.receive(data)
 }
 process(inputs,outputs){
  if(this.dead)return false
  const input=inputs[0],out=outputs[0]
  if(!input.length)return true
  const N=this.window
  for(let i=0;i<out[0].length;i++){
   if(this.timeline){
    while(this.cursor<this.timeline.length&&this.timeline[this.cursor][0]<=this.clock)this.receive(this.timeline[this.cursor++][1])
    this.clock++
   }
   const l=input[0][i],r=(input[1]||input[0])[i],p=Math.max(Math.abs(l),Math.abs(r))
   // One full-scale sample is not a sustained overload. Monitor the raw input.
   this.run=p>=.995?this.run+1:0
   if(this.run)this.hot++
   if(!Number.isFinite(p)||p>2||(this.enabled&&(this.run>=sampleRate*.002||this.hot>=sampleRate*.004))){
    this.port.postMessage('clip');this.dead=true;return false
   }
   this.peak=Math.max(this.peak,p)
   if(!this.timeline&&++this.frames>=sampleRate/25){
    this.port.postMessage(this.hot>=sampleRate*.0005?'hot':this.peak)
    this.frames=0;this.peak=0;this.hot=0
   }
   if(!this.enabled)continue
   this.energy+=(p-this.energy)*(p>this.energy?.003:.00007)
   this.level+=(this.target[3]-this.level)*.0008
   this.pitch+=(this.target[0]-this.pitch)*.00045
   this.cloud+=(this.target[1]-this.cloud)*.00045
   const j=this.pos,phase=this.phase,other=(phase+Math.floor(N/2))%N
   const fade=.5-.5*Math.cos(phase*2*Math.PI/N)
   let partial=0
   for(let k=this.modes.length-1;k>=0;k--){
    const m=this.modes[k],x=m.x
    m.x=m.decay*(x*m.a-m.y*m.b)+(m.left-- > 0?(l+r)*.5*m.drive:0)
    m.y=m.decay*(x*m.b+m.y*m.a)
    partial+=m.x
    if(m.left < -sampleRate*2)this.modes.splice(k,1)
   }
   let gl=0,gr=0
   for(let k=this.grains.length-1;k>=0;k--){
    const g=this.grains[k],idx=(g.start-g.age)&65535
    const weight=.5-.5*Math.cos(2*Math.PI*g.age/g.len)
    gl+=this.rings[0][idx]*weight*(1-g.pan)
    gr+=this.rings[1][idx]*weight*g.pan
    if(++g.age>=g.len)this.grains.splice(k,1)
   }
   this.drift=(this.drift+2*Math.PI*.48/sampleRate)%(2*Math.PI)
   this.blend=Math.min(1,this.blend+120/sampleRate)
   for(let c=0;c<2;c++){
    const ring=this.rings[c],offset=c*307
    ring[j]=c?r:l
    // Crossfade two overlapping grains at twice the source speed.
    const octave=ring[(j+phase-N-900-offset)&65535]*fade+
     ring[(j+other-N-900-offset)&65535]*(1-fade)
    const dust=ring[(j-3*N-2*phase-offset)&65535]*fade+
     ring[(j-3*N-2*other-offset)&65535]*(1-fade)
    let room=ring[(j-1150-offset)&65535]
    const id=this.target[4],t=this.pos
    // Time offsets in grain windows. Every voice reads strictly behind the write head.
    const tap=j-offset
    this.warm[c]+=(room-this.warm[c])*(1-Math.exp(-5900/sampleRate))
    if(id===0)room=1.55*this.warm[c]
    if(id===1)room=ring[(tap-(c?5:3)*N)&65535]+.52*ring[(tap-7*N)&65535]
    if(id===4)room=.68*ring[(tap-N)&65535]+.54*ring[(tap-2*N)&65535]+.48*dust
    if(id===6)room=1.35*ring[(tap-(c?4:2)*N)&65535]+.7*ring[(tap-(c?7:5)*N)&65535]
    if(id===10)room=.32*this.warm[c]+1.25*octave
    if(id===12||id===27){
     // Half speed, two Hann windows. Interpolate the odd half-samples.
     const a=tap-N-(phase>>1),b=tap-N-(other>>1)
     const low=fade*(ring[a&65535]+(phase&1?ring[(a-1)&65535]:ring[a&65535]))*.5+
      (1-fade)*(ring[b&65535]+(other&1?ring[(b-1)&65535]:ring[b&65535]))*.5
     room=id===12?Math.tanh(2.6*this.warm[c]+low)*.48:1.08*low
    }
    if(id===14)room=Math.tanh(2.4*room)*.64
    if(id===15||id===16){
     const x=tap-.72*N-.012*N*Math.sin(this.drift+c*.9)-.001*N*Math.sin(this.drift*11)
     const k=Math.floor(x)
     room=Math.tanh(2*(ring[k&65535]+(x-k)*(ring[(k+1)&65535]-ring[k&65535])))*.84
    }
    if(id===17||id===23)room=dust*1.6+ring[(tap-6*N)&65535]*.72
    if(id===18)room*=.65+.35*Math.sin(t*2*Math.PI/65536+c*Math.PI)
    if(id===19)room*=.65+.35*Math.sin(t*2*Math.PI/65536)
    if(id===20)room=ring[(j-([8400,12600,8400,16800][j>>14])-offset)&65535]
    if(id===21)room=.88*ring[(tap-2*N)&65535]+.65*ring[(tap-3*N)&65535]+.55*ring[(tap-3*N-N/2)&65535]
    if(id===22){
     const stepped=ring[((tap&~15)-N)&65535]
     room=Math.round(stepped*64)/48
    }
    if(id===24)room=dust*(1.4+.6*Math.sin(this.drift*13+c*Math.PI))
    if(id===25)room=octave*(1.65+Math.cos(this.drift*6+c*Math.PI))
    if(id===32)room=.68*ring[(tap-4*N)&65535]+.48*ring[(tap-6*N)&65535]+.6*partial
    if(id===35){
     const sweep=.5+.5*Math.sin(this.drift*2+c*Math.PI)
     room=2.4*(sweep*octave+(1-sweep)*dust)
    }
    const wet=this.level*(room*(1-this.pitch-this.cloud)+octave*this.pitch+dust*this.cloud+
     .78*partial+.86*(c?gr:gl))/(1+2*this.energy)
    out[c][i]=this.last[c]=this.previous[c]*(1-this.blend)+wet*this.blend
   }
   this.phase=(phase+1)%N;this.pos=(j+1)&65535
  }
  return true
 }
}
registerProcessor('relief',Relief)
