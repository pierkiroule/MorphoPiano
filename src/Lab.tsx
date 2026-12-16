import React,{useState} from 'react';
import {MORPHS,type Morph} from './morph';
import {cross} from './genetics';
import {ATELIER,orizonColor} from './sunset';
import type {Study} from './collection';
type Choice={key:string;name:string;morph:Morph;color:string};
export function Lab({studies,preview}:{studies:Study[];preview:(m:Morph)=>void}){
 const choices:Choice[]=[...MORPHS.map((m,i)=>({key:m.id,name:ATELIER[i].name,morph:{...m,name:ATELIER[i].name},color:ATELIER[i].color})),...studies.map(s=>({key:s.id,name:s.name,morph:{...s.morph,name:s.name},color:orizonColor(s.morph,Math.max(0,MORPHS.findIndex(m=>m.id===s.morph.id)))}))];
 const [a,setA]=useState(choices[0].key),[b,setB]=useState(choices[2].key),[slot,setSlot]=useState(0),[result,setResult]=useState<Morph|null>(null),[generation,setGeneration]=useState(0),[weight,setWeight]=useState(.5);
 const left=choices.find(c=>c.key===a)??choices[0],right=choices.find(c=>c.key===b)??choices[2];
 function select(key:string,target=slot){if(target===0){setA(key);setSlot(1);}else{setB(key);setSlot(0);}setResult(null);}
 const color=(m:Morph)=>orizonColor(m,Math.max(0,MORPHS.findIndex(x=>x.id===m.id)));
 function fuse(){const m=cross(left.morph,right.morph,weight);setResult(m);setGeneration(n=>n+1);}
 return <section className="lab"><div className="lab-head"><p className="eyebrow">01 / EXPLORATION</p><h1>Labo<span>•°</span></h1><p>Deux Orizons. Un nouvel horizon.</p></div>
 <div className="fusion-stage"><div className="fusion-equation">
 {[left,right].map((c,i)=><React.Fragment key={i}>{i===1&&<span className="fusion-sign">+</span>}<button className={'parent '+(slot===i?'active':'')} onClick={()=>setSlot(i)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const k=e.dataTransfer.getData('text/plain');if(choices.some(x=>x.key===k))select(k,i);}}><span className="living-orb" style={{'--orb':c.color} as React.CSSProperties}/><strong>{c.name}</strong><small>Parent {i+1}</small></button></React.Fragment>)}
 <span className="fusion-sign">=</span><div className="parent child"><span key={generation} className={'living-orb '+(result?'born':'unborn')} style={{'--orb':result?color(result):'#8e94a0'} as React.CSSProperties}/><strong>{result?'Nouvel Orizon':'?'}</strong><small>Découverte</small></div></div>
 <label className="fusion-balance"><span>Influence des parents</span><input aria-label="Influence des parents" type="range" min=".15" max=".85" step=".05" value={weight} onChange={e=>{setWeight(Number(e.target.value));setResult(null);}}/></label>
 <div className="lab-actions"><button className="primary" onClick={fuse}>{result?'Une autre fusion':'Fusionner'}</button>{result&&<button onClick={()=>preview(result)}>Jouer cet Orizon ↗</button>}</div></div>
 <p className="lab-hint">Choisis deux soleils ou dépose-les dans les emplacements. Chaque fusion donne une variation jouable.</p>
 <div className="orb-library">{choices.map(c=><button draggable onDragStart={e=>e.dataTransfer.setData('text/plain',c.key)} key={c.key} onClick={()=>select(c.key)} aria-pressed={a===c.key||b===c.key}><span className="living-orb" style={{'--orb':c.color} as React.CSSProperties}/><span>{c.name}</span></button>)}</div>
 <p className="lab-hint">Les timbres natifs et les réglages MIDI sont combinés. L'aperçu tactile simule les timbres ; le piano connecté révèle leur vrai son.</p></section>;
}
