import React,{useRef} from 'react';
import './stepGrid.css';
type Props={labels:string[];steps:number;cursor:number;value:(row:number,col:number)=>number;tap:(row:number,col:number)=>void;preview:(row:number)=>void;
 drag?:(row:number,col:number,dy:number,toRow:number,toCol:number)=>void;
 selected?:(row:number,col:number)=>boolean;tail?:(row:number,col:number)=>boolean};
export function StepGrid({labels,steps,cursor,value,tap,preview,drag,selected,tail}:Props){
 const gesture=useRef<{x:number;y:number}|null>(null);
 return <div className="step-matrix">
 <div className="step-line step-count" aria-hidden="true" style={{gridTemplateColumns:'62px repeat('+steps+',minmax(28px,1fr))'}}>
 <span>Temps</span>{Array.from({length:steps},(_,j)=><span key={j} className={j===cursor?'beat-on':''}>{j%4===0?1+j/4:'·'}</span>)}
 </div>
 {labels.map((label,r)=><div key={r} className="step-line" style={{gridTemplateColumns:'62px repeat('+steps+',minmax(28px,1fr))'}}>
 <button className="step-name" onClick={()=>preview(r)}>{label}</button>
 {Array.from({length:steps},(_,j)=>{
  const v=value(r,j);
  return <button key={j} aria-label={label+' pas '+(j+1)} aria-pressed={!!v} title={String(v||'')}
   className={(cursor===j?' lit':'')+(selected?.(r,j)?' chosen':'')+(tail?.(r,j)?' held':'')}
   style={{touchAction:drag&&v?'none':'auto','--power':v/127} as React.CSSProperties}
   onPointerDown={e=>{gesture.current={x:e.clientX,y:e.clientY};if(v&&drag)e.currentTarget.setPointerCapture(e.pointerId)}}
   onPointerCancel={()=>gesture.current=null}
   onPointerUp={e=>{
    const g=gesture.current;if(!g||!drag||!v)return;
    const dx=e.clientX-g.x,dy=g.y-e.clientY;
    if(Math.hypot(dx,dy)<7)return;
    gesture.current=null;
    const box=e.currentTarget.getBoundingClientRect();
    drag(r,j,dy,Math.min(labels.length-1,Math.max(0,r-Math.round(dy/(box.height+3)))),Math.max(0,Math.min(steps-1,j+Math.round(dx/(box.width+3)))));
   }}
   onClick={e=>{if(!e.detail||gesture.current)tap(r,j);gesture.current=null}}/>
 })}</div>)}
 </div>
}
