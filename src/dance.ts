import * as THREE from 'three';
export type Pulse={energy:number;pitch:number;density:number};
export const calm=():Pulse=>({energy:0,pitch:.5,density:0});
export const PALETTES=[{name:'Jade & cuivre',a:'#73d5be',b:'#dba17b'},{name:'Nuit & or',a:'#739ff0',b:'#e9c779'},{name:'Iris & ambre',a:'#baa4f2',b:'#f1ac6d'},{name:'Glace & corail',a:'#a2e3ee',b:'#ed8886'},{name:'Argent & champagne',a:'#aebfd8',b:'#eddbb6'}];

// The camera travels inside a continuous field of receding bubble echoes.
// Geometry is static: the GPU computes movement, depth, and strand morphology.
const TAU=Math.PI*2;
const common=`
 uniform float travel;uniform float clock;uniform float aperture;
 uniform float presence;uniform float meet;uniform float character;
 uniform float aspectScale;
 const float TAU=6.28318530718;
 vec2 center(float z){
   float q=z+travel;
   return vec2(.35*sin(q*.22)+.15*sin(q*.53),.24*sin(q*.29+.7))*aspectScale;
 }
 float tube(float z,float theta){
   float q=z+travel;
   return aperture*(1.+.085*sin(q*.65+theta*2.)+.045*cos(q*.39-theta*3.+character));
 }
 float visibility(float z){return smoothstep(.7,3.8,z)*(1.-smoothstep(29.,44.,z));}
`;
const horizon=`
 uniform float lane;uniform float energy;uniform float density;uniform float pitch;
 uniform float memory;uniform float accent;uniform float phase;
 vec3 horizonPoint(float z,float angle,float radius,float seed){
   float q=z+travel;
   float t=q*.36+sin(q*.17+phase)*.72;
   float theta=t+lane*3.14159265+sin(q*.29+lane*1.3+phase)*(.28+energy*.32);
   float braid=.5+.5*cos(q*.21+phase);
   float r=tube(z,theta)*(.58-.23*meet*braid);
   float radial=r*(.84+.16*sin(q*.47+lane));
   vec2 axis=vec2(cos(theta),sin(theta));
   vec2 tangent=vec2(-axis.y,axis.x);
   float envelope=.5+.5*sin(q*1.2-phase*2.);
   float spread=(.045+.085*density+.085*memory+.14*energy*envelope)*aperture;
   float twist=angle+q*.7+phase*.6;
   vec2 local=axis*(radial+cos(twist)*spread*radius)+tangent*(sin(twist)*spread*radius*(1.+accent*.8));
   local.y+=(pitch-.5)*aperture*.37*sin(q*.31+lane);
   local+=vec2(sin(q*1.9+seed*19.),cos(q*1.7+seed*23.))*spread*.16*accent;
   return vec3(center(z)+local,-z);
 }
`;
const pointVertex=`
 attribute vec3 seed;uniform float lane; // supplied below in the shared horizon source
`.replace('uniform float lane;','')+common+horizon+`
 uniform float pixelRatio;varying float alpha;varying float form;varying float spin;
 void main(){
   float z=1.2+mod(seed.x*43.-travel,43.);
   vec3 p=horizonPoint(z,seed.y*TAU,sqrt(seed.z),seed.z);
   vec4 mv=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*mv;
   float weight=.42+seed.z*.58;
   float densityGate=smoothstep(seed.y-.12,seed.y+.10,.35+.63*density+.24*memory);
   float partner=lane<.5?1.:presence;
   alpha=visibility(z)*densityGate*partner*(.16+.42*energy+.20*memory)*weight;
   gl_PointSize=clamp(pixelRatio*(2.2+3.0*accent+1.6*memory)*weight*7./z,1.,11.*pixelRatio);
   form=clamp(seed.z*.48+accent*.38+memory*.28,0.,1.);spin=seed.y*TAU+phase*.35;
 }
`;
const pointFragment=`
 uniform vec3 ink;varying float alpha;varying float form;varying float spin;
 void main(){
   vec2 p=gl_PointCoord-.5;float c=cos(spin),s=sin(spin);p=mat2(c,-s,s,c)*p;
   float dotShape=length(p);
   float threadShape=length(p*vec2(1.0,2.7));
   float diamondShape=abs(p.x)+abs(p.y)*1.6;
   float d=mix(dotShape,threadShape,smoothstep(.22,.62,form));
   d=mix(d,diamondShape,smoothstep(.72,1.,form));
   float a=exp(-d*d*13.)*(1.-smoothstep(.25,.49,d));
   gl_FragColor=vec4(ink,a*alpha);
 }
`;
const strandVertex=common+horizon+`
 attribute vec3 seed;varying float alpha;
 void main(){
   float z=seed.x;
   vec3 p=horizonPoint(z,seed.y*TAU,seed.z,seed.y);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   float partner=lane<.5?1.:presence;
   alpha=visibility(z)*partner*(.025+.055*energy+.035*memory)*(.7+.3*sin(z*.8+travel));
 }
`;
const flatFragment=`uniform vec3 ink;varying float alpha;void main(){gl_FragColor=vec4(ink,alpha);}`;
const membraneVertex=common+`
 attribute vec3 seed;varying float alpha;
 void main(){
   float z=1.05+mod(seed.x-travel,44.);
   float theta=seed.y*TAU;
   float wave=.12*sin(theta*3.+z*.51+clock*.18)+.05*cos(theta*5.-z*.4);
   float r=tube(z,theta)*(1.+wave);
   vec3 p=vec3(center(z)+vec2(cos(theta),sin(theta))*r,-z);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   alpha=visibility(z)*(.055+.055*presence+.038*meet)*(.7+.3*seed.z);
 }
`;
const dustVertex=common+`
 attribute vec3 seed;uniform float pixelRatio;varying float alpha;
 void main(){
  float z=1.+mod(seed.x*44.-travel*.82,44.);
  float theta=seed.y*TAU+sin(z*.19+clock*.08)*.35;
  float r=tube(z,theta)*(.72+.38*seed.z);
  vec3 p=vec3(center(z)+vec2(cos(theta),sin(theta))*r,-z);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_PointSize=clamp(pixelRatio*(1.+seed.z)*5./z,1.,5.*pixelRatio);
  alpha=visibility(z)*(.035+.065*presence)*(.3+.7*seed.z);
 }
`;
const dustFragment=`uniform vec3 ink;varying float alpha;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(ink,alpha*(1.-smoothstep(.05,.5,d)));}`;
type Uniforms=Record<string,THREE.IUniform>;
const u=(value:any)=>({value});
function geometry(seeds:Float32Array){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(seeds.length),3));g.setAttribute('seed',new THREE.BufferAttribute(seeds,3));return g;
}
function material(vertexShader:string,fragmentShader:string,uniforms:Uniforms){
 return new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending});
}
type Horizon={uniforms:Uniforms;memory:number;phase:number;accent:number};
export class Dance{
 renderer:THREE.WebGLRenderer;scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(54,1,.1,80);
 reduced=false;private lastTime=0;private advance=0;private age=0;private opening=.7;private character=0;private targetCharacter=0;
 private all:{g:THREE.BufferGeometry;m:THREE.ShaderMaterial}[]=[];
 private shared:Uniforms={travel:u(0),clock:u(0),aperture:u(2.6),presence:u(.8),meet:u(0),character:u(0),aspectScale:u(1),pixelRatio:u(1)};
 private horizons:Horizon[]=[];private membrane:Uniforms;private haze:Uniforms;
 constructor(host:HTMLElement,palette:number){
  this.renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'});this.renderer.setClearColor(0x080a10);host.appendChild(this.renderer.domElement);
  this.camera.position.set(0,0,0);this.camera.lookAt(0,0,-1);
  const mobile=innerWidth<700, count=mobile?7500:15000;
  for(let k=0;k<2;k++){
   const uniforms={...this.shared,lane:u(k),energy:u(0),density:u(0),pitch:u(.5),memory:u(0),accent:u(0),phase:u(k*.8),ink:u(new THREE.Color())};
   this.horizons.push({uniforms,memory:0,phase:k*.8,accent:0});
   const seeds=new Float32Array(count*3);
   for(let i=0;i<seeds.length;i++)seeds[i]=Math.random();
   this.add(geometry(seeds),material(pointVertex,pointFragment,uniforms),true);
   const threads=mobile?18:30,segments=160,lines=new Float32Array(threads*segments*6);let j=0;
   for(let i=0;i<threads;i++)for(let n=0;n<segments;n++){
    const a=1.2+43*n/segments,b=1.2+43*(n+1)/segments,theta=i/threads,r=.25+.75*((i*.618034)%1);
    lines.set([a,theta,r,b,theta,r],j);j+=6;
   }
   this.add(geometry(lines),material(strandVertex,flatFragment,uniforms),false);
  }
  // Many irregular, rounded cross-sections read as the repeated echo of a membrane.
  this.membrane={...this.shared,ink:u(new THREE.Color())};
  const rings=22,steps=128,ringData=new Float32Array(rings*steps*6);let off=0;
  for(let i=0;i<rings;i++)for(let j=0;j<steps;j++){
   const z=i*2+.21*Math.sin(i*2.7),v=(i*.618034)%1;
   ringData.set([z,j/steps,v,z,(j+1)/steps,v],off);off+=6;
  }
  this.add(geometry(ringData),material(membraneVertex,flatFragment,this.membrane),false);
  this.haze={...this.shared,ink:u(new THREE.Color())};
  const haze=new Float32Array((mobile?1800:3500)*3);for(let i=0;i<haze.length;i++)haze[i]=Math.random();
  this.add(geometry(haze),material(dustVertex,dustFragment,this.haze),true);
  this.palette(palette);
 }
 private add(g:THREE.BufferGeometry,m:THREE.ShaderMaterial,points:boolean){
  const obj=points?new THREE.Points(g,m):new THREE.LineSegments(g,m);obj.frustumCulled=false;this.scene.add(obj);this.all.push({g,m});
 }
 palette(index:number){const p=PALETTES[index]||PALETTES[0];const a=new THREE.Color(p.a),b=new THREE.Color(p.b);
  this.horizons[0].uniforms.ink.value.copy(a);this.horizons[1].uniforms.ink.value.copy(b);
  // Membrane and air borrow the selected fixed tones, never cycle in hue.
  this.membrane.ink.value.copy(a);this.haze.ink.value.copy(b);
 }
 resize(w:number,h:number){const ratio=Math.min(devicePixelRatio,1.5);this.renderer.setPixelRatio(ratio);this.renderer.setSize(Math.max(1,w),Math.max(1,h));this.camera.aspect=Math.max(.2,w/Math.max(1,h));this.camera.fov=this.camera.aspect<1?62:54;this.camera.updateProjectionMatrix();this.shared.pixelRatio.value=ratio;this.shared.aspectScale.value=Math.min(1,this.camera.aspect);}
 draw(time:number,a:Pulse,b:Pulse,presence=.65,profile=0){
  const dt=this.lastTime?Math.max(0,Math.min(.075,time-this.lastTime)):.016;this.lastTime=time;
  const smooth=1-Math.exp(-dt*5);this.opening+=(Math.max(0,Math.min(1,presence))-this.opening)*smooth;
  this.targetCharacter=profile*.85;this.character+=(this.targetCharacter-this.character)*(1-Math.exp(-dt*1.3));
  const meet=Math.min(a.energy,b.energy)*this.opening;
  if(!this.reduced){this.age+=dt;this.advance+=dt*(.65+.65*a.energy+.40*b.energy*this.opening);}
  this.shared.travel.value=this.advance;this.shared.clock.value=this.age;
  this.shared.aperture.value=1.05+this.opening*3.35;this.shared.presence.value=this.opening;this.shared.meet.value=meet;this.shared.character.value=this.character;
  for(let k=0;k<2;k++){
   const p=k?b:a,h=this.horizons[k],v=h.uniforms;
   h.memory+=(p.energy-h.memory)*(1-Math.exp(-dt*(p.energy>h.memory?1.4:.38)));
   h.accent+=(Math.min(1,p.energy*.65+p.density*.35)-h.accent)*(1-Math.exp(-dt*3));
   if(!this.reduced)h.phase+=dt*(.16+p.density*.56+p.energy*.55);
   v.energy.value=p.energy;v.density.value=p.density;v.pitch.value=p.pitch;v.memory.value=h.memory;v.accent.value=h.accent;v.phase.value=h.phase+this.character;
  }
  // Slow camera drift, not a spin; the vanishing point remains visible.
  this.camera.position.x=this.reduced?0:.10*Math.sin(this.age*.27);
  this.camera.position.y=this.reduced?0:.07*Math.sin(this.age*.21);
  this.camera.lookAt(0,0,-12);
  this.renderer.render(this.scene,this.camera);
 }
 dispose(){for(const {g,m} of this.all){g.dispose();m.dispose();}this.renderer.dispose();this.renderer.domElement.remove();}
}
