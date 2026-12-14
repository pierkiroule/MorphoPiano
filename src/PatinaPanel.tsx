import React,{useEffect,useRef,useState} from 'react';
import {PATINAS,DEFAULT_PATINA,normalizePatina,audioURL,type PatinaSettings,type PatinaId} from './patina';
import {PatinaPlayer} from './patinaPlayer';
const STORAGE='pianorizon-patina-v1';
function load(){try{return JSON.parse(localStorage.getItem(STORAGE)||'{}') as Record<string,unknown>;}catch{return {};}}
type Props={profile:string;ready:boolean;native:boolean;mix:number;player:React.RefObject<PatinaPlayer|null>;shared:()=>{context:AudioContext;output:AudioNode}|undefined};
export function PatinaPanel({profile,ready,native,mix,player,shared}:Props){
 const [saved,setSaved]=useState(load),[enabled,setEnabled]=useState(false),[status,setStatus]=useState(''),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false);
 const settings=normalizePatina(saved?.[profile]??DEFAULT_PATINA),source=PATINAS.find(p=>p.id===settings.id)!;
 const latest=useRef({settings,mix});latest.current={settings,mix};
 function patch(p:Partial<PatinaSettings>){setSaved(old=>({...old,[profile]:{...normalizePatina(old?.[profile]),...p}}));}
 useEffect(()=>{try{localStorage.setItem(STORAGE,JSON.stringify(saved));}catch{}},[saved]);
 useEffect(()=>{setDraft(settings.url);},[profile,settings.url]);
 function stop(){const p=player.current;player.current=null;if(p)void p.close();setEnabled(false);setBusy(false);setStatus('');}
 useEffect(()=>{if(!ready)stop();},[ready]);
 useEffect(()=>()=>{const p=player.current;player.current=null;if(p)void p.close();},[]);
 async function toggle(){if(enabled){stop();return;}if(!ready||player.current)return;
  setBusy(true);try{const p=new PatinaPlayer(shared());player.current=p;await p.resume();if(player.current!==p)return;setEnabled(true);setBusy(false);}
  catch(e){stop();setStatus(String(e));}
 }
 useEffect(()=>{
  if(!enabled||!ready||!player.current)return;
  const p=player.current;let cancelled=false;
  if(settings.id==='custom'&&!settings.url){stop();setStatus('Colle une URL audio puis valide.');return;}
  setBusy(true);setStatus('Chargement de la patine…');
  p.select(latest.current.settings,latest.current.mix).then(ok=>{if(!cancelled&&ok){setStatus('Patine active');setBusy(false);}}).catch(e=>{if(!cancelled){stop();setStatus('Impossible de charger cette texture : '+String(e)+'. Vérifie le lien et les permissions CORS.');}});
  return()=>{cancelled=true;};
 },[enabled,ready,profile,settings.id,settings.url]);
 useEffect(()=>{player.current?.update(settings,mix);},[settings.amount,settings.reactive,mix,profile,settings.id,settings.url]);
 function validate(){try{const url=audioURL(draft);patch({url,id:'custom'});setStatus('URL enregistrée.');}catch(e){setStatus(String(e));}}
 return <div className="patina-panel">
  <div className="patina-head"><div><strong>Patine<span>•°</span></strong><small>La matière sonore de ton piano</small></div><button disabled={!ready||(!enabled&&busy)} aria-pressed={enabled} className={enabled?'selected':''} onClick={()=>void toggle()}>{enabled?'Couper':'Activer'}</button></div>
  <div className="patina-options">{PATINAS.map(p=><button key={p.id} aria-pressed={settings.id===p.id} className={settings.id===p.id?'selected':''} onClick={()=>{if(p.id==='custom'&&!settings.url&&enabled)stop();patch({id:p.id as PatinaId});}}>{p.name}</button>)}</div>
  {settings.id==='custom'&&<div className="patina-url"><input type="url" aria-label="URL du fichier audio" placeholder="https://…/texture.mp3" value={draft} onChange={e=>setDraft(e.target.value)}/><button onClick={validate}>Valider</button><small>MP3, WAV, OGG… lien direct HTTPS compatible CORS, 12 Mo maximum. Utilise des sons dont tu as les droits.</small></div>}
  <label className="native-slider"><span>Intensité · {Math.round(settings.amount*100)} %</span><input aria-label="Intensité de la patine" type="range" min="0" max="1" step=".01" value={settings.amount} onChange={e=>patch({amount:Number(e.target.value)})}/></label>
  <div className="patina-options patina-behavior"><button aria-pressed={settings.reactive} className={settings.reactive?'selected':''} onClick={()=>patch({reactive:true})}>Au rythme du jeu</button><button aria-pressed={!settings.reactive} className={!settings.reactive?'selected':''} onClick={()=>patch({reactive:false})}>Ambiance continue</button></div>
  {status&&<small role="status">{status}</small>}
  {!ready&&<small>Active d’abord le piano.</small>}
  {native&&<small>En USB, la patine sort par l’audio du téléphone/ordinateur (USB Audio si sélectionné), pas par les messages MIDI.</small>}
  {source.source?<a className="patina-credit" href={source.source} target="_blank" rel="noreferrer">{source.credit}</a>:<small>{source.credit}</small>}
  <small>La patine suit le mix Original ↔ Morphose.</small>
 </div>;
}
