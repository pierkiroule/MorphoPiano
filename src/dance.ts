import * as THREE from 'three';
export type Pulse={energy:number;pitch:number;density:number};
export const calm=():Pulse=>({energy:0,pitch:.5,density:0});
export const PALETTES=[{name:'Jade & cuivre',a:'#73d5be',b:'#dba17b'},{name:'Nuit & or',a:'#739ff0',b:'#e9c779'},{name:'Iris & ambre',a:'#baa4f2',b:'#f1ac6d'},{name:'Glace & corail',a:'#a2e3ee',b:'#ed8886'},{name:'Argent & champagne',a:'#aebfd8',b:'#eddbb6'}];
export class Dance{
 renderer:THREE.WebGLRenderer;scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(42,1,.1,100);group=new THREE.Group();
 strands:{geo:THREE.BufferGeometry;mat:THREE.ShaderMaterial;lineGeo:THREE.BufferGeometry;lineMat:THREE.LineBasicMaterial;pos:Float32Array;seeds:Float32Array}[]=[];
 count:number;reduced=false;
 constructor(host:HTMLElement,palette:number){
  this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});this.renderer.setClearColor(0x080a10);host.appendChild(this.renderer.domElement);this.camera.position.z=10;this.scene.add(this.group);this.count=innerWidth<700?6500:12500;
  for(let k=0;k<2;k++){
   const geo=new THREE.BufferGeometry(),pos=new Float32Array(this.count*3),seeds=new Float32Array(this.count*3);
   for(let i=0;i<seeds.length;i++)seeds[i]=Math.random();
   geo.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));
   const weights=new Float32Array(this.count);for(let i=0;i<this.count;i++)weights[i]=.3+seeds[i*3+1]*.7;geo.setAttribute('weight',new THREE.BufferAttribute(weights,1));
   const mat=new THREE.ShaderMaterial({uniforms:{ink:{value:new THREE.Color()},gain:{value:.65},size:{value:3.0},ratio:{value:1}},vertexShader:`attribute float weight;uniform float size;uniform float ratio;varying float w;void main(){w=weight;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(size*ratio*weight*9./(-p.z),1.,7.);}`,fragmentShader:`uniform vec3 ink;uniform float gain;varying float w;void main(){float d=length(gl_PointCoord-.5);float a=exp(-d*d*22.)*(1.-smoothstep(.2,.5,d));gl_FragColor=vec4(ink,a*w*gain);}`,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
   const points=new THREE.Points(geo,mat);points.frustumCulled=false;this.group.add(points);
   const lineGeo=new THREE.BufferGeometry();lineGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(20*95*6),3).setUsage(THREE.DynamicDrawUsage));
   const lineMat=new THREE.LineBasicMaterial({transparent:true,opacity:.08,blending:THREE.AdditiveBlending,depthWrite:false});const threads=new THREE.LineSegments(lineGeo,lineMat);threads.frustumCulled=false;this.group.add(threads);
   this.strands.push({geo,mat,lineGeo,lineMat,pos,seeds});
  }this.palette(palette);
 }
 palette(index:number){const p=PALETTES[index]||PALETTES[0];this.strands.forEach((s,i)=>{const c=new THREE.Color(i?p.b:p.a);s.mat.uniforms.ink.value=c;s.lineMat.color.copy(c);});}
 resize(w:number,h:number){const ratio=Math.min(devicePixelRatio,1.5);this.renderer.setPixelRatio(ratio);this.renderer.setSize(Math.max(1,w),Math.max(1,h));this.camera.aspect=w/Math.max(1,h);this.camera.position.z=w/h<1?Math.max(12,9/(w/h)):10;this.camera.updateProjectionMatrix();this.strands.forEach(s=>s.mat.uniforms.ratio.value=ratio);}
 draw(time:number,a:Pulse,b:Pulse){
  const t=this.reduced?0:time,meet=Math.min(a.energy,b.energy),distance=1.05-.38*meet;
  const point=(u:number,k:number,p:Pulse,angle:number,r:number)=>{
   const phase=u*8.6+t*.43+k*Math.PI,amp=distance+.24*Math.sin(t*.27+u*5+k);
   const x=(u-.5)*7.0+.12*Math.sin(phase*1.7),y=Math.sin(phase)*amp+.42*Math.sin(u*4-t*.36+k*.8),z=Math.cos(phase)*.95+.34*Math.sin(u*9+t*.25);
   const wave=p.energy*.42*(.5+.5*Math.sin(u*20-t*4)),spread=(.07+.22*r+wave)*(.6+.4*Math.sin(Math.PI*u));
   return [x+.035*Math.sin(angle+u*14),y+Math.cos(angle)*spread+(p.pitch-.5)*.8*Math.sin(Math.PI*u),z+Math.sin(angle)*spread];
  };
  this.strands.forEach((s,k)=>{const p=k?b:a;
   for(let i=0;i<this.count;i++){const j=i*3,u=s.seeds[j],ang=s.seeds[j+1]*Math.PI*2+u*12+t*.3*(k?1:-1),r=s.seeds[j+2],v=point(u,k,p,ang,r);s.pos.set(v,j);}
   s.geo.attributes.position.needsUpdate=true;s.mat.uniforms.gain.value=.46+p.energy*.55;s.mat.uniforms.size.value=2.8+p.energy*.9;
   const arr=s.lineGeo.attributes.position.array as Float32Array;let offset=0;
   for(let line=0;line<20;line++){const angle=line*2.39996;let prev=point(0,k,p,angle,line/20);for(let j=1;j<=95;j++){const u=j/95,v=point(u,k,p,angle+u*10,line/20);arr.set(prev,offset);arr.set(v,offset+3);offset+=6;prev=v;}}
   s.lineGeo.attributes.position.needsUpdate=true;s.lineMat.opacity=.055+p.energy*.09;
  });
  this.group.rotation.y=.23*Math.sin(t*.14);this.group.rotation.z=.10*Math.sin(t*.19);this.group.rotation.x=.18*Math.sin(t*.11);
  this.renderer.render(this.scene,this.camera);
 }
 dispose(){this.strands.forEach(s=>{s.geo.dispose();s.mat.dispose();s.lineGeo.dispose();s.lineMat.dispose();});this.renderer.dispose();this.renderer.domElement.remove();}
}
