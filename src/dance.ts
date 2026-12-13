import * as THREE from 'three';
export type Pulse={energy:number;pitch:number;density:number};
export const calm=():Pulse=>({energy:0,pitch:.5,density:0});
export const PALETTES=[{name:'Jade & cuivre',a:'#73d5be',b:'#dba17b'},{name:'Nuit & or',a:'#739ff0',b:'#e9c779'},{name:'Iris & ambre',a:'#baa4f2',b:'#f1ac6d'},{name:'Glace & corail',a:'#a2e3ee',b:'#ed8886'},{name:'Argent & champagne',a:'#aebfd8',b:'#eddbb6'}];

// The camera travels inside a continuous field of receding bubble echoes.
// Geometry is static: the GPU computes movement, depth, and strand morphology.
const common=`
 uniform float travel;uniform float clock;uniform float aperture;
 uniform float presence;uniform float meet;uniform float character;
 uniform float aspectScale;
 const float TAU=6.28318530718;
 vec2 center(float z){
   float q=z+travel;
   return vec2(.045*sin(clock*.12),.035*sin(clock*.10))*aspectScale;
 }
 float tube(float z,float theta){
   float q=z+travel;
   return aperture*(1.+.035*sin(q*.65)+.016*cos(theta*2.+character));
 }
 float visibility(float z){return smoothstep(.7,3.8,z)*(1.-smoothstep(29.,44.,z));}
`;
// The horizons are two open ribbons running left to right, NOT helices.
// The tunnel alone advances along the camera axis. Local transverse motion
// uses bounded waves, without rotating a cross-section or winding about z.
const horizon=`
 uniform float lane;uniform float energy;uniform float density;uniform float pitch;
 uniform float memory;uniform float accent;uniform float phase;
 uniform float halfWidth;uniform float halfHeight;
 uniform vec4 notes[6];
 float ribbonFade(float s){return smoothstep(0.,2.8,s)*(1.-smoothstep(40.,44.,s));}
 float ripple(float s){
   float total=0.;
   for(int i=0;i<6;i++){
     vec4 n=notes[i];float age=max(0.,clock-n.w);
     float d=(s-n.x-age*2.15)*.64;
     total+=n.y*exp(-d*d)*exp(-age*.68);
   }
   return min(1.3,total);
 }
 vec3 horizonPoint(float s,float angle,float radius,float seed){
   float u=s/44.;float x=2.*u-1.;float event=ripple(s);
   float flow=phase*.62;
   float envelope=sin(3.14159265*u);
   float meeting=meet*pow(.5+.5*cos(s*.24+character),2.);
   float separation=(lane-.5)*(.48-.35*meeting);
   float wave=.16*sin(s*.17+flow+lane*1.6)+.08*sin(s*.38-flow*.45+character+lane*.8);
   float bend=wave+separation+(pitch-.5)*.24*envelope;
   bend+=event*.11*sin(s*.8-flow)*envelope;
   float depth=12.+1.45*sin(s*.135+flow*.4+lane*2.)+.5*sin(s*.31+lane);
   float spread=(.023+.040*density+.028*memory+.047*energy+.05*event)*(.42+.58*envelope);
   // Stable offsets for individual fibres; no axial twist.
   float offsetY=cos(angle)*radius*spread;
   float offsetZ=sin(angle)*radius*(.21+.65*density+.40*event);
   offsetY+=sin(s*.59+seed*19.+flow)*spread*.17*accent;
   depth+=offsetZ;
   float yy=(bend+offsetY)*halfHeight*depth;
   float xx=x*halfWidth*depth*1.12;
   return vec3(xx,yy,-depth);
 }
`;
const pointVertex=`attribute vec3 seed;`+common+horizon+`
 uniform float pixelRatio;varying float alpha;varying float form;varying float spin;
 void main(){
   float z=mod(seed.x*44.+phase*.8,44.);
   vec3 p=horizonPoint(z,seed.y*TAU,sqrt(seed.z),seed.z);
   vec4 mv=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*mv;
   float weight=.28+seed.z*.72;float event=ripple(z);
   float densityGate=smoothstep(seed.y-.12,seed.y+.10,.35+.63*density+.24*memory);
   float partner=lane<.5?1.:presence;
   alpha=ribbonFade(z)*densityGate*partner*(.24+.32*energy+.16*memory+.36*event)*weight;
   gl_PointSize=clamp(pixelRatio*(2.0+2.6*accent+1.5*memory+1.8*event)*weight*1.15,1.,13.*pixelRatio);
   form=clamp(seed.z*.58+accent*.28+event*.23,0.,1.);spin=seed.y*TAU;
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
   float core=exp(-d*d*25.)*(1.-smoothstep(.22,.48,d));float halo=exp(-dot(p,p)*9.)*(1.-smoothstep(.32,.5,length(p)));gl_FragColor=vec4(ink,(core*.8+halo*.22)*alpha);
   #include <colorspace_fragment>
 }
`;
const strandVertex=common+horizon+`
 attribute vec3 seed;varying float alpha;
 void main(){
   float z=seed.x;
   vec3 p=horizonPoint(z,seed.y*TAU,seed.z,seed.y);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   float partner=lane<.5?1.:presence;
   alpha=ribbonFade(z)*partner*(.022+.048*energy+.026*memory+.045*ripple(z))*(.48+.52*pow(.5+.5*sin(z*.8+travel),2.));
 }
`;
const flatFragment=`uniform vec3 ink;varying float alpha;void main(){gl_FragColor=vec4(ink,alpha);\n#include <colorspace_fragment>\n}`;
const membraneVertex=common+`
 attribute vec3 seed;varying float alpha;
 void main(){
   float z=1.05+mod(seed.x-travel,44.);
   float theta=seed.y*TAU;
   float wave=.025*sin(theta*3.+clock*.18)+.015*cos(theta*5.-clock*.1);
   float r=tube(z,theta)*(1.+wave);
   vec3 p=vec3(center(z)+vec2(cos(theta),sin(theta))*r,-z+.065*sin(theta*2.+clock*.14));
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   float lace=.7+.3*cos(theta*2.);
   alpha=visibility(z)*(.018+.035*presence+.026*meet)*(.18+.82*lace)*(.4+.6*seed.z);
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
type Horizon={uniforms:Uniforms;memory:number;phase:number;accent:number;notes:THREE.Vector4[];cursor:number};
export class Dance{
 renderer:THREE.WebGLRenderer;scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(54,1,.1,80);
 reduced=false;private lastTime=0;private advance=0;private age=0;private opening=.7;private character=0;private targetCharacter=0;
 private all:{g:THREE.BufferGeometry;m:THREE.ShaderMaterial}[]=[];
 private shared:Uniforms={travel:u(0),clock:u(0),aperture:u(2.6),presence:u(.8),meet:u(0),character:u(0),aspectScale:u(1),pixelRatio:u(1),halfWidth:u(.5),halfHeight:u(.5)};
 private horizons:Horizon[]=[];private membrane:Uniforms;private haze:Uniforms;
 constructor(host:HTMLElement,palette:number){
  this.renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'});this.renderer.setClearColor(0x080a10);host.appendChild(this.renderer.domElement);
  this.camera.position.set(0,0,0);this.camera.lookAt(0,0,-1);
  const mobile=innerWidth<700, count=mobile?10500:22000;
  for(let k=0;k<2;k++){
   const notes=Array.from({length:6},()=>new THREE.Vector4(0,0,0,-100));
   const uniforms={...this.shared,lane:u(k),energy:u(0),density:u(0),pitch:u(.5),memory:u(0),accent:u(0),phase:u(k*.8),notes:u(notes),ink:u(new THREE.Color())};
   this.horizons.push({uniforms,memory:0,phase:k*.8,accent:0,notes,cursor:0});
   const seeds=new Float32Array(count*3);
   for(let i=0;i<seeds.length;i++)seeds[i]=Math.random();
   this.add(geometry(seeds),material(pointVertex,pointFragment,uniforms),true);
   const threads=mobile?30:48,segments=190,lines=new Float32Array(threads*segments*6);let j=0;
   for(let i=0;i<threads;i++)for(let n=0;n<segments;n++){
    const a=44*n/segments,b=44*(n+1)/segments,theta=i/threads,r=.25+.75*((i*.618034)%1);
    lines.set([a,theta,r,b,theta,r],j);j+=6;
   }
   this.add(geometry(lines),material(strandVertex,flatFragment,uniforms),false);
  }
  // Many irregular, rounded cross-sections read as the repeated echo of a membrane.
  this.membrane={...this.shared,ink:u(new THREE.Color())};
  const rings=35,steps=160,ringData=new Float32Array(rings*steps*6);let off=0;
  for(let i=0;i<rings;i++)for(let j=0;j<steps;j++){
   const z=i*44/rings+.36*Math.sin(i*2.7),v=(i*.618034)%1;
   ringData.set([z,j/steps,v,z,(j+1)/steps,v],off);off+=6;
  }
  this.add(geometry(ringData),material(membraneVertex,flatFragment,this.membrane),false);
  this.haze={...this.shared,ink:u(new THREE.Color())};
  const haze=new Float32Array((mobile?2700:5000)*3);for(let i=0;i<haze.length;i++)haze[i]=Math.random();
  this.add(geometry(haze),material(dustVertex,dustFragment,this.haze),true);
  this.palette(palette);
 }
 note(lane:0|1,n:number,v:number){const h=this.horizons[lane];const z=7+(n-21)/87*22;h.notes[h.cursor++%h.notes.length].set(z,v/127,n/127,this.age);}
 resetNotes(){for(const h of this.horizons){h.memory=0;h.accent=0;for(const n of h.notes)n.set(0,0,0,-100);}}
 private add(g:THREE.BufferGeometry,m:THREE.ShaderMaterial,points:boolean){
  const obj=points?new THREE.Points(g,m):new THREE.LineSegments(g,m);obj.frustumCulled=false;this.scene.add(obj);this.all.push({g,m});
 }
 palette(index:number){const p=PALETTES[index]||PALETTES[0];const a=new THREE.Color(p.a),b=new THREE.Color(p.b);
  this.horizons[0].uniforms.ink.value.copy(a);this.horizons[1].uniforms.ink.value.copy(b);
  // Membrane and air borrow the selected fixed tones, never cycle in hue.
  this.membrane.ink.value.copy(a);this.haze.ink.value.copy(b);
 }
 resize(w:number,h:number){const ratio=Math.min(devicePixelRatio,1.5);this.renderer.setPixelRatio(ratio);this.renderer.setSize(Math.max(1,w),Math.max(1,h));this.camera.aspect=Math.max(.2,w/Math.max(1,h));this.camera.fov=this.camera.aspect<1?62:54;this.camera.updateProjectionMatrix();this.shared.pixelRatio.value=ratio;this.shared.aspectScale.value=Math.min(1,this.camera.aspect);const half=Math.tan(this.camera.fov*Math.PI/360);this.shared.halfHeight.value=half;this.shared.halfWidth.value=half*this.camera.aspect;}
 draw(time:number,a:Pulse,b:Pulse,presence=.65,profile=0){
  const dt=this.lastTime?Math.max(0,Math.min(.075,time-this.lastTime)):.016;this.lastTime=time;
  const smooth=1-Math.exp(-dt*5);this.opening+=(Math.max(0,Math.min(1,presence))-this.opening)*smooth;
  this.targetCharacter=profile*.85;this.character+=(this.targetCharacter-this.character)*(1-Math.exp(-dt*1.3));
  const meet=Math.min(a.energy,b.energy)*this.opening;
  this.age+=dt;if(!this.reduced){this.advance+=dt*(.44+.48*a.energy+.30*b.energy*this.opening);}
  this.shared.travel.value=this.advance;this.shared.clock.value=this.age;
  this.shared.aperture.value=.9+this.opening*3.15;this.shared.presence.value=this.opening;this.shared.meet.value=meet;this.shared.character.value=this.character;
  for(let k=0;k<2;k++){
   const p=k?b:a,h=this.horizons[k],v=h.uniforms;
   h.memory+=(p.energy-h.memory)*(1-Math.exp(-dt*(p.energy>h.memory?1.4:.38)));
   h.accent+=(Math.min(1,p.energy*.65+p.density*.35)-h.accent)*(1-Math.exp(-dt*3));
   if(!this.reduced)h.phase+=dt*(.16+p.density*.56+p.energy*.55);
   v.energy.value=p.energy;v.density.value=p.density;v.pitch.value=p.pitch;v.memory.value=h.memory;v.accent.value=h.accent;v.phase.value=h.phase+this.character;
  }
  // Slow camera drift, not a spin; the vanishing point remains visible.
  this.camera.position.set(0,0,0);
  this.camera.lookAt(0,0,-12);
  this.renderer.render(this.scene,this.camera);
 }
 dispose(){for(const {g,m} of this.all){g.dispose();m.dispose();}this.renderer.dispose();this.renderer.domElement.remove();}
}
