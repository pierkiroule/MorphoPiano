import React,{useEffect,useRef,useState} from 'react';
import {discoverInputs} from './edition';
import {choosePianoAudio} from './usbPiano';

function Orb({warm=false}){
 return <svg viewBox="0 0 300 160" aria-hidden="true" className={warm?'cosmos-mark gold':'cosmos-mark'}>
  <g fill="none" stroke="currentColor" strokeWidth=".75">
   {Array.from({length:25},(_,i)=><ellipse key={i} cx="150" cy="80" rx="68" ry={2+i*2.75} opacity={.35+i*.023} transform={'rotate('+((i-24)*(warm?.8:2.6))+' 150 80)'}/>)}
   <path d="M5 80H295"/><circle cx="221" cy="21" r="6"/><circle cx="205" cy="32" r="3" fill="currentColor"/>
  </g>
 </svg>
}
export function Cosmos({ready,name,scan,status,choose,close,first}:{ready:boolean;name:string;scan:()=>void;status:string;choose:(n:number)=>void;close:()=>void;first:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 const [step,go]=useState(first?0:2),[audio,set]=useState('Entrée audio à vérifier');
 async function check(ask=false){
  try{const inputs=await discoverInputs(ask);set(choosePianoAudio(inputs)?.label||'Entrée USB à confirmer dans le Studio')}catch{set('Accès audio indisponible · MIDI possible')}
 }
 useEffect(()=>{const d=ref.current!;d.showModal();return()=>d.close()},[]);
 useEffect(()=>{if(step===1)void check()},[step]);
 return <dialog ref={ref} className="cosmos" onCancel={close}>
 <section>
 {step!==2&&<Orb warm/>}
 <h2>pian<em>O</em>rizon<sup>•°</sup></h2>
 {step===0?<><p>Réveillez l’horizon créatif qui sommeille dans votre piano numérique.</p>
 <small>Branchez. Choisissez votre univers. Jouez.</small>
 <button className="primary" onClick={()=>{go(1);if(!ready)scan()}}>Détecter mon piano</button></>:step===1?<><p role="status">{ready?'MIDI connecté · '+name:status||'Recherche du piano…'}</p>
 <small>Piano USB-MIDI, câble de données et navigateur Web MIDI requis. Pour l’export audio, le piano doit transmettre son son par USB.</small>
 {!ready&&<button onClick={scan}>Relancer la détection MIDI</button>}
 <small>{audio}</small><button onClick={()=>void check(true)}>Vérifier l’audio USB</button>
 <button className="primary" onClick={()=>go(2)}>Choisir mon univers</button></>:<>
 <p>Choisissez votre cosmOrizon</p>
 <div className="cosmos-pair">{['PRISME','PATINE'].map((title,i)=><button key={title} onClick={()=>choose(i*12)}>
 <Orb warm={!!i}/><b>{title}•°</b><small>{i?'Trois pianos à queue, du feutre aux fractures numériques.':'Pianos, cordes et orgues en dialogue.'}</small><span>12 O•°</span></button>)}</div>
 <small>Réso•° ajuste chaque instrument au fil de votre jeu.</small>
 <button onClick={()=>go(1)}>Connexion et prérequis</button></>}
 <button onClick={close}>{first?'Passer':'Retour au piano'}</button>
 </section></dialog>
}
