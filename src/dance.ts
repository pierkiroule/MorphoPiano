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
   return vec2(0.);
 }
 float tube(float z,float theta){
   float q=z+travel;
   return aperture*(1.+.018*sin(q*.25));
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
 uniform vec4 notes[10];
 float ribbonFade(float s){return smoothstep(0.,2.8,s)*(1.-smoothstep(40.,44.,s));}
 float ripple(float s){
   float total=0.;
   for(int i=0;i<10;i++){
     vec4 n=notes[i];float age=max(0.,clock-n.w);
     float d=(s-n.x-age*3.0)*.29;
     total+=n.y*exp(-d*d)*smoothstep(0.,.12,age)*exp(-age*.76);
   }
   return 1.-exp(-total*1.9);
 }
 vec3 horizonPoint(float s,float angle,float radius,float seed){
   float u=s/44.;float x=2.*u-1.;float event=ripple(s);
   float flow=phase*.62;
   float envelope=sin(3.14159265*u);
   float meeting=meet*pow(.5+.5*cos(s*.24+character),2.);
   float separation=(lane-.5)*(.105-.075*meeting);
   float wave=(.035+.095*energy)*sin(s*.13+flow+lane*1.6)+(.012+.048*memory)*sin(s*.26-flow*.72+character+lane*.8);
   float bend=wave+separation+(pitch-.5)*.055*envelope;
   bend+=event*.080*sin(s*.35-flow)*envelope;
   float depth=12.+.8*sin(s*.105+flow*.4+lane*2.)+.22*sin(s*.21+lane);
   // Open, folded silk sails: narrow at the ends, selectively unfurling
   // along the horizontal axis. Each fibre has a stable place in the cloth.
   float fibre=cos(angle)*radius;
   float fold=sin(angle)*radius;
   float billow=.5+.5*sin(s*.19-flow*.92+lane*1.8+event*.85);
   float scallop=.5+.5*cos(s*.11+flow*.47+character);
   float fan=pow(max(0.,envelope),1.25)*(.28+.72*billow);
   float spread=.006+fan*(.035+.035*scallop+.035*memory+.090*energy+.095*event+.030*density);
   float drape=sin(s*.28-flow*.68+fibre*1.9+lane+event*1.1)*(.35+.65*billow);
   float offsetY=spread*(fibre+.34*fold*drape+.16*fibre*fibre*sin(s*.34+flow*.8));
   float offsetZ=fold*(.25+.55*fan+.48*memory+.6*event)+fibre*.23*sin(s*.21-flow*.5);
   offsetY+=sin(s*.51+seed*7.+flow)*spread*.07*accent;
   depth+=offsetZ;
   float yy=(bend+offsetY)*halfHeight*depth;
   float xx=x*halfWidth*depth*1.12;
   return vec3(xx,yy,-depth);
 }
`;
const pointVertex=`attribute vec3 seed;`+common+horizon+`
 uniform float pixelRatio;varying float alpha;varying float form;varying float spin;
 void main(){
   float z=mod(seed.x*44.+phase*(.46+.16*seed.z),44.);
   vec3 p=horizonPoint(z,seed.y*TAU,sqrt(seed.z),seed.z);
   vec4 mv=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*mv;
   float weight=.28+seed.z*.72;float event=ripple(z);
   float densityGate=smoothstep(seed.y-.12,seed.y+.10,.48+.36*density+.13*memory);
   float partner=lane<.5?1.:presence;
   alpha=ribbonFade(z)*densityGate*partner*(.16+.17*energy+.10*memory+.19*event)*weight;
   gl_PointSize=clamp(pixelRatio*(1.7+.65*accent+.30*memory+.65*event)*weight*1.15,1.,4.*pixelRatio);
   form=clamp(seed.z*.58+accent*.28+event*.23,0.,1.);spin=0.;
 }
`;
const pointFragment=`
 uniform vec3 ink;varying float alpha;varying float form;varying float spin;
 void main(){
   vec2 p=gl_PointCoord-.5;float c=cos(spin),s=sin(spin);p=mat2(c,-s,s,c)*p;
   float dotShape=length(p);
   float threadShape=length(p*vec2(1.0,2.7));
   float diamondShape=abs(p.x)*.8+abs(p.y)*2.1;
   float d=mix(dotShape,threadShape,smoothstep(.22,.62,form));
   d=mix(d,diamondShape,smoothstep(.72,1.,form));
   float core=exp(-d*d*25.)*(1.-smoothstep(.22,.48,d));gl_FragColor=vec4(ink,core*alpha);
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
   alpha=ribbonFade(z)*partner*(.017+.022*energy+.010*memory+.025*ripple(z))*(.60+.40*sin(z*.25-phase*.65+seed.y*3.));
 }
`;
const flatFragment=`uniform vec3 ink;varying float alpha;void main(){gl_FragColor=vec4(ink,alpha);\n#include <colorspace_fragment>\n}`;
// Soft luminous annular surfaces, with a persistent main bubble.
const membraneVertex=common+`
 attribute vec3 seed;
 attribute float anchor;
 uniform float halfHeight;
 uniform float globalLevel;
 varying float edge;varying float strength;
 void main(){
   float z=anchor>.5?9.5:2.5+mod(seed.x-travel,39.);
   float theta=seed.y*TAU;
   float r=tube(z,theta)*(1.+.035*globalLevel);
   float halfGlow=z*halfHeight*(anchor>.5?.052:.033);
   float radius=max(.001,r+seed.z*halfGlow);
   vec3 p=vec3(center(z)+vec2(cos(theta),sin(theta))*radius,-z);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   edge=seed.z;
   float fade=smoothstep(2.5,4.7,z)*(1.-smoothstep(27.,41.5,z));
   strength=(anchor>.5?(.39+.10*presence):fade*(.105+.115*presence)*(1.-.42*z/41.5))*(1.+.17*globalLevel);
 }
`;
const membraneFragment=`
 uniform vec3 ink;
 varying float edge;varying float strength;
 void main(){
   float e=abs(edge);
   float core=exp(-e*e*165.);
   float shoulder=exp(-e*e*13.);
   float halo=exp(-e*e*3.4)*(1.-smoothstep(.72,1.,e));
   float a=strength*(.60*core+.28*shoulder+.15*halo);
   gl_FragColor=vec4(ink,a);
   #include <colorspace_fragment>
 }
`;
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
 private shared:Uniforms={travel:u(0),clock:u(0),aperture:u(2.6),presence:u(.8),meet:u(0),character:u(0),aspectScale:u(1),pixelRatio:u(1),halfWidth:u(.5),halfHeight:u(.5),globalLevel:u(0)};
 private horizons:Horizon[]=[];private membrane:Uniforms;
 constructor(host:HTMLElement,palette:number){
  this.renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'});this.renderer.setClearColor(0x080a10);host.appendChild(this.renderer.domElement);
  this.camera.position.set(0,0,0);this.camera.lookAt(0,0,-1);
  const mobile=innerWidth<700, count=mobile?10500:22000;
  for(let k=0;k<2;k++){
   const notes=Array.from({length:10},()=>new THREE.Vector4(0,0,0,-100));
   const uniforms={...this.shared,lane:u(k),energy:u(0),density:u(0),pitch:u(.5),memory:u(0),accent:u(0),phase:u(k*.8),notes:u(notes),ink:u(new THREE.Color())};
   this.horizons.push({uniforms,memory:0,phase:k*.8,accent:0,notes,cursor:0});
   const seeds=new Float32Array(count*3);
   for(let i=0;i<seeds.length;i++)seeds[i]=Math.random();
   this.add(geometry(seeds),material(pointVertex,pointFragment,uniforms),true);
   const threads=mobile?48:72,segments=190,lines=new Float32Array(threads*segments*6);let j=0;
   for(let i=0;i<threads;i++)for(let n=0;n<segments;n++){
    const a=44*n/segments,b=44*(n+1)/segments,theta=i/threads,r=.40+.60*((i*.618034)%1);
    lines.set([a,theta,r,b,theta,r],j);j+=6;
   }
   this.add(geometry(lines),material(strandVertex,flatFragment,uniforms),false);
  }
  // Actual triangle strips: a crisp circular core and feathered halo
  // with constant screen-space thickness, including on mobile GPUs.
  this.membrane={...this.shared,ink:u(new THREE.Color())};
  const rings=15,steps=144;
  const ringData=new Float32Array((rings+1)*steps*6*3);
  const anchors=new Float32Array((rings+1)*steps*6);
  let off=0,ai=0;
  for(let i=0;i<=rings;i++)for(let j=0;j<steps;j++){
   const z=i*39/rings,lo=j/steps,hi=(j+1)/steps;
   ringData.set([z,lo,-1,z,lo,1,z,hi,1,z,lo,-1,z,hi,1,z,hi,-1],off);off+=18;
   anchors.fill(i===rings?1:0,ai,ai+6);ai+=6;
  }
  const ringsGeo=geometry(ringData);ringsGeo.setAttribute('anchor',new THREE.BufferAttribute(anchors,1));
  const ringsMat=material(membraneVertex,membraneFragment,this.membrane);ringsMat.side=THREE.DoubleSide;
  const bubble=new THREE.Mesh(ringsGeo,ringsMat);bubble.frustumCulled=false;bubble.renderOrder=-1;this.scene.add(bubble);
  this.all.push({g:ringsGeo,m:ringsMat});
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
  this.membrane.ink.value.copy(a);
 }
 resize(w:number,h:number){const ratio=Math.min(devicePixelRatio,1.5);this.renderer.setPixelRatio(ratio);this.renderer.setSize(Math.max(1,w),Math.max(1,h));this.camera.aspect=Math.max(.2,w/Math.max(1,h));this.camera.fov=this.camera.aspect<1?62:54;this.camera.updateProjectionMatrix();this.shared.pixelRatio.value=ratio;this.shared.aspectScale.value=Math.min(1,this.camera.aspect);const half=Math.tan(this.camera.fov*Math.PI/360);this.shared.halfHeight.value=half;this.shared.halfWidth.value=half*this.camera.aspect;}
 draw(time:number,a:Pulse,b:Pulse,presence=.65,profile=0,outputLevel=0){
  const dt=this.lastTime?Math.max(0,Math.min(.075,time-this.lastTime)):.016;this.lastTime=time;
  const smooth=1-Math.exp(-dt*3.6);this.opening+=(Math.max(0,Math.min(1,presence))-this.opening)*smooth;
  this.targetCharacter=profile*.85;this.character+=(this.targetCharacter-this.character)*(1-Math.exp(-dt*1.3));
  const meet=Math.min(this.horizons[0].memory,this.horizons[1].memory)*this.opening;
  this.age+=dt;if(!this.reduced){this.advance+=dt*.48;}
  this.shared.travel.value=this.advance;this.shared.clock.value=this.age;
  const level=this.shared.globalLevel;const target=Math.max(0,Math.min(1,outputLevel));level.value+=(target-level.value)*(1-Math.exp(-dt*(target>level.value?2.6:1.15)));
  this.shared.aperture.value=.9+this.opening*3.15;this.shared.presence.value=this.opening;this.shared.meet.value=meet;this.shared.character.value=this.character;
  for(let k=0;k<2;k++){
   const p=k?b:a,h=this.horizons[k],v=h.uniforms;
   h.memory+=(p.energy-h.memory)*(1-Math.exp(-dt*(p.energy>h.memory?1.25:.65)));
   h.accent+=(Math.min(1,p.energy*.65+p.density*.35)-h.accent)*(1-Math.exp(-dt*1.1));
   if(!this.reduced)h.phase+=dt*(.24+v.energy.value*.95+h.memory*.32);
   const ease=1-Math.exp(-dt*3.4);const attack=1-Math.exp(-dt*(p.energy>v.energy.value?8.5:2.8));v.energy.value+=(p.energy-v.energy.value)*attack;v.density.value+=(p.density-v.density.value)*ease;v.pitch.value+=(p.pitch-v.pitch.value)*ease;v.memory.value=h.memory;v.accent.value=h.accent;v.phase.value=h.phase+this.character;
  }
  // Slow camera drift, not a spin; the vanishing point remains visible.
  this.camera.position.set(0,0,0);
  this.camera.lookAt(0,0,-12);
  this.renderer.render(this.scene,this.camera);
 }
 dispose(){for(const {g,m} of this.all){g.dispose();m.dispose();}this.renderer.dispose();this.renderer.domElement.remove();}
}
