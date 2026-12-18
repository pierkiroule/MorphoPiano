import {particles} from './particles.ts';
import type {Morph} from './morph';
export type Pulse={energy:number;pitch:number;density:number};
export const calm=():Pulse=>({energy:0,pitch:.5,density:0});
export const ATELIER=[
 {name:'Velours',edition:'01',material:'Brume',color:'#e4c4a4',light:'#fff0df'},
 {name:'Ressac',edition:'02',material:'Marée',color:'#9ac9dc',light:'#e5faff'},
 {name:'Prisme',edition:'03',material:'Strates',color:'#c3a9ed',light:'#f6e5ff'},
 {name:'Éclipse',edition:'04',material:'Rémanence',color:'#e3ae74',light:'#ffddaf'},
 {name:'Floraison',edition:'05',material:'Pulsation',color:'#e5a099',light:'#ffe5dc'},
 {name:'Sillage',edition:'06',material:'Halo',color:'#a9b9f1',light:'#e1e9ff'}
, {name:'Archipel',edition:'07',material:'Îles',color:'#66daca',light:'#dbfff7'},
 {name:'Pluie',edition:'08',material:'Gouttes',color:'#7ebaff',light:'#f1f8ff'},
 {name:'Vestige',edition:'09',material:'Mémoire',color:'#d5a5bb',light:'#fff0f8'},
 {name:'Pulsar',edition:'10',material:'Battement',color:'#ff8766',light:'#fff1d7'},
 {name:'Aurore',edition:'11',material:'Voile',color:'#a9dd94',light:'#f0ffe5'},
 {name:'Balancier',edition:'12',material:'Oscillation',color:'#f8cc71',light:'#fff8df'},
 ...['Cachemire','Ivoire','Acajou','Sépia','Polaroïd','Fantôme','Spirale','Ressac','Métronome brisé','Fêlure','Pixel','Rémanence'].map((name,i)=>({name,edition:String(i+1).padStart(2,'0'),material:['Feutre','Bois','Bois','Mémoire','Mémoire','Mémoire','Mouvement','Mouvement','Mouvement','Fracture','Fracture','Fracture'][i],color:['#e8c097','#f4e3ce','#de906b','#dfb982'][i%4],light:'#fff4df'}))
,...particles.map(([name],i)=>({name,edition:String(i+1).padStart(2,'0'),material:name,color:['#e9d8bd','#a6e3dd','#b7cafa','#d89d83'][i%4],light:'#fff7dd'}))
] as const;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
type Ripple={reply?:boolean;x:number;power:number;age:number};
const tint=(a:string,b:string,t:number)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
export function orizonColor(m:Morph,i:number){return tint(ATELIER[m.family??i].color,ATELIER[m.family2??m.family??i].color,m.visualBlend??0);}
export class Sunset{
 canvas=document.createElement('canvas');private ctx:CanvasRenderingContext2D;private w=1;private h=1;private last=0;private time=0;private opening=0;private energy=0;private pedal=0;private ripples:Ripple[]=[];reduced=false;
 constructor(host:HTMLElement){const ctx=this.canvas.getContext('2d');if(!ctx)throw Error('Canvas indisponible');this.ctx=ctx;this.canvas.setAttribute('aria-hidden','true');host.appendChild(this.canvas);}
 resize(w:number,h:number,dpr=Math.min(window.devicePixelRatio||1,2)){this.w=Math.max(1,w);this.h=Math.max(1,h);this.canvas.width=Math.round(this.w*dpr);this.canvas.height=Math.round(this.h*dpr);this.canvas.style.width=this.w+'px';this.canvas.style.height=this.h+'px';this.ctx.setTransform(dpr,0,0,dpr,0,0);}
 note(n:number,v:number){this.energy=clamp(this.energy+.25*v/127);this.ripples.push({x:clamp((n-21)/87),power:v/127,age:0});if(this.ripples.length>48)this.ripples.shift();}
 response(n:number,v:number){this.ripples.push({x:clamp((n-21)/87),power:clamp(v/48),age:0,reply:true});if(this.ripples.length>48)this.ripples.shift();}
 sustain(on:boolean){this.pedal=on?1:0;}
 resetNotes(){this.pedal=0;this.energy=0;this.ripples=[];}
 draw(t:number,p:Pulse,mix:number,profile:number,audio:number,held:number,m?:Morph){
  const g=this.ctx,w=this.w,h=this.h,dt=this.last?Math.min(.08,Math.max(0,t-this.last)):.016;this.last=t;this.time+=dt*(this.reduced?0:1);const q=this.time;
  const id=m?.family??profile,id2=m?.family2??id,family=id%6,other=id2%6,blend=m?.visualBlend??0,a=ATELIER[id],b=ATELIER[id2],color=tint(a.color,b.color,blend),light=tint(a.light,b.light,blend);
  this.energy*=Math.exp(-dt*(this.pedal?.5:1.55));const e=clamp(Math.max(p.energy,this.energy,audio*.7)),target=clamp(mix);
  this.opening+=(target-this.opening)*(1-Math.exp(-dt*5));const o=this.reduced?target:this.opening;
  for(const r of this.ripples)r.age+=dt*(this.pedal?.42:1);this.ripples=this.ripples.filter(r=>r.age<6);
  g.clearRect(0,0,w,h);g.fillStyle='#0c0d12';g.fillRect(0,0,w,h);const y=h*.5;
  const glow=g.createRadialGradient(w/2,y,0,w/2,y,Math.max(w*.65,h*.65));glow.addColorStop(0,color+'30');glow.addColorStop(.48,color+'0b');glow.addColorStop(1,'#0c0d1200');g.fillStyle=glow;g.fillRect(0,0,w,h);
  // Perspective projection of a rotating shell. No texture maps or light model.
  const R=Math.min(w,h)*.305,pi=Math.PI,T=2*pi,sin=Math.sin,cos=Math.cos;
  const motion=this.reduced?0:1,beat=e*motion,fade=o;
  const yaw=q*.096+family*.65,tilt=.22+motion*(.12*sin(q*.24)+.17*o);
  const ct=cos(tilt),st=sin(tilt),zoom=1+motion*(.028*sin(q*.28)+o*.09);
  const cx=w*.5,cy=y;
  const radius=R*zoom*(1+.045*beat),pitch=clamp(p.pitch);
  const lobes=[2,3,6,2,5,4][family],phase=q*[.35,.72,.44,.27,.54,.88][family];
  const halo=(x:number,yy:number,rx:number,ry:number,strength:number)=>{
   g.save();g.translate(x,yy);g.scale(rx,ry);const z=g.createRadialGradient(0,0,0,0,0,1);
   z.addColorStop(0,light+'bb');z.addColorStop(.21,color+'75');z.addColorStop(.64,color+'1c');z.addColorStop(1,color+'00');
   g.globalAlpha=strength;g.fillStyle=z;g.fillRect(-1,-1,2,2);g.restore();
  };
  g.save();g.globalCompositeOperation='lighter';
  halo(cx,y,w*.55,R*(.14+.26*o),.17+.31*o+.13*beat);
  halo(cx,cy,R*1.77,R*(.09+1.66*o),o*(.28+.18*beat));
  // A receding floor of points. Each strike sends a wave across its register.
  const cols=w<550?82:125,rows=w<550?22:31;
  g.fillStyle=color;
  for(let j=0;j<rows;j++){
   const depth=(j+.5)/rows,near=depth*depth;
   g.globalAlpha=o*(.36+.2*beat)*(1-depth*.9);
   for(let i=0;i<cols;i++){
    const u=(i+.5*(j%2))/cols,xx=cx+(u-.5)*w*(1+near*.66)+motion*near*R*.26*sin(q*.17);
    const crest=sin(14*u+phase-7*depth)*cos(8*u-4*depth+phase*.6);
    const yy=y-near*h*.41+R*(.018+o*.075+beat*.055)*crest*(.35+depth);
    const size=.6+near*.86;g.fillRect(xx,yy,size,size);
   }
  }
  if(fade>.002){
   // A narrow rim and sparse radial flares keep the silhouette readable.
   const rx=radius*1.02,ry=rx*o;
   for(let j=0;j<90;j++){
    const angle=pi*(j+.5)/90,dx=cos(angle)*rx,dy=-sin(angle)*ry;
    const shimmer=.5+.5*sin(j*91.73+phase*2);
    const reach=1+o*(.04+.26*shimmer**4+.15*beat);
    g.strokeStyle=light;g.lineWidth=.65;g.globalAlpha=o*o*(.065+.23*shimmer**3);
    g.beginPath();g.moveTo(cx+dx,cy+dy);g.lineTo(cx+dx*reach,cy+dy*reach);g.stroke();
   }
   g.beginPath();g.ellipse(cx,cy,rx,ry,0,pi,T);
   g.lineWidth=1.1;g.globalAlpha=o*(.52+.25*beat);g.strokeStyle=light;g.stroke();
   const strands=[32,26,16,30,31,20][family],steps=family===2?10:84;
   const spread=(1-o)**3*Math.max(0,w*.39-radius);
   const twirl=[.12,.5,.08,.04,.32,.6][family];
   for(let j=0;j<strands;j++){
    const a0=j*pi/strands+yaw;
    g.beginPath();
    for(let i=0;i<=steps;i++){
     const a=T*i/steps,lat=sin(a),ring=cos(a);
     const lon=a0+twirl*sin(lat*3+phase)+.12*beat*lat;
     const swell=sin(lobes*lon+phase+lat*3)*ring;
     const r=1+swell*(.025+beat*.105)+.08*beat*cos(a*5-phase)*Math.exp(-5*Math.abs(lat+pitch*2-1));
     let X=r*ring*cos(lon),Z=r*ring*sin(lon),Y=r*lat;
     const band=j/(strands-1);
     if(family===1){const turn=a+phase*.23;X=cos(turn)*(1.12-.2*band);Y=(band-.5)*1.6+.21*sin(turn*3+band*6-phase);Z=sin(turn)*(.75+.25*band);}
     if(family===2){X*=1.1;Y*=1.12;}
     if(family===3){const orbit=.82+.4*band;X=orbit*cos(a);Y=orbit*sin(a);Z=.38*sin(2*a+band*4+phase);Y+=.22*X;}
     if(family===4){const petal=1+.22*cos(a*5+phase+band*3);X=cos(a+band*.6)*petal*(.32+.68*band);Y=sin(a+band*.6)*petal*(.32+.68*band);Z=sin(5*a+phase)*.36;}
     if(family===5){X=cos(a+band*1.3);Y=.82*sin(a*2+phase*.4+band);Z=sin(a+band*1.3);}

     if(id===6){const t=band*T;X=.81*cos(t)+.24*cos(a);Y=.53*sin(t)+.24*sin(a);Z=.45*sin(3*t+phase);}
     if(id===7){X=band*2-1;Y=sin(a)*Math.sqrt(1-X*X);Z=cos(a)*.5+.23*sin(12*band+phase);}
     if(id===8){X=cos(a)*(.2+band);Y=sin(a)*(.2+band);Z=cos(phase+5*band)*.5;X+=.23*Z;}
     if(id===9){X=cos(a)*(1+.15*sin(phase*3+band*6));Y=sin(a)*(.25+.75*band);Z=sin(a*3+phase)*band*.45;}
     if(id===10){X=cos(a);Y=.6*sin(a*2+phase+band*2)+band-.5;Z=sin(a);}
     if(id===11){X=cos(a)*.56+(j%2?.48:-.48);Y=sin(a)*(.3+.65*band);Z=.45*cos(a+phase);}
     const depth=Y*st+Z*ct,scale=4.8/(4.8-depth);
     const xx=cx+X*scale*(radius+spread),yy=cy+(Y*ct-Z*st)*scale*radius*fade+R*.08*o*sin(X*7+phase)*fade;
     if(i)g.lineTo(xx,yy);else g.moveTo(xx,yy);
    }
    g.strokeStyle=j%6===0?light:color;g.lineWidth=j%6===0?.85:.48;
    g.globalAlpha=(j%6===0?.44:.21)*Math.sqrt(fade);g.stroke();
   }
   // Fibonacci shell, depth-binned glints, independent from frame rate.
   const N=w<550?900:1750;
   for(let i=0;i<N;i++){
    const v=1-2*(i+.5)/N,k=Math.sqrt(1-v*v),angle=i*2.39996323+yaw+phase*.13;
    const orbit=1+.1*sin(i*35.4+phase)+beat*.23*sin(i*3.2+phase);
    const X=k*cos(angle)*orbit,Z=k*sin(angle)*orbit,Y=v*orbit;
    const depth=Y*st+Z*ct,scale=4.8/(4.8-depth);
    const size=.7+.5*depth+(i%29===0?.95:0);
    g.globalAlpha=(.36+.2*depth)*fade;g.fillStyle=i%8?color:light;
    g.fillRect(cx+X*scale*(radius+spread),cy+(Y*ct-Z*st)*scale*radius*fade,size,size);
   }
  }
  for(const r of this.ripples.slice(-12)){
   const power=o*r.power*Math.exp(-r.age*1.6)*motion;
   if(power<.02)continue;
   const xx=w*(.08+.84*r.x);
   if(id>=24&&r.reply){
    const phi=r.age*(1.3+id%4)+r.x*T;
    const px=w*.5+R*(id===28?cos(phi)*.72:(r.x-.5)*1.75);
    const py=y-R*(.18+r.x*.65+r.age*.22);
    halo(px,py,R*.16,R*.16,power);
    g.fillStyle=light;
    for(let j=0;j<13;j++){
     g.globalAlpha=power*(1-j/15);
     const radius=R*r.age*.034*j;
     g.fillRect(px+radius*cos(phi+j*2.4),py+radius*sin(phi+j*2.4),2,2);
    }
    continue;
   }
   if(r.reply){
    const lift=R*(.08+.64*r.age),reach=R*(.14+r.age*.58);
    halo(xx,y-lift,reach,reach*.54,power*.85);
    g.strokeStyle=light;g.globalAlpha=power*.82;g.lineWidth=.9;g.beginPath();
    for(let k=0;k<=48;k++){const a=k*T/48,px=xx+cos(a)*reach,py=y-lift+sin(a)*reach*.28; k?g.lineTo(px,py):g.moveTo(px,py);}g.stroke();continue;
   }
   halo(xx,y,R*(.17+r.age*.25),R*.12,power*.76);
   g.fillStyle=light;
   for(let j=0;j<14;j++){
    g.globalAlpha=power*.7;
    g.fillRect(xx+sin(j*27)*R*r.age*.34,y-R*r.age*(.15+.04*j)*r.power,1.3,1.3);
   }
  }
  g.restore();
  const lines=[5,4,6,3,5,7][family],speed=[.5,1.1,.65,.25,1.4,.4][family],amp=Math.min(h*.18,36+e*50)*(.10+beat*.9)*(.28+.72*o);
  function shape(k:number,u:number,j:number){const ph=q*speed+j*.45;switch(k){case 0:return Math.sin(u*11+ph)*.6+Math.sin(u*23-ph*.5)*.22;case 1:return Math.sin(u*24-ph*1.6)*.65+Math.sin(u*9+ph)*.35;case 2:return Math.sin(u*18+ph)*Math.cos(u*8-ph*.4);case 3:return Math.sin(u*7+ph)*.5+Math.sin(u*39-ph)*.12;case 4:return Math.sin(u*19+ph)*(.5+.5*Math.sin(u*8+ph));default:return Math.sin(u*9+ph)*.55+Math.sin(u*29-ph*.7)*.32;}}
  const fronts=new Float32Array(161);
  if(!this.reduced)for(const r of this.ripples){const f=r.age*.18,weight=r.power*.18*Math.exp(-r.age*.8);for(let i=0;i<=160;i++){const d=Math.abs(i/160-r.x)-f;fronts[i]+=sin(d*47)*Math.exp(-Math.abs(d)*18)*weight;}}
  for(let j=0;j<lines;j++){g.beginPath();for(let i=0;i<=160;i++){const u=i/160,x=u*w,env=Math.pow(Math.sin(Math.PI*u),.65);let wave=shape(family,u,j)*(1-blend)+shape(other,u,j)*blend;wave+=fronts[i];
   const yy=y-env*(j*1.4*o+Math.abs(wave)*amp*(1-j/lines*.6));i?g.lineTo(x,yy):g.moveTo(x,yy);}
   g.strokeStyle=color;g.globalAlpha=(.15+o*.85)*(j===Math.floor(lines/2)?.56:.13+e*.18);g.lineWidth=j===Math.floor(lines/2)?1.6:.65;g.shadowColor=color;g.shadowBlur=8*e*o;g.stroke();}
  // Reflect the rendered upper hemisphere in physical pixels, including note trails.
  g.globalAlpha=1;g.shadowBlur=0;
  const surface=g.canvas;
  if(surface?.height>1){
   const half=Math.floor(surface.height/2);
   g.save();g.setTransform(1,0,0,-1,0,surface.height);
   g.drawImage(surface,0,0,surface.width,half,0,0,surface.width,half);
   g.restore();
  }
  const axis=g.createLinearGradient(0,y,w,y);
  axis.addColorStop(0,color+'00');axis.addColorStop(.24,color+'aa');
  axis.addColorStop(.5,light);axis.addColorStop(.76,color+'aa');axis.addColorStop(1,color+'00');
  g.save();g.strokeStyle=axis;g.lineWidth=1;g.shadowColor=color;g.shadowBlur=4+o*8;
  g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();g.restore();
 }
 dispose(){this.canvas.remove();}
}

