import React,{useEffect,useRef,useState} from 'react';
import {clampMix,rotation,sector,waveform} from './consoleMath';
import type {PCM} from './edition';
type Gesture={x:number;y:number;angle:number;ring:boolean;value:number;height:number;axis:string;id:number};
export function Crown({index,count,step,mix,select,change,edit,immerse,wake,disabled}:{index:number;count:number;step:(d:number)=>void;mix:number;select:(n:number)=>void;change:(n:number)=>void;edit:()=>void;immerse:()=>void;wake:()=>void;disabled:boolean}){
 const drag=useRef<Gesture|null>(null),timer=useRef(0),last=useRef(-Infinity);
 function cancel(){clearTimeout(timer.current);drag.current=null}
 useEffect(()=>cancel,[]);
 function geometry(e:React.PointerEvent){
  const b=e.currentTarget.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
  const r=Math.hypot(x,y)/Math.min(b.width,b.height);
  return {x,y,angle:Math.atan2(y,x),ring:r>.33&&r<.49,height:b.height};
 }
 return <div className="crown" role="slider" aria-label="Morphose du piano" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(mix*100)} tabIndex={disabled?-1:0}
 onKeyDown={e=>{if(disabled)return;const v=({ArrowUp:mix+.02,ArrowRight:mix+.02,ArrowDown:mix-.02,ArrowLeft:mix-.02,Home:0,End:1} as Record<string,number>)[e.key];if(v!==undefined){e.preventDefault();change(clampMix(v))}}}
 onContextMenu={e=>e.preventDefault()}
 onPointerDown={e=>{
  if(disabled||!e.isPrimary||e.button!==0)return;
  wake();e.currentTarget.setPointerCapture(e.pointerId);
  drag.current={...geometry(e),value:mix,axis:'',id:e.pointerId};
  timer.current=window.setTimeout(()=>{cancel();edit()},610)
 }}
 onPointerMove={e=>{
  const d=drag.current;if(!d||e.pointerId!==d.id||disabled)return;
  const p=geometry(e),dx=p.x-d.x,dy=p.y-d.y;
  if(!d.axis){
   if(Math.hypot(dx,dy)<8)return;
   clearTimeout(timer.current);last.current=-Infinity;
   d.axis=d.ring?'circle':Math.abs(dx)>Math.abs(dy)?'x':'y';
  }
  if(d.axis==='y')change(clampMix(d.value-dy/(.75*d.height)));
  if(d.axis==='circle'){
   d.value=clampMix(d.value+rotation(d.angle,p.angle)/(2*Math.PI));d.angle=p.angle;change(d.value);
  }
 }}
 onLostPointerCapture={cancel} onPointerCancel={cancel}
 onPointerUp={e=>{
  const d=drag.current;if(!d||d.id!==e.pointerId)return;cancel();if(disabled)return;
  const dx=geometry(e).x-d.x;
  if(d.axis==='x'&&Math.abs(dx)>36)step(dx<0?1:-1);
  if(d.axis)return;
  if(d.ring){select(sector(d.angle,count));return}
  const now=performance.now();if(now-last.current<330){immerse();last.current=-Infinity}else last.current=now
 }}>
 <svg viewBox="0 0 200 200" aria-hidden="true">
 <circle cx="100" cy="100" r="80" fill="none" stroke="currentColor" strokeOpacity=".17" strokeWidth=".5"/>
 {Array.from({length:count*5},(_,i)=><g key={i} transform={'rotate('+i*72/count+' 100 100)'}>
 <path d={i%5?'M100 18v2':'M100 14v8'} stroke="currentColor" opacity={i%5?.28:.9} strokeWidth={i%5?.6:1}/>
 {i===index*5&&<circle cx="100" cy="18" r="3" fill="currentColor" className="bead"/>}</g>)}
 <circle cx="100" cy="100" r="74" pathLength="100" strokeDasharray={mix*100+' 100'} strokeWidth="1.2" stroke="currentColor" opacity=".65" fill="none" transform="rotate(-90 100 100)"/>
 </svg></div>
}
export function Recorder({active,start,notes,press,disabled}:{active:boolean;start:React.MutableRefObject<number>;notes:React.MutableRefObject<number[]>;press:()=>void;disabled:boolean}){
 const [tick,refresh]=useState(0);
 useEffect(()=>{if(active){const t=setInterval(()=>refresh(performance.now()),125);return()=>clearInterval(t)}},[active]);
 const s=Math.floor(Math.max(0,tick-start.current)/1000);
 return <button className="capture-key" disabled={disabled} onClick={press} aria-pressed={active} aria-label={active?start.current?'Terminer la prise':'Annuler la prise':'Enregistrer une improvisation MIDI'}>
 <i/>{active?(start.current?<><span className="note-bars">{notes.current.map((v,i)=><b key={i} style={{height:3+v*.16}}/>)}</span>{Math.floor(s/60)}:{String(s%60).padStart(2,'0')}</>:'Joue pour démarrer'):'Enregistrer'}</button>
}
export function Waves({pcm}:{pcm:PCM}){
 const paths=React.useMemo(()=>pcm.channels.map(a=>waveform(a)),[pcm]);
 return <div className="waves">{paths.map((d,i)=><div key={i}><span>{paths.length===1?'M':i?'D':'G'}</span><svg viewBox="0 0 480 64" preserveAspectRatio="none" aria-label={paths.length===1?'Mono':i?'Canal droit':'Canal gauche'} role="img"><path stroke="currentColor" opacity=".3" d="M0 32H480"/><path stroke="currentColor" strokeWidth=".93" d={d}/></svg></div>)}</div>
}
export function Trace({kind,value}:{kind:string;value:number}){
 return <svg className="dial-trace" aria-hidden="true" viewBox="0 0 300 24" preserveAspectRatio="none">
 {kind==='brightness'?<rect width={300*value} y="9" height="6" rx="3" fill="currentColor"/>:
 Array.from({length:36},(_,i)=>{
 const x=i/36,op=x<value?1:.2;
 if(kind==='reverb')return <circle key={i} cx="150" cy="12" r={4+i*4} opacity={op*.55} fill="none" stroke="currentColor"/>;
 if(kind==='grain'||kind==='presence')return <g key={i} opacity={op}>{Array.from({length:1+Math.floor(x*5)},(_,j)=><circle key={j} cx={4+8.3*i} cy={2+(j*9+i*13)%20} r="1.2" fill="currentColor"/>)}</g>;
 const h=kind==='velocity'?1+10*Math.pow(x,2-value):2+9*Math.abs(Math.sin(x*16))*(1-x*.65);
 return <path key={i} opacity={op} d={'M'+(4+i*8.3)+' '+(12-h)+'v'+2*h} stroke="currentColor" strokeWidth="2"/>
 })}</svg>
}
