import React,{useState,useEffect,useRef} from 'react';
import {MORPHS} from './morph';
import {ATELIER} from './sunset';
import {MASTER_PRESETS,type MasterSettings} from './mastering';
import {choosePianoAudio} from './usbPiano';
import type {Study} from './collection';
import {cleanClip,cleanWork,splitClip,remorph,workDuration,midiFile,uid,type Work,type Clip,type Note} from './score';
type Props={studies:Study[];work:Work;change:(w:Work)=>void;undo:()=>void;canUndo:boolean;ready:boolean;busy:boolean;recording:boolean;play:(clips:Clip[],device?:string)=>Promise<void>;stop:()=>void;replace:(id:string)=>void;selected:string;choose:(id:string)=>void;position:number;message:string;hasMaster:boolean;masterInfo:{title:string;rawPeak:number;peak?:number;rate:number;channels:number;seconds:number}|null;settings:MasterSettings;onSettings:(s:MasterSettings)=>void;processedReady:boolean;auditioned:boolean;prepareMaster:()=>void;listenMaster:(raw:boolean)=>void;exportMaster:()=>void;exportMP3:()=>void;exportVideo:()=>void;encoding:boolean};
const secs=(ms:number)=>(ms/1000).toFixed(1)+' s';
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);}
const slug=(s:string)=>s.replace(/[^\p{L}\p{N}_ -]/gu,'').trim().slice(0,60)||'pianOrizon';
export function WorkPanel(p:Props){
 const {work,change,busy,recording,ready}=p;
 const [ports,setPorts]=useState<MediaDeviceInfo[]>([]),[device,setDevice]=useState(''),[loopOff,setLoopOff]=useState(false),[notice,setNotice]=useState(''),[reading,setReading]=useState(false);
 const detecting=useRef(false),active=useRef(true);
 const clip=work.clips.find(c=>c.id===p.selected)??work.clips.at(-1),capturedClips=clip?[clip]:[],captureDuration=clip?.duration??0,lock=busy||recording||reading;
 const file=useRef<HTMLInputElement>(null);
 function selectDevice(id:string){setDevice(id);let confirmed=false;try{confirmed=sessionStorage.getItem('pianorizon-loopoff:'+id)==='yes';}catch{}setLoopOff(confirmed);}
 function confirmLoopOff(value:boolean){setLoopOff(value);if(!device)return;try{if(value)sessionStorage.setItem('pianorizon-loopoff:'+device,'yes');else sessionStorage.removeItem('pianorizon-loopoff:'+device);}catch{}}
 async function getDevices(ask=false){if(detecting.current||lock)return;detecting.current=true;setReading(true);try{const {discoverInputs}=await import('./edition');const a=await discoverInputs(ask);if(!active.current)return;setPorts(a);const found=choosePianoAudio(a);if(found){selectDevice(found.deviceId);setNotice('');}else if(a.some(d=>d.label)){if(!a.some(d=>d.deviceId===device)){selectDevice('');}setNotice('Choisis l’entrée USB de ton piano.');}else{selectDevice('');setNotice(ask?'Entrée USB non identifiable. Vérifie le câble et les permissions audio.':'');}}catch(e){if(ask&&active.current)setNotice(String(e));}finally{detecting.current=false;if(active.current)setReading(false);}}
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 useEffect(()=>{if(ready&&!lock)void getDevices();},[ready]);

 async function importWork(f:File|undefined){if(!f)return;try{if(f.size>20*1024*1024)throw Error('Fichier trop volumineux.');const w=cleanWork(JSON.parse(await f.text()));if(work.clips.length&&!confirm('Remplacer les prises actuelles par cette sauvegarde ?'))return;if(!w)throw Error('Partition pianOrizon invalide.');change(w);p.choose('');setNotice('Œuvre importée.');}catch(e){setNotice(String(e));}finally{if(file.current)file.current.value='';}}
 return <section className="work-panel">
 <div className="work-top"><h2>Mon impro</h2>{clip&&<span>{secs(clip.duration)}</span>}</div>
 <div className="clip-editor edition-editor">
 {clip?<><select disabled={lock} aria-label="Prise MIDI" value={clip.id} onChange={e=>p.choose(e.target.value)}>{[...work.clips].reverse().map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
 <div className="work-actions">{busy?<button className="primary" onClick={p.stop}>Arrêter · {secs(p.position)}</button>:<button className="primary" disabled={!ready||lock} onClick={()=>void p.play([clip])}>Écouter sur le Yamaha</button>}
 <button disabled={lock} onClick={()=>download(new Blob([midiFile([clip])],{type:'audio/midi'}),slug(clip.name)+'.mid')}>MIDI</button></div>
 </>:<p>Dans Orizons, touche Enregistrer puis joue ta première note.</p>}
 <details><summary>Mes sauvegardes</summary><div className="work-actions">
 <button disabled={lock||!clip} onClick={()=>download(new Blob([JSON.stringify(work)],{type:'application/json'}),'Improvisations.morpho.json')}>Sauvegarder avec les Orizons</button>
 <button disabled={lock} onClick={()=>file.current?.click()}>Restaurer</button><input ref={file} type="file" accept=".json" hidden onChange={e=>void importWork(e.target.files?.[0])}/>
 {clip&&<button disabled={lock} onClick={()=>{if(confirm('Supprimer cette prise ?')){change({...work,clips:work.clips.filter(c=>c.id!==clip.id)});p.choose('');}}}>Supprimer cette prise</button>}
 <button disabled={lock||!p.canUndo} onClick={p.undo}>Annuler</button></div><small>Le fichier MIDI conserve les notes et le sustain. La sauvegarde complète inclut la morphose et ses variations.</small></details>
 {clip&&<>{!p.hasMaster||((p.masterInfo?.rawPeak??0)>=.9999)?<div className="master-step"><h3>Version audio</h3><p>Le Yamaha rejoue ta prise une fois. L’entrée USB se ferme avant le traitement des effets.</p>
 {device&&<div className="usb-audio-ready"><span>Entrée USB détectée</span><strong>{ports.find(d=>d.deviceId===device)?.label||'Piano USB'}</strong></div>}
 {!device&&<><button disabled={lock||reading||!ready} onClick={()=>void getDevices(true)}>{reading?'Détection…':'Autoriser / détecter l’audio USB'}</button><small>Si le navigateur demande l’accès audio, autorise-le pour identifier l’entrée USB. Aucun son n’est enregistré à cette étape.</small></>}
 {ports.some(d=>d.label)&&<details className="usb-help"><summary>Changer l’entrée USB</summary><select aria-label="Entrée audio d’édition" disabled={lock} value={device} onChange={e=>selectDevice(e.target.value)}><option value="">Choisir une entrée</option>{ports.filter(d=>d.label).map(d=><option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}</select></details>}
 {device&&<label className="local-check"><input type="checkbox" disabled={lock} checked={loopOff} onChange={e=>confirmLoopOff(e.target.checked)}/>Audio Loopback OFF · confirmé sur le piano.</label>}
 {device&&!loopOff&&<small>Sur le CLP-825, maintiens DEMO/SONG et PIANO/VOICE, puis appuie sur C6. Ne laisse aucun monitoring système actif. À confirmer une fois par session.</small>}
 <button className="primary" disabled={lock||!ready||!device||!loopOff||!capturedClips.length||captureDuration>180000} onClick={()=>void p.play(capturedClips,device)}>Créer le master audio</button>
 {captureDuration>180000&&<small>Limite de 3 minutes par capture. Choisis une prise plus courte.</small>}
 </div>:<><div className="master-step"><h3>Post-FX et mastering</h3>
 <div className="master-presets">{Object.entries(MASTER_PRESETS).map(([name,s])=><button key={name} disabled={lock||!p.hasMaster} aria-pressed={JSON.stringify(s)===JSON.stringify(p.settings)} onClick={()=>p.onSettings({...s})}>{name}</button>)}</div>
 <details className="atelier-details"><summary>Réglages fins</summary><div className="master-sliders">{([['warmth','Chaleur',-5,5,.5,' dB'],['air','Clarté',-5,5,.5,' dB'],['space','Espace',0,30,1,' %'],['width','Largeur stéréo',50,140,1,' %'],['dynamics','Compression douce',0,60,1,' %'],['level','Niveau RMS cible',-26,-16,1,' dBFS']] as const).map(([k,label,min,max,step,unit])=><label key={k}><span>{label} <small>{p.settings[k]}{unit}</small></span><input type="range" min={min} max={max} step={step} disabled={lock||!p.hasMaster} value={p.settings[k]} onChange={e=>p.onSettings({...p.settings,[k]:Number(e.target.value)})}/></label>)}</div></details>
 
 {!p.processedReady&&<button className="primary" disabled={lock} onClick={p.prepareMaster}>Appliquer les effets</button>}
 {p.processedReady&&<div className="master-meta"><small>Limiteur de crêtes · {(20*Math.log10(p.masterInfo?.peak||.00001)).toFixed(1)} dBFS · entrée USB fermée</small><div className="work-actions"><button disabled={lock} onClick={()=>p.listenMaster(true)}>A · Brute</button><button className="primary" disabled={lock} onClick={()=>p.listenMaster(false)}>B · Master</button></div></div>}
 </div>
 <div className="master-step"><h3>Exporter</h3>
 <div className="work-actions"><button disabled={!p.processedReady||lock||p.encoding} onClick={p.exportMaster}>WAV · 24 bits</button><button disabled={!p.processedReady||lock||p.encoding} onClick={p.exportMP3}>MP3</button><button disabled={!p.processedReady||lock||p.encoding} onClick={p.exportVideo}>MP4 / vidéo</button></div>
 {p.encoding&&<small>Encodage en cours — reste sur cette page.</small>}
 <small>MP4 si le navigateur le permet, WebM sinon. Télécharge les fichiers avant de quitter.</small></div>
 </> }</>}
 </div>
 {notice&&<p role="status">{notice}</p>}{p.message&&<p role="status">{p.message}</p>}
 </section>;
}

