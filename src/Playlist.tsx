import React,{useState} from 'react';
import {bufferFor,loadSound,type Sound} from './sounds';
import {unlock,padContext} from './air';
import {wav24} from './edition';
import {sections} from './arrange';

export function Playlist({sounds,save,disabled}:{sounds:Sound[];save:(file:File)=>Promise<boolean>;disabled:boolean}){
 const [steps,set]=useState<string[]>(()=>{try{const x=JSON.parse(localStorage.getItem('po-steps')||'[]');return Array.isArray(x)?x.slice(0,32):[]}catch{return []}});
 const [error,warn]=useState(''),[busy,lock]=useState(false),[name,title]=useState('');
 const blocked=busy||disabled;
 function update(ids:string[]){set(ids);warn('');try{localStorage.setItem('po-steps',JSON.stringify(ids))}catch{}}
 async function build(){
  lock(true);warn('');
  try{
   await unlock();const c=padContext()!;
   let duration=0;
   for(const id of new Set(steps)){
    if(!id)continue;
    await loadSound(c,id);
    duration+=bufferFor(id)!.duration;
    if(duration>120)throw Error('Limite de deux minutes.');
   }
   const pcm=sections(steps,bufferFor,c.sampleRate);
   const file=new File([wav24(pcm)],(name.trim()||'Séquence '+new Date().toLocaleTimeString('fr-FR').replaceAll(':','-'))+'.wav',{type:'audio/wav'});
   if(!await save(file))warn('Enregistrement impossible.');
  }catch(e){warn((e as Error).message)}finally{lock(false)}
 }
 return <details className="playlist"><summary>Composer une séquence</summary>
 <small>Chaque élément joue un tour. Un silence reprend la durée du dernier tour. Les tempos sont conservés.</small>
 <div className="steps">{steps.map((id,i)=><button disabled={blocked} key={i} onClick={()=>{const a=steps.filter((_,k)=>k!==i);while(a.length&&!a[0])a.shift();update(a)}}>{i+1} · {id?sounds.find(x=>x.id===id)?.name??'Absent':'Silence'} ×</button>)}</div>
 <div className="work-actions">
 <select aria-label="Ajouter une boucle" disabled={blocked||steps.length>=32} value="" onChange={e=>update([...steps,e.target.value])}><option disabled value="">＋ Boucle</option>{sounds.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>
 <button disabled={blocked||!steps.length||steps.length>=32} onClick={()=>update([...steps,''])}>＋ Silence</button></div>
 {steps.length>0&&<><input aria-label="Nom de la séquence" placeholder="Nom de la séquence" value={name} onChange={e=>title(e.target.value)} maxLength={40}/>
 <button className="primary" disabled={blocked} onClick={build}>{busy?'Préparation…':'Enregistrer et utiliser'}</button></>}
 {error&&<p role="alert">{error}</p>}</details>
}
