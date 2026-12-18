import React,{useEffect,useState} from 'react';
import {isNote,type Part} from './looper';
import {correct,type Sequence} from './sequence';
import {StepGrid} from './StepGrid';
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x));
const pitch=(n:number)=>['Do','Do♯','Ré','Ré♯','Mi','Fa','Fa♯','Sol','Sol♯','La','La♯','Si'][n%12]+(Math.floor(n/12)-1);
export function TrackEditor({s,c,drums,sample,preview,apply}:{s:Sequence;c:AudioContext;drums:boolean;sample:(i:number)=>{name:string;audio:AudioBuffer};preview:(i:number)=>void;apply:(f:()=>void)=>void}){
 const i=s.selected,a=s.tracks[i],bars=s.bars[i],count=s.beats*4,len=s.length(i),dt=s.step;
 const [page,show]=useState(0),[selected,select]=useState(-1),[cursor,mark]=useState(-1);
 const first=a.find(isNote);
 const [base,setBase]=useState(()=>clamp(Math.floor((first?.note??60)/12)*12,21,97));
 const rowCount=drums?8:12;
 const bar=Math.min(page,bars-1);
 const col=(x:Part)=>Math.min(count*bars-1,Math.floor(x.time/dt+.49999))-bar*count;
 const row=(x:Part)=>isNote(x)?base+11-x.note:x.pad;
 const find=(r:number,j:number)=>a.findIndex(x=>row(x)===r&&col(x)===j);
 const idx=(_:number,j:number)=>bar*count+j;
 const focus=a[selected];
 useEffect(()=>{
  const id=setInterval(()=>mark(s.running?Math.floor(((c.currentTime-s.origin)%s.length(i))/s.step):-1),40);
  return()=>clearInterval(id)
 },[s,c,i]);
 function write(parts:Part[],sel=-1){apply(()=>s.edit(i,parts));select(sel)}
 function patch(k:number,fields:Partial<Part>){
  write(a.map((x,j)=>j===k?{...x,...fields}:x),k);
 }
 function move(k:number,step:number,n:number){
  const x=a[k];if(!isNote(x))return;
  patch(k,{time:clamp(step,0,bars*count-1)*dt,note:clamp(n,21,108)});
 }
 function tap(r:number,j:number){
  const k=find(r,j);
  if(k>=0){
   if(drums)write(a.filter((_,l)=>l!==k));else select(k);
   return;
  }
  const time=idx(r,j)*dt;
  const x=drums?{pad:r,velocity:98,time,buffer:sample(r).audio}:{note:base+11-r,time,duration:dt,velocity:84};
  write([...a,x],a.length);if(drums&&!s.running)preview(r);
 }
 function transform(kind:string){
  const parts=kind==='Recaler'?correct(a,dt,len,1):kind==='Swing'?correct(a,dt,len,1,.28):
   kind==='Alléger'?a.filter((x,k)=>k%3!==2||x.velocity>=110):
   kind==='Varier'?a.map((x,k)=>k%4===2?{...x,time:(x.time+dt)%len,velocity:Math.round(x.velocity*.8)+1}:x):
   a.map(x=>({...x,time:clamp(x.time+(Math.random()-.5)*.026,0,len-.001),velocity:clamp(x.velocity+Math.round(Math.random()*14-7),1,127)}));
  write(parts);
 }
 return <div className="seq-panel">
 <div className="seq-line">
 {bars>1&&<select aria-label="Mesure affichée" value={bar} onChange={e=>{show(+e.target.value);select(-1)}}>
 {Array.from({length:bars},(_,j)=><option key={j} value={j}>Mesure {j+1} / {bars}</option>)}</select>}
 {!drums&&<><button disabled={base===21} onClick={()=>setBase(Math.max(21,base-12))}>− Oct.</button>
 <button disabled={base===97} onClick={()=>setBase(Math.min(97,base+12))}>+ Oct.</button></>}
 <output>{cursor<0?'À l’arrêt':'Mes. '+(1+Math.floor(cursor/count))+' · Temps '+(1+Math.floor(cursor%count/4))}</output>
 </div>
 <small>{drums?'Touche une case pour ajouter ou retirer une frappe. Glisse ↕ pour la nuancer. Défile ↔ pour voir la suite.':'Touche une case pour écrire une note. Glisse-la pour la déplacer.'}</small>
 <StepGrid steps={count} cursor={cursor-bar*count}
  labels={Array.from({length:rowCount},(_,r)=>drums?sample(r).name:pitch(base+11-r))}
  preview={r=>{if(drums)preview(r);else{const k=a.findIndex(x=>row(x)===r);if(k>=0){select(k);show(Math.floor(a[k].time/s.bar))}}}}
  value={(r,j)=>a[find(r,j)]?.velocity??0}
  selected={(r,j)=>selected>=0&&find(r,j)===selected}
  tail={(r,j)=>!drums&&a.some(x=>isNote(x)&&row(x)===r&&x.time<idx(r,j)*dt&&x.time+x.duration>idx(r,j)*dt+.001)}
  tap={tap} drag={(r,j,dy,to,toCol)=>{
   const k=find(r,j);if(k<0)return;
   if(drums)patch(k,{velocity:clamp(a[k].velocity+Math.round(dy),1,127)});
   else move(k,idx(to,toCol),base+11-to)
  }}/>
 {focus&&<div className="seq-line">
 <label>Force {focus.velocity}<input type="range" min="1" max="127" value={focus.velocity} onChange={e=>patch(selected,{velocity:+e.target.value})}/></label>
 {isNote(focus)&&<>
 <label>Durée · {Math.round(focus.duration/dt*10)/10} pas<input type="range" min=".25" step=".25" max={count*bars} value={focus.duration/dt} onChange={e=>patch(selected,{duration:+e.target.value*dt})}/></label>
 <button onClick={()=>move(selected,Math.round(focus.time/dt)-1,focus.note)}>←</button>
 <button onClick={()=>move(selected,Math.round(focus.time/dt)+1,focus.note)}>→</button>
 <button onClick={()=>patch(selected,{note:Math.max(21,focus.note-1)})}>− ½ ton</button>
 <button onClick={()=>patch(selected,{note:Math.min(108,focus.note+1)})}>+ ½ ton</button></>}
 <button onClick={()=>write(a.filter((_,k)=>k!==selected))}>Supprimer</button></div>}
 <div className="seq-line">
 <button disabled={!a.length} onClick={()=>transform('Recaler')}>Recaler</button>
 <button disabled={!a.length||bars>=8} onClick={()=>{apply(()=>s.duplicate(i));show(bars);select(-1)}}>Doubler</button>
 <button disabled={!s.history.length} onClick={()=>{apply(()=>s.undo());select(-1)}}>Annuler</button>
 </div>
 <details><summary>Variations</summary><div className="seq-line">
 {!drums&&[-1,1].map(d=><button key={d} disabled={!a.length} onClick={()=>write(a.map(x=>isNote(x)&&Math.floor(x.time/s.bar)===bar?{...x,note:clamp(x.note+d,21,108)}:x))}>Mesure {d<0?'−':'+'} ½ ton</button>)}
 {['Humaniser','Swing','Varier','Alléger'].map(k=><button key={k} disabled={!a.length} onClick={()=>transform(k)}>{k}</button>)}
 </div></details>
 </div>
}
