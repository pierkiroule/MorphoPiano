import * as THREE from 'three';
export type Pulse={energy:number;pitch:number;density:number};
export const calm=():Pulse=>({energy:0,pitch:.5,density:0});
// Curated material identities. Order follows MORPHS, not palette indexes.
export const ATELIER=[
 {name:'Velvet',edition:'01',material:'Soie sculptée',color:'#e4d3bb',light:'#fff4db'},
 {name:'Mercury',edition:'02',material:'Métal liquide',color:'#a9c2d5',light:'#eff9ff'},
 {name:'Prism',edition:'03',material:'Cristal irisé',color:'#b8a7db',light:'#f6dbff'},
 {name:'Obsidian',edition:'04',material:'Pierre noire & or',color:'#8e7555',light:'#f5c984'},
 {name:'Bloom',edition:'05',material:'Cuivre organique',color:'#c69071',light:'#ffe0b0'},
 {name:'Nebula',edition:'06',material:'Poussière stellaire',color:'#9fbddc',light:'#dcecff'}
] as const;
const vertex=`
uniform float uTime,uMix,uEnergy,uBass,uTreble,uDensity,uSustain;
uniform float uForms[6];
varying vec3 vView;varying vec3 vObject;varying vec3 vBase;
float n3(vec3 p){return sin(p.x+sin(p.y*1.17))*sin(p.z+sin(p.x*.8));}
vec3 shape(vec3 n){
 float t=uTime*.35, a=atan(n.z,n.x), b=acos(clamp(n.y,-1.,1.)), s=sin(b);
 float energy=uEnergy;float m=uMix;
 // Six distinct closed volumes; no lines, rings or template equalizer.
 float silk=1.+.22*sin(5.*a+2.6*b+1.4*sin(2.*b+t))*s*s+.095*sin(11.*b-2.*a+t)*s*s;
 vec3 velvet=vec3(n.x*1.02,n.y*1.04,n.z)*silk;
 float liquid=1.+.22*n3(n*3.4+vec3(t,-t*.7,t*.4))+.12*n3(n*6.2-t*.5);
 vec3 mercury=n*liquid;mercury.y*=1.14;
 float hex=max(abs(n.x),max(abs(.5*n.x+.866*n.z),abs(.5*n.x-.866*n.z)));float prism=1./max(max(hex*1.16,abs(n.y)*.86),.83*(hex+abs(n.y)));vec3 crystal=n*prism;crystal.y*=1.16;
 float stone=1.+.20*n3(n*5.7)+.09*n3(n*11.4);
 vec3 obsidian=vec3(n.x*1.1,n.y*.95,n.z)*stone;
 float petal=pow(.5+.5*cos(7.*a+1.6*b+t*.4),2.6)*s*s;
 vec3 bloom=n*(.84+.48*petal+.16*sin(3.*b+t)*s);bloom.y*=.95;
 float cloud=1.+.25*n3(n*3.8+t*.6)+.10*n3(n*8.2-t);
 vec3 nebula=n*cloud;nebula.x*=1.16;
 vec3 v=velvet*uForms[0]+mercury*uForms[1]+crystal*uForms[2]+obsidian*uForms[3]+bloom*uForms[4]+nebula*uForms[5];
 v=mix(n*.74,v,m);
 float ripple=sin(14.*b+5.*a-uTime*2.7)*s*s;
 v*=1.+energy*(.055+.065*m)*ripple+.07*uBass+.025*uSustain;v+=n*m*uDensity*.045*sin(8.*a+9.*b)*s*s;
 v+=n*m*(.022+.037*uTreble)*sin(21.*a+17.*b+t)*s*s;
 return v;
}
void main(){vBase=normalize(position);vec3 p=shape(vBase);vObject=p;vec4 mv=modelViewMatrix*vec4(p,1.);vView=-mv.xyz;gl_Position=projectionMatrix*mv;}
`;
const fragment=`
uniform vec3 uColor,uLight;
uniform float uForms[6],uEnergy,uTime,uMix,uTreble;
varying vec3 vView;varying vec3 vObject;varying vec3 vBase;
void main(){
 // Derivative normals reflect the actual deformed surface, not the original sphere.
 vec3 N=normalize(cross(dFdx(-vView),dFdy(-vView)));
 vec3 V=normalize(vView);if(dot(N,V)<0.)N=-N;
 vec3 L=normalize(vec3(-.72,.85,.85));vec3 F=normalize(vec3(.86,-.16,.65));vec3 B=normalize(vec3(.15,.55,-1.));
 float metal=.12*uForms[0]+.93*uForms[1]+.50*uForms[2]+.32*uForms[3]+.65*uForms[4]+.08*uForms[5];
 float gloss=24.*uForms[0]+125.*uForms[1]+72.*uForms[2]+36.*uForms[3]+49.*uForms[4]+12.*uForms[5];
 float diff=max(0.,dot(N,L)),fill=max(0.,dot(N,F)),rim=pow(1.-max(0.,dot(N,V)),2.7);
 vec3 R=reflect(-V,N);
 float sy=(R.y-.45)*5.,sx=(R.x+.65)*7.;float studio=exp(-sy*sy)*smoothstep(-.85,-.10,R.x)+.62*exp(-sx*sx)*smoothstep(-.4,.4,R.y);
 float spec=pow(max(0.,dot(N,normalize(L+V))),gloss)*1.7+pow(max(0.,dot(N,normalize(F+V))),gloss*.6)*.52;
 float grain=sin(vObject.x*83.+sin(vObject.z*49.))*sin(vObject.y*91.);
 float folds=.5+.5*sin(28.*vObject.y+7.*vObject.x);
 float veins=pow(.5+.5*sin(24.*vObject.x+11.*vObject.y+6.*sin(vObject.z*7.)),18.);
 vec3 color=uColor*(.085+.60*diff+.22*fill)*(1.-metal*.55);
 color+=mix(vec3(.65,.70,.78),uLight,.55)*studio*metal*.70;
 color+=uLight*(spec*(.19+metal*.82)+rim*(.20+.27*uForms[2]+.29*uForms[5]));
 color+=uColor*folds*.055*uForms[0]+uLight*veins*.19*uForms[3];
 color+=uLight*.08*max(0.,dot(N,B));color*=1.+grain*.045*(uForms[0]+uForms[3]);
 color=mix(color,color*.38+uLight*rim*.23,uForms[5]*.65);color=mix(vec3(.32,.33,.35)*(.55+diff*.45)+uLight*spec*.12,color,smoothstep(0.,.75,uMix));
 color+=uLight*rim*uEnergy*.14;
 // Controlled highlight rolloff, rather than a neon bloom wash.
 color=color/(1.+color*.48);
 gl_FragColor=vec4(color,1.-uForms[5]*uMix*.62);
 #include <colorspace_fragment>
}
`;
const dustVertex=`
attribute vec3 seed;
uniform float uTime,uEnergy,uMix,uDensity,uSustain,uForms[6],uDpr;
varying float vAlpha;varying float vTint;
void main(){
 float a=seed.x*6.2831853+uTime*(.025+seed.z*.055),y=seed.y*2.-1.,s=sqrt(max(0.,1.-y*y));
 vec3 n=vec3(cos(a)*s,y,sin(a)*s);
 float ring=mix(1.1+seed.z*.95+.15*sin(seed.x*39.+uTime*.3),.25+pow(seed.z,.4)*1.62,uForms[5]);
 ring+=uMix*(uEnergy*.22+uSustain*.10)*(.4+seed.y);
 vec3 p=n*ring; p.y*=.88+.20*uForms[5];
 p+=.08*sin(p.yzx*4.+uTime*.6+seed.z*20.);
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
 gl_PointSize=clamp((1.1+seed.z*1.5+uEnergy*.6)*uDpr*4.5/max(2.,-mv.z),1.,4.);
 float gate=smoothstep(.03,.24,uMix);
 vAlpha=gate*(.11+.18*uEnergy+.24*uForms[5])*(.3+.7*seed.z)*smoothstep(.07,.20,seed.y)*(1.-smoothstep(.83,1.,seed.y));
 vTint=seed.z;
}
`;
const dustFragment=`
uniform vec3 uColor,uLight;varying float vAlpha;varying float vTint;
void main(){float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*5.)*(1.-smoothstep(.65,1.,r));gl_FragColor=vec4(mix(uColor,uLight,vTint),vAlpha*a);}
`;
const clamp=(x:number)=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
export class Sculpture{
 renderer:THREE.WebGLRenderer;scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(42,1,.1,30);
 reduced=false;private elapsed=0;private last=0;private target=0;private forms=new Float32Array([1,0,0,0,0,0]);private group=new THREE.Group();
 private shared={uTime:{value:0},uMix:{value:.85},uEnergy:{value:0},uBass:{value:0},uTreble:{value:0},uDensity:{value:0},uSustain:{value:0},uForms:{value:this.forms},uColor:{value:new THREE.Color(ATELIER[0].color)},uLight:{value:new THREE.Color(ATELIER[0].light)},uDpr:{value:1}};
 private geometry:THREE.BufferGeometry;private material:THREE.ShaderMaterial;private dustGeo:THREE.BufferGeometry;private dustMat:THREE.ShaderMaterial;
 private strike=0;private bass=0;private treble=0;private pedal=0;private disposed=false;private resizeWidth=0;private resizeHeight=0;
 constructor(host:HTMLElement){
  const mobile=matchMedia('(pointer: coarse)').matches||innerWidth<700;
  this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:!mobile,powerPreference:'high-performance'});
  this.renderer.setClearColor(0x000000,0);this.renderer.outputColorSpace=THREE.SRGBColorSpace;host.appendChild(this.renderer.domElement);
  this.camera.position.set(0,0,5.6);this.scene.add(this.group);
  this.geometry=new THREE.SphereGeometry(1,mobile?144:220,mobile?100:156);
  this.material=new THREE.ShaderMaterial({uniforms:this.shared,vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:true});
  const mesh=new THREE.Mesh(this.geometry,this.material);mesh.frustumCulled=false;this.group.add(mesh);
  const count=mobile?1800:5200,seeds=new Float32Array(count*3),positions=new Float32Array(count*3);let s=419;
  for(let i=0;i<seeds.length;i++){s=(Math.imul(s,1664525)+1013904223)>>>0;seeds[i]=s/4294967296;}
  this.dustGeo=new THREE.BufferGeometry();this.dustGeo.setAttribute('position',new THREE.BufferAttribute(positions,3));this.dustGeo.setAttribute('seed',new THREE.BufferAttribute(seeds,3));
  this.dustMat=new THREE.ShaderMaterial({uniforms:this.shared,vertexShader:dustVertex,fragmentShader:dustFragment,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  const dust=new THREE.Points(this.dustGeo,this.dustMat);dust.frustumCulled=false;this.group.add(dust);
 }
 note(n:number,v:number){const power=clamp(v/127);this.strike=clamp(this.strike+power*.42);this.bass=clamp(this.bass+power*clamp((66-n)/42)*.48);this.treble=clamp(this.treble+power*clamp((n-48)/52)*.5);}
 sustain(on:boolean){this.pedal=on?1:0;}
 resetNotes(){this.strike=0;this.bass=0;this.treble=0;this.pedal=0;}
 resize(w:number,h:number){if(w===this.resizeWidth&&h===this.resizeHeight)return;this.resizeWidth=w;this.resizeHeight=h;const dpr=Math.min(devicePixelRatio,1.6);this.renderer.setPixelRatio(dpr);this.renderer.setSize(Math.max(1,w),Math.max(1,h));this.shared.uDpr.value=dpr;this.camera.aspect=Math.max(.35,w/Math.max(1,h));this.camera.position.z=this.camera.aspect<1?5.8/Math.min(1,this.camera.aspect+.20):5.6;this.camera.updateProjectionMatrix();}
 draw(time:number,p:Pulse,mix:number,profile:number,audio:number,held:number){
  if(this.disposed)return;const dt=this.last?Math.min(.075,Math.max(0,time-this.last)):.016;this.last=time;this.elapsed+=dt*(this.reduced?.12:1);
  this.target=Math.max(0,Math.min(5,Math.round(profile)));const ease=1-Math.exp(-dt*2.6);
  for(let i=0;i<6;i++)this.forms[i]+=((i===this.target?1:0)-this.forms[i])*ease;
  const u=this.shared,art=ATELIER[this.target];u.uColor.value.lerp(new THREE.Color(art.color),ease);u.uLight.value.lerp(new THREE.Color(art.light),ease);
  const smooth=(x:{value:number},target:number,rate:number)=>{x.value+=(target-x.value)*(1-Math.exp(-dt*rate));};
  this.strike*=Math.exp(-dt*2.6);this.bass*=Math.exp(-dt*.9);this.treble*=Math.exp(-dt*1.8);
  smooth(u.uEnergy,clamp(Math.max(p.energy*.72,this.strike,audio*.84)),5.5);smooth(u.uMix,clamp(mix),4);smooth(u.uBass,this.bass,3);smooth(u.uTreble,this.treble,5);smooth(u.uDensity,clamp(held/6),3);smooth(u.uSustain,this.pedal,1.5);
  u.uTime.value=this.elapsed;
  this.group.rotation.y=this.elapsed*.12;this.group.rotation.x=.14*Math.sin(this.elapsed*.27);this.group.rotation.z=.10*Math.sin(this.elapsed*.19);
  const breathing=1+.022*Math.sin(this.elapsed*.8)+u.uEnergy.value*.06;this.group.scale.setScalar(breathing);
  this.renderer.render(this.scene,this.camera);
 }
 snapshot(name:string){if(this.disposed)return;this.renderer.render(this.scene,this.camera);const src=this.renderer.domElement,c=document.createElement('canvas');c.width=1080;c.height=1350;const g=c.getContext('2d');if(!g)return;const bg=g.createRadialGradient(540,600,0,540,600,850);bg.addColorStop(0,'#1c1c20');bg.addColorStop(1,'#080809');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);const ratio=Math.min(1060/src.width,920/src.height),w=src.width*ratio,h=src.height*ratio;g.drawImage(src,(1080-w)/2,155+(920-h)/2,w,h);g.fillStyle='#ded1bb';g.font='23px system-ui';g.fillText('M O R P H O P I A N O  •°',64,82);g.fillStyle='#f6f1e8';g.font='68px Georgia';g.fillText(name.slice(0,30),64,1190);g.fillStyle='#b8ad9e';g.font='23px system-ui';g.fillText('ÉTUDE DE MATIÈRE  /  SCULPTURE SONORE',64,1240);c.toBlob(blob=>{if(!blob)return;const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='MorphoPiano-'+name.replace(/[^a-z0-9]/gi,'-')+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),1500);},'image/png');}
 dispose(){if(this.disposed)return;this.disposed=true;this.geometry.dispose();this.material.dispose();this.dustGeo.dispose();this.dustMat.dispose();this.renderer.dispose();this.renderer.domElement.remove();}
}
