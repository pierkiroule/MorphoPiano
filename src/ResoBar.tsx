import React,{useState,useRef,useEffect,useImperativeHandle} from 'react';
import {Ear,learn,valid,explain,intention,type Memory} from './reso';
import type {Morph} from './morph';
import {gestures} from './lutherie';
export type Listener={on:(n:number,v:number)=>void;off:(n:number)=>void;pedal:(on:boolean)=>void;clear:()=>void};
type Props={storage:string;m:Morph;ready:boolean;locked:boolean;connect:()=>void;apply:(m:Morph)=>void;compare:(m:Morph|null)=>void;original:boolean};
export const ResoBar=React.forwardRef<Listener,Props>(function ResoBar({storage,m,ready,locked,connect,apply,compare,original},ref){
 const ear=useRef(new Ear());
 const [memory,save]=useState<Memory|undefined>(()=>{
  try{const x=JSON.parse(localStorage.getItem(storage)??'null');if(valid(x))return x}catch{}
 });
 const [undo,setUndo]=useState<{tone:Morph;memory?:Memory}>();
 const [count,progress]=useState(-1),[info,tell]=useState(''),[open,show]=useState(false);
 const timer=useRef(0),long=useRef(false);
 function clear(){ear.current=new Ear();progress(-1);tell('')}
 useEffect(()=>()=>window.clearTimeout(timer.current),[]);
 useEffect(()=>{if(locked||!ready)clear()},[locked,ready]);
 function store(x?:Memory){
  save(x);
  try{if(x)localStorage.setItem(storage,JSON.stringify(x));else localStorage.removeItem(storage)}
  catch{tell('Mémoire disponible pour cette session seulement.')}
 }
 // Respect subsequent manual adjustments when comparing or resetting the learned layer.
 useEffect(()=>{
  if(!memory)return;
  const base={...memory.base},result={...memory.result};
  let changed=false;
  for(const k of Object.keys(result) as (keyof typeof result)[]){
   const value=m[k]??(k==='presence'?.7:1);
   if(value!==result[k]){base[k]=result[k]=value;changed=true}
  }
  if(changed){setUndo(undefined);store({...memory,base,result})}
 },[m]);
 function adapt(arp:boolean){
  const e=ear.current,notes=arp?e.five!:e.recent(performance.now());
  e.five=null;progress(-1);
  if(!arp&&notes.length<6){tell('Joue encore '+(6-notes.length)+' note'+(notes.length===5?'':'s')+', puis touche Réso•°.');return}
  const next=learn(m,memory,notes,arp);
  e.notes=[];
  if(!next){tell('Jeu déjà reconnu · réglages inchangés');return}
  setUndo({tone:m,memory});apply({...m,...next.result});
  tell(m.color?intention(m.id,next):explain(next));store(next);
 }
 useImperativeHandle(ref,()=>({
  on(n,v){
   if(locked||original)return;
   const e=ear.current;e.on(n,v,performance.now());
   if(e.five){if(e.five.length===5)adapt(true);else progress(e.five.length)}
  },
  off(n){ear.current.off(n,performance.now())},
  pedal(on){ear.current.pedal=on},clear
 }));
 const cancel=()=>window.clearTimeout(timer.current);
 const gesture=gestures[m.id];
 return <div className="reso-bar">
  <div className="reso-row">
   <button disabled={locked||original} aria-pressed={count>=0} onClick={()=>{
    if(!ready)return connect();
    if(count>=0){ear.current.five=null;progress(-1);tell('');return}
    ear.current.five=[];progress(0);tell('');show(false)
   }}>{count>=0?'Annuler':'Arpegio•°'}</button>
   <button disabled={locked||original||count>=0}
    onPointerDown={()=>{long.current=false;timer.current=window.setTimeout(()=>{long.current=true;show(true)},580)}}
    onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel}
    onClick={e=>{if(e.detail&&long.current){long.current=false;return}if(!ready)return connect();adapt(false)}}>Réso•°</button>
   <button aria-expanded={open} aria-label="Mémoire et aide" disabled={locked||count>=0} onClick={()=>show(!open)}>{memory?memory.count?'Mémoire · '+memory.count:'Mémoire':'ⓘ'}</button>
  </div>
  <div role="status">{count>=0?<span>Joue cinq notes　{[0,1,2,3,4].map(i=><i key={i} className={i<count?'lit':''}/>)} {count}/5</span>:original?'Écoute avant adaptation':info}</div>
  {open&&<div className="reso-memory">
   <p>Arpegio•° écoute les cinq prochaines notes. Réso•° apprend du passage que tu viens de jouer, dès six notes.</p>
   <small>Jusqu’à 128 notes sur 90 secondes en mémoire vive. Seuls les réglages et les statistiques restent sur cet appareil.</small>
   {memory&&<><p>{memory.arp?'Arpegio actif · ':''}{memory.count} passage{memory.count===1?'':'s'} appris · {explain(memory)}</p>
   {gesture&&m.color&&<small>{gesture.map((name,i)=>{
    const key=i?'shapeB':'shapeA';const d=Math.round((memory.result[key]-memory.base[key])*100);
    return name+' '+(d>0?'+':'')+d+' pts'
   }).join(' · ')}</small>}</>}
  </div>}
  {(open||info||original)&&<div className="reso-row">
   {memory&&<button disabled={locked} onClick={()=>compare(original?null:{...m,...memory.base})}>{original?'Retrouver mon réglage':'Comparer avant'}</button>}
   {undo&&!original&&<button disabled={locked} onClick={()=>{clear();apply(undo.tone);store(undo.memory);setUndo(undefined)}}>Annuler le dernier geste</button>}
   {open&&memory&&!original&&<button disabled={locked} onClick={()=>{clear();setUndo({tone:m,memory});apply({...m,...memory.base});store(undefined);tell('Mémoire réinitialisée')}}>Réinitialiser</button>}
  </div>}
 </div>
});
