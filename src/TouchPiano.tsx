import React,{useEffect,useRef,useState} from 'react';
import {TOUCH_KEYS,touchVelocity} from './explore';
type Props={enabled:boolean;onNote:(n:number,v:number)=>void;offNote:(n:number)=>void;color:string};
export function TouchPiano({enabled,onNote,offNote,color}:Props){
 const host=useRef<HTMLDivElement>(null),contacts=useRef(new Map<string,number>()),timers=useRef(new Map<string,number>()),callbacks=useRef({onNote,offNote,enabled});
 callbacks.current={onNote,offNote,enabled};const [held,setHeld]=useState<number[]>([]);
 function release(id:string){const map=contacts.current,n=map.get(id);if(n===undefined)return;map.delete(id);if(![...map.values()].includes(n))callbacks.current.offNote(n);setHeld([...new Set(map.values())]);}
 function play(id:string,n:number,v:number){if(!callbacks.current.enabled||contacts.current.get(id)===n)return;release(id);const wasHeld=[...contacts.current.values()].includes(n);contacts.current.set(id,n);if(!wasHeld)callbacks.current.onNote(n,v);setHeld([...new Set(contacts.current.values())]);}
 function releaseAll(){for(const id of [...contacts.current.keys()])release(id);for(const t of timers.current.values())clearTimeout(t);timers.current.clear();}
 useEffect(()=>{if(!enabled)releaseAll();},[enabled]);
 useEffect(()=>{
  const down=(e:KeyboardEvent)=>{if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||!callbacks.current.enabled)return;const el=e.target as HTMLElement|null;if(el?.matches('input,select,textarea,[contenteditable=true]'))return;const key=TOUCH_KEYS.find(k=>k.shortcut===e.key.toLowerCase());if(key){e.preventDefault();play('k'+key.shortcut,key.n,74);}};
  const up=(e:KeyboardEvent)=>release('k'+e.key.toLowerCase());
  const blur=()=>releaseAll();
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);
  return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);for(const n of new Set(contacts.current.values()))callbacks.current.offNote(n);contacts.current.clear();for(const t of timers.current.values())clearTimeout(t);timers.current.clear();};
 },[]);
 function hit(e:React.PointerEvent){const target=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLButtonElement>('[data-note]');if(!target||!host.current?.contains(target)||target.disabled){release('p'+e.pointerId);return;}const r=target.getBoundingClientRect();play('p'+e.pointerId,Number(target.dataset.note),touchVelocity((e.clientY-r.top)/r.height,e.pressure));}
 return <div className="touch-instrument" style={{'--key-ink':color} as React.CSSProperties}>
  <div className="touch-caption"><span>Ton horizon</span><span>Pentatonique · Do</span></div>
  <div className="touch-grid" ref={host} onPointerDown={e=>{if(!enabled||e.button!==0)return;e.preventDefault();try{e.currentTarget.setPointerCapture(e.pointerId);}catch{}hit(e);}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))hit(e);}} onPointerUp={e=>release('p'+e.pointerId)} onPointerCancel={e=>release('p'+e.pointerId)} onLostPointerCapture={e=>release('p'+e.pointerId)} onContextMenu={e=>e.preventDefault()}>
  {TOUCH_KEYS.map((k,i)=><button type="button" disabled={!enabled} data-note={k.n} key={k.n} className={'piano-key '+(held.includes(k.n)?'held':'')} aria-label={k.label+' '+(i<5?'grave':'aigu')} aria-pressed={held.includes(k.n)} onClick={e=>{if(e.detail!==0||!enabled)return;const id='a'+k.n;play(id,k.n,72);const old=timers.current.get(id);if(old)clearTimeout(old);timers.current.set(id,window.setTimeout(()=>{release(id);timers.current.delete(id);},350));}}><span>{k.label}</span><small>{i<5?'grave':'aigu'}</small><kbd>{k.shortcut.toUpperCase()}</kbd></button>)}
  </div>
  <p className="touch-help">Effleure, maintiens, glisse ou joue plusieurs notes ensemble.</p>
 </div>;
}
