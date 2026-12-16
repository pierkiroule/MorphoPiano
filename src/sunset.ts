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
] as const;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
type Ripple={x:number;power:number;age:number};
const tint=(a:string,b:string,t:number)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
export function orizonColor(m:Morph,i:number){return tint(ATELIER[m.family??i].color,ATELIER[m.family2??m.family??i].color,m.visualBlend??0);}
export class Sunset{
 canvas=document.createElement('canvas');private ctx:CanvasRenderingContext2D;private w=1;private h=1;private last=0;private time=0;private opening=0;private energy=0;private pedal=0;private ripples:Ripple[]=[];reduced=false;
 constructor(host:HTMLElement){const ctx=this.canvas.getContext('2d');if(!ctx)throw Error('Canvas indisponible');this.ctx=ctx;this.canvas.setAttribute('aria-hidden','true');host.appendChild(this.canvas);}
 resize(w:number,h:number,dpr=Math.min(window.devicePixelRatio||1,2)){this.w=Math.max(1,w);this.h=Math.max(1,h);this.canvas.width=Math.round(this.w*dpr);this.canvas.height=Math.round(this.h*dpr);this.canvas.style.width=this.w+'px';this.canvas.style.height=this.h+'px';this.ctx.setTransform(dpr,0,0,dpr,0,0);}
 note(n:number,v:number){this.energy=clamp(this.energy+.25*v/127);this.ripples.push({x:clamp((n-21)/87),power:v/127,age:0});if(this.ripples.length>48)this.ripples.shift();}
 sustain(on:boolean){this.pedal=on?1:0;}
 resetNotes(){this.pedal=0;this.energy=0;this.ripples=[];}
 draw(t:number,p:Pulse,mix:number,profile:number,audio:number,held:number,m?:Morph){
  const g=this.ctx,w=this.w,h=this.h,dt=this.last?Math.min(.08,Math.max(0,t-this.last)):.016;this.last=t;this.time+=dt*(this.reduced?.12:1);const q=this.time;
  const family=m?.family??profile%6,other=m?.family2??family,blend=m?.visualBlend??0,a=ATELIER[family],b=ATELIER[other],color=tint(a.color,b.color,blend),light=tint(a.light,b.light,blend);
  this.energy*=Math.exp(-dt*(this.pedal?.5:1.55));const e=clamp(Math.max(p.energy,this.energy,audio*.7)),target=clamp(mix);
  this.opening+=(target-this.opening)*(1-Math.exp(-dt*5));const o=this.reduced?target:this.opening;
  for(const r of this.ripples)r.age+=dt*(this.pedal?.42:1);this.ripples=this.ripples.filter(r=>r.age<6);
  g.clearRect(0,0,w,h);g.fillStyle='#0c0d12';g.fillRect(0,0,w,h);const y=h*.53,rad=Math.min(w,h)*.225;
  const glow=g.createRadialGradient(w/2,y,0,w/2,y,Math.max(w*.65,h*.65));glow.addColorStop(0,color+'30');glow.addColorStop(.48,color+'0b');glow.addColorStop(1,'#0c0d1200');g.fillStyle=glow;g.fillRect(0,0,w,h);
  const cy=y-rad*(1-o)*.65,rx=rad*(1+o*.5),ry=Math.max(1,rad*(1-o*.985));
  if(o<.99){g.save();g.globalAlpha=1-o*.78;const sun=g.createLinearGradient(0,cy-ry,0,cy+ry);sun.addColorStop(0,light);sun.addColorStop(.55,color);sun.addColorStop(1,color+'30');g.fillStyle=sun;g.shadowColor=color;g.shadowBlur=22+e*18;g.beginPath();for(let i=0;i<=128;i++){const ang=i/128*Math.PI*2,noise=1+(.008+e*.02)*Math.sin(ang*5+q*.8);const x=w/2+Math.cos(ang)*rx*noise,yy=cy+Math.sin(ang)*ry*noise;i?g.lineTo(x,yy):g.moveTo(x,yy);}g.closePath();g.fill();g.restore();}
  const lines=[5,4,6,3,5,7][family],speed=[.5,1.1,.65,.25,1.4,.4][family],amp=Math.min(h*.18,36+e*50)*(.12+e*.88)*o;
  function shape(k:number,u:number,j:number){const ph=q*speed+j*.45;switch(k){case 0:return Math.sin(u*11+ph)*.6+Math.sin(u*23-ph*.5)*.22;case 1:return Math.sin(u*24-ph*1.6)*.65+Math.sin(u*9+ph)*.35;case 2:return Math.sin(u*18+ph)*Math.cos(u*8-ph*.4);case 3:return Math.sin(u*7+ph)*.5+Math.sin(u*39-ph)*.12;case 4:return Math.sin(u*19+ph)*(.5+.5*Math.sin(u*8+ph));default:return Math.sin(u*9+ph)*.55+Math.sin(u*29-ph*.7)*.32;}}
  for(let j=0;j<lines;j++){g.beginPath();for(let i=0;i<=160;i++){const u=i/160,x=u*w,env=Math.pow(Math.sin(Math.PI*u),.65);let wave=shape(family,u,j)*(1-blend)+shape(other,u,j)*blend;for(const r of this.ripples){const d=Math.abs(u-r.x),front=r.age*.18;wave+=Math.sin((d-front)*47)*Math.exp(-Math.abs(d-front)*18-r.age*.8)*r.power*.18;}
   const yy=y+(j-(lines-1)/2)*(2+o*3)+wave*amp*env*(1-j/lines*.6);i?g.lineTo(x,yy):g.moveTo(x,yy);}
   g.strokeStyle=color;g.globalAlpha=(.15+o*.85)*(j===Math.floor(lines/2)?.92:.18+e*.22);g.lineWidth=j===Math.floor(lines/2)?1.6:.65;g.shadowColor=color;g.shadowBlur=8*e*o;g.stroke();}
  g.globalAlpha=1;g.shadowBlur=0;const haze=g.createLinearGradient(0,y,0,y+h*.28);haze.addColorStop(0,color+'15');haze.addColorStop(1,color+'00');g.fillStyle=haze;g.globalAlpha=o;g.fillRect(0,y,w,h*.28);g.globalAlpha=1;
 }
 snapshot(name:string){this.canvas.toBlob(blob=>{if(!blob)return;const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='pianOrizon-'+name.replace(/[^\p{L}\p{N}-]/gu,'-')+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),1500);});}
 dispose(){this.canvas.remove();}
}

