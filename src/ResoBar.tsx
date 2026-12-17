import React,{useEffect,useRef,useImperativeHandle} from 'react';
import {Ear,learn,valid,type Memory} from './reso';
import type {Morph} from './morph';
export type Listener={on:(n:number,v:number)=>void;off:(n:number)=>void;pedal:(on:boolean)=>void;clear:()=>void};
type Props={storage:string;m:Morph;ready:boolean;locked:boolean;mode:number;compare:(m:Morph|null)=>void};
export const ResoBar=React.forwardRef<Listener,Props>(function ResoBar({storage,m,ready,locked,mode,compare},ref){
 const ear=useRef(new Ear()),mem=useRef<Memory>(),last=useRef(0),dirty=useRef(false);
 function clear(){ear.current=new Ear();dirty.current=false}
 useEffect(()=>{
  clear();mem.current=undefined;compare(null);
  if(mode===2)try{
   const saved=JSON.parse(localStorage.getItem(storage)??'null');
   if(valid(saved)&&saved.mean)mem.current={...saved,arp:undefined};
  }catch{}
  if(!mode||locked||!ready)return;
  let current=m;
  const timer=setInterval(()=>{
   const now=performance.now(),e=ear.current;
   if(dirty.current&&(now-last.current>480||e.notes.length>=48)){
    const notes=e.recent(now);
    if(notes.length>=6){
     const x=learn(m,mem.current,notes);
     e.notes=[];dirty.current=false;
     if(x){
      mem.current=x;
      if(mode===2)try{localStorage.setItem(storage,JSON.stringify(x))}catch{}
     }
    }
   }
   const x=mem.current;if(!x)return;
   const next={...current};
   let change=false;
   for(const k of Object.keys(x.result) as (keyof Memory['result'])[]){
    const base=m[k]??(k==='presence'?.7:1);
    const target=base+(x.result[k]-x.base[k])*(m.id.startsWith('pat')?.56:.85);
    const a=current[k]??base;
    const step=k==='brightness'||k==='reverb'?1:.018;
    const value=Math.max(k==='velocity'?.4:k.startsWith('shape')?.5:0,Math.min(step===1?127:k==='velocity'?1.15:k.startsWith('shape')?1.5:1,target));
    if(Math.abs(value-a)>.001){next[k]=a+Math.sign(value-a)*Math.min(step,Math.abs(value-a));change=true}
   }
   if(change){current=next;compare(next)}
  },200);
  return ()=>clearInterval(timer);
 },[m,mode,locked,ready,storage]);
 useImperativeHandle(ref,()=>({
  on(n,v){if(!mode||locked)return;const t=performance.now();ear.current.on(n,v,t);dirty.current=true;last.current=t},
  off(n){ear.current.off(n,performance.now())},pedal(on){ear.current.pedal=on},clear
 }));
 return null;
});
