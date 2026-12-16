import React,{useState,useEffect,useRef} from 'react';
import {MORPHS} from './morph';
import {ATELIER} from './sunset';
import type {Study} from './collection';
import {cleanClip,cleanWork,splitClip,remorph,workDuration,midiFile,uid,type Work,type Clip,type Note} from './score';
type Props={studies:Study[];work:Work;change:(w:Work)=>void;undo:()=>void;canUndo:boolean;ready:boolean;native:boolean;busy:boolean;recording:boolean;play:(clips:Clip[],device?:string)=>Promise<void>;stop:()=>void;replace:(id:string)=>void;view:'atelier'|'edition';position:number;message:string;hasMaster:boolean;exportMaster:()=>void;exportMP3:()=>void;exportVideo:()=>void;encoding:boolean};
const secs=(ms:number)=>(ms/1000).toFixed(1)+' s';
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);}
const slug=(s:string)=>s.replace(/[^\p{L}\p{N}_ -]/gu,'').trim().slice(0,60)||'pianOrizon';
export function WorkPanel(p:Props){
 const {work,change,busy,recording,ready,native,view}=p;
 const [selected,setSelected]=useState(''),[noteId,setNoteId]=useState(''),[cut,setCut]=useState(0),[ports,setPorts]=useState<MediaDeviceInfo[]>([]),[device,setDevice]=useState(''),[loopOff,setLoopOff]=useState(false),[notice,setNotice]=useState(''),[reading,setReading]=useState(false);
 const file=useRef<HTMLInputElement>(null),clip=work.clips.find(c=>c.id===selected)??work.clips[0],index=clip?work.clips.indexOf(clip):-1,note=clip?.notes.find(n=>n.id===noteId),lock=busy||recording;
 useEffect(()=>{setNoteId('');setCut(0);},[clip?.id]);
 function patch(c:Clip){change({...work,clips:work.clips.map(x=>x.id===c.id?c:x)});}
 function replaceNote(next:Note|null){if(!clip||!note)return;const updated=cleanClip({...clip,notes:clip.notes.flatMap(n=>n.id===note.id?(next?[next]:[]):[n])});if(updated)patch(updated);if(!next)setNoteId('');}
 function move(d:number){if(index<0||index+d<0||index+d>=work.clips.length)return;const list=[...work.clips];[list[index],list[index+d]]=[list[index+d],list[index]];change({...work,clips:list});}
 async function getDevices(){setReading(true);try{const {listInputs}=await import('./edition');const a=await listInputs();setPorts(a);setDevice(a.find(d=>/yamaha|clavinova|clp/i.test(d.label))?.deviceId??'');setNotice(a.length?'Sélectionne l’entrée USB du piano, jamais le microphone par défaut.':'Aucune entrée identifiable. Autorise l’audio dans les paramètres du navigateur.');}catch(e){setNotice(String(e));}finally{setReading(false);}}
 async function importWork(f:File|undefined){if(!f)return;try{if(f.size>20*1024*1024)throw Error('Fichier trop volumineux.');const w=cleanWork(JSON.parse(await f.text()));if(!w)throw Error('Partition pianOrizon invalide.');change(w);setSelected('');setNotice('Œuvre importée.');}catch(e){setNotice(String(e));}finally{if(file.current)file.current.value='';}}
 const total=workDuration(work),maxPitch=clip?Math.max(72,...clip.notes.map(n=>n.n)):72,minPitch=clip?Math.min(48,...clip.notes.map(n=>n.n)):48;
 return <section className="work-panel" aria-label={view==='atelier'?'Escales musicales':'Éditions'}>
 <div className="work-top"><div><p className="eyebrow">{view==='atelier'?'02 / MÉMOIRE MUSICALE':'03 / PUBLICATION'}</p><h2>{view==='atelier'?'Escales':'Éditions'}</h2></div><span className="work-count">{work.clips.length} TRACES · {secs(total)}</span></div>
 <label className="work-title">Titre de l’œuvre<input aria-label="Titre de l’œuvre" maxLength={80} disabled={lock} value={work.title} onChange={e=>change({...work,title:e.target.value})}/></label>
 <div className="work-actions"><button disabled={!work.clips.length||lock} onClick={()=>download(new Blob([JSON.stringify(work)],{type:'application/json'}),slug(work.title)+'.morpho.json')}>Sauvegarder</button><button disabled={lock} onClick={()=>file.current?.click()}>Ouvrir</button><input ref={file} type="file" accept=".json,application/json" hidden onChange={e=>void importWork(e.target.files?.[0])}/><button disabled={!work.clips.length||lock} onClick={()=>download(new Blob([midiFile(work.clips)],{type:'audio/midi'}),slug(work.title)+'.mid')}>MIDI standard</button></div>
 <div className="work-transport"><button className="primary" disabled={!ready||!work.clips.length||lock} onClick={()=>void p.play(work.clips)}>Tout écouter</button><button disabled={!busy} onClick={p.stop}>Arrêter</button>{busy&&<span>{secs(p.position)} / {secs(total)}</span>}</div>
 {!ready&&<p className="work-help">Connecte ton piano dans Orizons pour écouter ou produire. Tu peux modifier tes traces dès maintenant.</p>}
 {view==='atelier'?<>
 {!clip?<div className="work-empty">Joue dans Orizons, puis conserve ton improvisation. Elle apparaîtra ici.</div>:<>
 <div className="clip-timeline">{work.clips.map((c,i)=><button disabled={lock} key={c.id} onClick={()=>setSelected(c.id)} className={clip.id===c.id?'selected':''}><span>{String(i+1).padStart(2,'0')}</span><strong>{c.name}</strong><small>{secs(c.duration)} · {c.notes.length} notes</small></button>)}</div>
 <div className="clip-editor"><label>Nom de la trace<input value={clip.name} disabled={lock} maxLength={60} onChange={e=>patch({...clip,name:e.target.value})}/></label>
 <div className="work-actions"><button disabled={lock||!ready} onClick={()=>void p.play([clip])}>Écouter</button><button disabled={lock||index===0} onClick={()=>move(-1)}>←</button><button disabled={lock||index===work.clips.length-1} onClick={()=>move(1)}>→</button><button disabled={lock||work.clips.length>=60||total+clip.duration>600000} onClick={()=>{const c={...clip,id:uid(),name:clip.name+' bis'};const a=[...work.clips];a.splice(index+1,0,c);change({...work,clips:a});setSelected(c.id);}}>Dupliquer</button><button disabled={lock} onClick={()=>p.replace(clip.id)}>Réenregistrer</button><button disabled={lock} onClick={()=>{change({...work,clips:work.clips.filter(c=>c.id!==clip.id)});setSelected('');}}>Supprimer</button></div>
 <details className="atelier-details trace-detail"><summary>Affiner la trace <span>Notes et découpage</span></summary><div className="note-roll"><svg viewBox="0 0 640 180" role="img" aria-label="Partition MIDI, sélection d’une note"><rect width="640" height="180" fill="#141417"/>{Array.from({length:9},(_,i)=><line key={i} x1={i*80} x2={i*80} y1="0" y2="180" stroke="#ffffff13"/>)}{clip.notes.slice(0,2500).map(n=><rect key={n.id} role="button" aria-label={'Note '+n.n+' à '+secs(n.t)} onClick={()=>!lock&&setNoteId(n.id)} x={n.t/clip.duration*640} y={5+(maxPitch-n.n)/Math.max(1,maxPitch-minPitch)*165} width={Math.max(3,n.d/clip.duration*640)} height="5" rx="1" fill={n.id===noteId?'#fff': '#c9b897'} opacity={.45+n.v/230}/>)}</svg></div>
 <label>Note à corriger<select value={noteId} disabled={lock} onChange={e=>setNoteId(e.target.value)}><option value="">Choisir une note</option>{clip.notes.slice(0,2500).map(n=><option key={n.id} value={n.id}>{secs(n.t)} · MIDI {n.n} · v{n.v}</option>)}</select></label>
 {note&&<div className="note-editor">{([['n','Hauteur',21,108],['v','Vélocité',1,127],['t','Début (ms)',0,clip.duration-1],['d','Durée (ms)',1,clip.duration-note.t]] as const).map(([k,label,min,max])=><label key={k}>{label}<input type="number" disabled={lock} min={min} max={max} value={note[k]} onChange={e=>{if(e.target.value!=='')replaceNote({...note,[k]:Number(e.target.value)});}}/></label>)}<button disabled={lock} onClick={()=>replaceNote(null)}>Effacer la note</button></div>}
 <label>Découper à {secs(cut||Math.round(clip.duration/2))}<input type="range" min="1" max={Math.max(1,clip.duration-1)} value={cut||Math.round(clip.duration/2)} disabled={lock||clip.duration<2} onChange={e=>setCut(Number(e.target.value))}/></label><button disabled={lock||clip.duration<2||work.clips.length>=60} onClick={()=>{const pair=splitClip(clip,cut||Math.round(clip.duration/2));if(pair){const a=[...work.clips];a.splice(index,1,...pair);change({...work,clips:a});setSelected(pair[0].id);}}}>Scinder la trace</button></details>
 <label>Changer d’Orizon<select disabled={lock} value="" onChange={e=>{const m=MORPHS.find(x=>x.id===e.target.value)??p.studies.find(s=>s.id===e.target.value)?.morph;if(m)patch(remorph(clip,m));}}><option value="">Choisir un Orizon</option>{MORPHS.map((m,i)=><option key={m.id} value={m.id}>{ATELIER[i].name} — {m.name}</option>)}{p.studies.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
 <button disabled={lock||!p.canUndo} onClick={p.undo}>Annuler la dernière modification</button>
 <small>Les coupures peuvent réarticuler une note à leur frontière. Duplique ta trace pour conserver l’original.</small>
 </div></>}
 </>:<div className="clip-editor edition-editor">
 <p>Ton piano rejoue les traces pour produire le master audio. La capture USB reste silencieuse, sans retour vers le piano.</p>
 <button disabled={lock||reading} onClick={()=>void getDevices()}>Rechercher l’entrée audio USB</button>
 {ports.length>0&&<select aria-label="Entrée audio d’édition" disabled={lock} value={device} onChange={e=>setDevice(e.target.value)}><option value="">Choisir une entrée</option>{ports.map(d=><option key={d.deviceId} value={d.deviceId}>{d.label||'Entrée '+d.deviceId.slice(0,5)}</option>)}</select>}
 <label className="local-check"><input type="checkbox" disabled={lock} checked={loopOff} onChange={e=>setLoopOff(e.target.checked)}/>Audio Loopback OFF confirmé sur le piano (capture propre).</label>
 <button className="primary" disabled={lock||!ready||!native||!device||!loopOff||!work.clips.length||total>180000} onClick={()=>void p.play(work.clips,device)}>Créer l’édition sonore</button>
 {total>180000&&<small>Première version : limite de 3 minutes pour la capture USB en mémoire. Réduis l’œuvre avant de produire.</small>}
 <div className="work-actions"><button disabled={!p.hasMaster||lock||p.encoding} onClick={p.exportMaster}>WAV · 24 bits</button><button disabled={!p.hasMaster||lock||p.encoding} onClick={p.exportMP3}>MP3</button><button disabled={!p.hasMaster||lock||p.encoding} onClick={p.exportVideo}>MP4 / vidéo</button></div>
 {p.encoding&&<small>Encodage en cours — reste sur cette page.</small>}
 <small>Les fichiers MP3 et vidéo utilisent le même master audio. MP4 si le navigateur le permet, WebM sinon. La partition .morpho.json conserve les automatisations.</small>
 </div>}
 {notice&&<p role="status">{notice}</p>}{p.message&&<p role="status">{p.message}</p>}
 </section>;
}
