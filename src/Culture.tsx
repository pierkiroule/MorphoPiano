import React,{useEffect,useRef,useState} from 'react'
import {ALL,type Morph} from './morph'

type Note={n:number,v:number,t:number,d:number}
type Jar={id:string,notes:Note[],tags:string[],source:Morph,gen:number}
type Memory={jars:Jar[],queue:string[],votes:Record<string,{yes:Morph[],no:string[]}>}
const tags=['Douceur','Mélancolie','Envol','Mystère','Tension','Joie']
const key='po-culture-v1'
function read():Memory{
 try{const x=JSON.parse(localStorage.getItem(key)||'null');if(x?.jars&&x.queue&&x.votes)return x}catch{}
 return {jars:[],queue:[],votes:{}}
}
const end=(notes:Note[])=>Math.max(1,...notes.map(x=>x.t+x.d))
export function grow(j:Jar,db:Memory){
 const a=j.notes, gaps=a.slice(1).map((x,i)=>x.t-a[i].t).filter(t=>t>90).sort((a,b)=>a-b)
 const pace=gaps[Math.floor(gaps.length/2)]||340
 const high=a.reduce((s,x)=>s+x.n,0)/a.length>65
 const tag=j.tags[j.tags.length-1],votes=db.votes[tag], offset=tags.indexOf(tag)
 const pool=ALL.filter(m=>!votes?.no.includes(m.id))
 const base=pool.length?pool:ALL
 const parent=votes?.yes.at(-1)||j.source
 const target=base[( [0,3,1,2,4,5][offset]+j.gen+(high?6:0))%base.length]
 const mix=(k:'brightness'|'reverb'|'chorus')=>Math.round(parent[k]*.35+target[k]*.65)
 const bright=[30,38,77,44,62,85][offset]
 return {...target,name:['Velours','Brume','Alizé','Éclipse','Orage','Aurore'][offset]+' '+(j.gen+1)+' · '+j.tags.join(' + '),
 brightness:Math.round((mix('brightness')+bright)/2),reverb:Math.min(100,mix('reverb')+(pace>400?14:0)),
 chorus:mix('chorus'),delay:Math.min(.65,pace/1000),echo:[.06,.15,.19,.26,.12,.1][offset],midiOff:false}
}
export function Culture({active,ready,busy,engine,keep,live,profile,mix}:{active:boolean,ready:boolean,busy:boolean,engine:any,keep:(m:Morph)=>boolean,live:(m:Morph)=>void,profile:Morph,mix:number}){
 const [db,set]=useState(read),[notes,draw]=useState<Note[]>([]),[msg,say]=useState(''),[playing,show]=useState('')
 const tape=useRef<Note[]>([]),down=useRef(new Map<number,Note>()),track=useRef<HTMLDivElement>(null)
 const current=useRef({profile,mix});current.current={profile,mix}
 const cancel=useRef(()=>{}),[mark,select]=useState<number|null>(null)
 const [drag,move]=useState<{x:number,y:number,tag:string}|null>(null)
 function save(next:Memory){
  try{localStorage.setItem(key,JSON.stringify(next));set(next);say('');return true}
  catch{say('Stockage indisponible ou plein. Supprime un Boco puis réessaie.');return false}
 }
 useEffect(()=>{
  if(!active||busy||!ready){cancel.current();return}
  function input(event:Event){
   const e=(event as CustomEvent).detail,t=performance.now()
   if(e.kind==='on'){
    cancel.current()
    const note={t,n:e.note,v:e.velocity,d:120}
    down.current.set(note.n,note)
    tape.current=[...tape.current.filter(x=>t-x.t<60000).slice(-499),note]
    select(null)
   }else if(e.kind==='off'){
    const x=down.current.get(e.note)
    if(x)x.d=Math.max(40,t-x.t)
    down.current.delete(e.note)
   }else return
   draw([...tape.current])
  }
  window.addEventListener('po-lab-midi',input)
  return ()=>{window.removeEventListener('po-lab-midi',input);cancel.current();down.current.clear()}
 },[active,busy,ready])
 const start=notes[0]?.t||0,span=Math.max(4000,end(notes)-start+200)
 function pos(x:number){
  const r=track.current!.getBoundingClientRect()
  return start+span*Math.max(0,Math.min(1,(x-r.left)/r.width))
 }
 function tagAt(tag:string,t=mark??notes.at(-1)?.t){
  if(t==null){say('Joue quelques notes dans le Labo.');return}
  let i=notes.reduce((k,x,l)=>Math.abs(x.t-t)<Math.abs(notes[k].t-t)?l:k,0),b=i
  while(i>0&&notes[i].t-notes[i-1].t<950&&notes[b].t-notes[i-1].t<6000)i--
  while(b+1<notes.length&&notes[b+1].t-notes[b].t<950&&notes[b+1].t-notes[i].t<12000)b++
  const id=String(notes[i].t)+'/'+notes[b].t+'/'+performance.timeOrigin
  const old=db.jars.find(j=>j.id===id)
  const jar={id,source:old?.source||profile,gen:old?.gen||0,tags:[...new Set([...(old?.tags||[]),tag])],
   notes:notes.slice(i,b+1).map(x=>({...x,t:x.t-notes[i].t}))}
  save({...db,jars:[jar,...db.jars.filter(j=>j.id!==id)],queue:[id,...db.queue.filter(k=>k!==id)]})
 }
 function hear(j:Jar,m:Morph,label:string){
  cancel.current()
  if(playing===label||busy||!engine.current)return
  const piano=engine.current, held=new Set<number>(),timers:number[]=[]
  piano.configure(m,.8);show(label)
  const later=(f:()=>void,t:number)=>timers.push(window.setTimeout(f,t))
  cancel.current=()=>{
   timers.forEach(clearTimeout);held.forEach(n=>piano.off(n))
   if(engine.current===piano)piano.configure(current.current.profile,current.current.mix)
   cancel.current=()=>{};show('')
  }
  j.notes.forEach(x=>{
   later(()=>{held.add(x.n);piano.on(x.n,x.v)},x.t)
   later(()=>{held.delete(x.n);piano.off(x.n)},x.t+x.d)
  })
  later(()=>cancel.current(),end(j.notes)+450)
 }
 function update(j:Jar,action:string){
  cancel.current()
  const m=grow(j,db),votes={...db.votes}
  if(action==='keep'&&!keep(m)){say('Mes O•° est plein. Libère une place.');return}
  if(action==='keep'||action==='drop')for(const tag of j.tags){
   const v=votes[tag]||{yes:[],no:[]}
   votes[tag]=action==='keep'?{...v,yes:[...v.yes,m].slice(-3),no:v.no.filter(id=>id!==m.id)}:
    {...v,no:[...v.no,m.id].slice(-5)}
  }
  const queue=db.queue.filter(id=>id!==j.id)
  if(action==='again')queue.unshift(j.id)
  const jars=action==='delete'?db.jars.filter(x=>x!==j):db.jars.map(x=>x===j?{...j,gen:j.gen+1}:x)
  if(save({jars,queue,votes})&&action==='keep')say('Ajouté à Mes O•°')
 }
 return <section className="culture">
 <style>{`
 .culture{color:#ffe7d6;padding:8px 0 20px;text-align:left}
 .culture .rowC{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:9px 0}
 .culture button{width:auto;min-height:40px;padding:8px 12px;border:1px solid #ffc49b44;border-radius:22px;background:#ffc49b0b;color:inherit;font:inherit;font-size:13px}
 .culture button:disabled{opacity:.42}
 .culture button.sun{background:#ffbf92;color:#251625}
 .culture .rollC{position:relative;height:130px;overflow:hidden;border-radius:16px;background:repeating-linear-gradient(90deg,#ffcfab12 0 1px,transparent 1px 10%),linear-gradient(#191729,#42283a)}
 .culture .rollC i{position:absolute;background:#ffc096;height:4px;border-radius:4px;box-shadow:0 0 9px #ffa57188}
 .culture article{padding:14px;border:1px solid #ffd1af30;border-radius:19px;margin:10px 0;background:radial-gradient(circle at 95% 0,#ee845634,transparent 53%)}
 .culture small{opacity:.8;line-height:1.55}
 `}</style>
 <div className="rowC"><b>Ma piste</b><small>{ready?'MIDI · 60 dernières secondes de jeu':'Connecte ton piano MIDI'}</small>
 {!!notes.length&&<button onClick={()=>{tape.current=[];draw([]);select(null)}}>Effacer la piste</button>}</div>
 <div className="rollC" ref={track} onClick={e=>select(pos(e.clientX))}>
 {!notes.length&&<small style={{display:'block',padding:24}}>Joue une phrase, puis glisse un Emo•° sur les notes.</small>}
 {notes.map((x,i)=><i key={i} style={{left:100*(x.t-start)/span+'%',width:Math.max(.7,100*x.d/span)+'%',bottom:Math.min(95,Math.max(2,x.n-16))+'%',opacity:.35+.65*Math.min(1,x.v>1?x.v/127:x.v)}}/>)}
 {mark!=null&&<i style={{left:100*(mark-start)/span+'%',height:'100%',width:1}}/>}
 </div>
 <div className="rowC">{tags.map(tag=><button key={tag} style={{touchAction:'none'}}
 onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);move({x:e.clientX,y:e.clientY,tag})}}
 onPointerMove={e=>{if(drag)move({x:e.clientX,y:e.clientY,tag})}}
 onPointerCancel={()=>move(null)}
 onPointerUp={e=>{move(null);const r=track.current!.getBoundingClientRect()
 if(e.clientY>=r.top&&e.clientY<=r.bottom&&e.clientX>=r.left&&e.clientX<=r.right)tagAt(tag,pos(e.clientX))
 else if(document.elementFromPoint(e.clientX,e.clientY)===e.currentTarget)tagAt(tag)}}
 onClick={e=>{if(!e.detail)tagAt(tag)}}>{tag}</button>)}</div>
 {drag&&<span style={{position:'fixed',left:drag.x,top:drag.y-42,pointerEvents:'none',background:'#432839',padding:6,zIndex:99}}>{drag.tag}</span>}
 <small>Touche un Emo•° pour marquer la dernière phrase ou pointe d’abord un passage. Les Boco restent sur cet appareil.</small>
 <p role="status">{msg}</p>
 <b>Éclosions · {db.queue.length}</b>
 {db.queue.slice(0,3).map(id=>{
  const j=db.jars.find(x=>x.id===id)!,m=grow(j,db)
  return <article key={id}><strong>{m.name}</strong>
  <div className="rowC"><button disabled={!ready||busy} onClick={()=>hear(j,m,id)}>{playing===id?'■ Stop':'▶ Écouter'}</button>
  <button disabled={busy} onClick={()=>{cancel.current();live(m)}}>Essayer au piano</button></div>
  <div className="rowC"><button onClick={()=>update(j,'drop')}>Jeter</button><button onClick={()=>update(j,'again')}>Variante</button>
  <button className="sun" onClick={()=>update(j,'keep')}>Garder</button></div></article>
 })}
 <details><summary>Mes Boco•° · {db.jars.length}</summary>
 {db.jars.map(j=><article key={j.id}>{j.tags.join(' · ')} · {(end(j.notes)/1000).toFixed(1)} s
 <div className="rowC"><button disabled={!ready||busy} onClick={()=>hear(j,j.source,'b'+j.id)}>{playing==='b'+j.id?'Stop':'▶ Original'}</button>
 <button onClick={()=>update(j,'again')}>Cultiver</button>
 <button onClick={()=>{if(confirm('Supprimer ce Boco et sa proposition ?'))update(j,'delete')}}>Supprimer</button></div></article>)}</details>
 </section>
}
