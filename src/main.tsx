import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Dance,PALETTES,calm,type Pulse} from './dance';
import {TouchPiano} from './TouchPiano';
import {MORPHS,normalizeMorph,transformedNotes,type Morph} from './morph';
import {MorphPiano} from './morphPiano';
import {PianoMidi} from './midi';
import {NativeMorph} from './nativeMorph';
import {YAMAHA_VOICES} from './yamaha';
import {PatinaPanel} from './PatinaPanel';
import type {PatinaPlayer} from './patinaPlayer';
import './style.css';
const STORAGE='pianorizon-morph-v1';
function load(){let raw:Record<string,unknown>={};try{raw=JSON.parse(localStorage.getItem(STORAGE)||'{}')||{};}catch{}return Object.fromEntries(MORPHS.map(m=>[m.id,normalizeMorph(m,raw[m.id])]));}
type Port={id:string;name:string|null};
function App(){
 const [index,setIndex]=useState(0),[profiles,setProfiles]=useState(load),[mix,setMix]=useState(.85),[mode,setMode]=useState<'touch'|'native'>('touch'),[ready,setReady]=useState(false),[loading,setLoading]=useState(false),[message,setMessage]=useState(''),[sampled,setSampled]=useState(0),[ports,setPorts]=useState<{inputs:Port[];outputs:Port[]}>({inputs:[],outputs:[]}),[input,setInput]=useState(''),[output,setOutput]=useState(''),[localOff,setLocalOff]=useState(false),[oscillate,setOscillate]=useState(false),[period,setPeriod]=useState(8);
 const profile=profiles[MORPHS[index].id],colors=PALETTES[profile.palette];
 const patina=useRef<PatinaPlayer|null>(null),audio=useRef<MorphPiano|null>(null),native=useRef<NativeMorph|null>(null),midi=useRef<PianoMidi|null>(null),stage=useRef<HTMLDivElement>(null),dance=useRef<Dance|null>(null),pulse=useRef<[Pulse,Pulse]>([calm(),calm()]),generation=useRef(0),state=useRef({profile,mix,index,mode,oscillate,period}),oscStart=useRef(0),manualMix=useRef(.85),middle=useRef(false),held=useRef(new Set<number>());
 state.current={profile,mix,index,mode,oscillate,period};
 function edit(k:keyof Morph,value:number){setProfiles(prev=>({...prev,[profile.id]:{...profile,[k]:value}}));}
 useEffect(()=>{try{localStorage.setItem(STORAGE,JSON.stringify(profiles));}catch{}},[profiles]);
 function signal(lane:0|1,n:number,v:number){const p=pulse.current[lane];p.energy+=(1-p.energy)*(.12+.37*Math.pow(v/127,.8));p.pitch=p.pitch*.76+(n-21)/87*.24;p.density+=(1-p.density)*.14;dance.current?.note(lane,n,v);}
 function noteOn(n:number,v:number){const s=state.current;if(!audio.current&&!native.current)return;held.current.add(n);audio.current?.on(n,v);native.current?.on(n,v);patina.current?.note(v);signal(0,n,v);for(const q of transformedNotes(n,v,s.profile))signal(1,q.n,q.v);}
 function noteOff(n:number){held.current.delete(n);audio.current?.off(n);native.current?.off(n);}
 function sustain(on:boolean){audio.current?.sustain(on);native.current?.sustain(on);}
 function stop(){const p=patina.current;patina.current=null;if(p)void p.close();generation.current++;held.current.clear();pulse.current=[calm(),calm()];dance.current?.resetNotes();const a=audio.current;audio.current=null;if(a)void a.close();native.current?.panic();native.current=null;const m=midi.current;midi.current=null;if(m)void m.dispose();setReady(false);setLoading(false);setOscillate(false);setSampled(0);middle.current=false;}
 function changeMode(next:'touch'|'native'){if(next===mode)return;stop();setMessage('');setPorts({inputs:[],outputs:[]});setInput('');setOutput('');setLocalOff(false);setMode(next);}
 function toggleOsc(){setOscillate(prev=>{if(!prev)oscStart.current=performance.now();return !prev;});}
 function manual(v:number){manualMix.current=v;setOscillate(false);setMix(v);}
 useEffect(()=>{const el=stage.current;if(!el)return;let d:Dance;try{d=new Dance(el,0);}catch{setMessage('WebGL indisponible : le piano reste jouable.');return;}dance.current=d;d.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;const resize=()=>d.resize(el.clientWidth||1,el.clientHeight||1),ro=new ResizeObserver(resize);ro.observe(el);resize();let raf=0,last=performance.now(),lastMix=-1;
 const frame=(now:number)=>{const dt=Math.min(.1,(now-last)/1000);last=now;const s=state.current;let x=s.mix;if(s.oscillate){x=.5+.5*Math.cos((now-oscStart.current)/1000/s.period*2*Math.PI);if(Math.abs(x-lastMix)>.018){lastMix=x;setMix(x);}}
 for(const p of pulse.current){p.energy*=Math.exp(-dt*1.25);p.density*=Math.exp(-dt*.75);}
 const level=audio.current?.outputLevel()??Math.min(1,(pulse.current[0].energy+pulse.current[1].energy)*.38);
 d.draw(now/1000,pulse.current[0],pulse.current[1],x,s.index,level);raf=requestAnimationFrame(frame);};raf=requestAnimationFrame(frame);
 return()=>{cancelAnimationFrame(raf);ro.disconnect();d.dispose();dance.current=null;};},[]);
 useEffect(()=>dance.current?.palette(profile.palette),[profile.palette]);
 useEffect(()=>{audio.current?.configure(profile,mix);native.current?.configure(profile,mix);},[profile,mix,ready]);
 useEffect(()=>{const hide=()=>{if(document.hidden)stop();};document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',stop);return()=>{document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',stop);stop();};},[]);
 async function begin(){stop();const g=++generation.current;setLoading(true);setMessage('Chargement du piano échantillonné…');const a=new MorphPiano();audio.current=a;
 try{await a.start((done,total)=>{if(g===generation.current)setMessage('Banque de piano · '+done+'/'+total);});if(g!==generation.current){await a.close();return;}a.configure(state.current.profile,state.current.mix);setSampled(a.sampled);setReady(true);setMessage(a.sampled?'Salamander Grand Piano · prêt':'Banque indisponible · synthèse de secours');}
 catch(e){if(g===generation.current){audio.current=null;setMessage('Audio : '+String(e));}await a.close();}finally{if(g===generation.current)setLoading(false);}
 }
 async function scan(){setLoading(true);setMessage('Recherche des ports MIDI…');try{
 if(!midi.current)midi.current=new PianoMidi({message:d=>{if(!native.current)return;const type=d[0]&240,ch=(d[0]&15)+1;if([2,3,4,5].includes(ch))return;if(type===144&&d[2])noteOn(d[1],d[2]);else if(type===128||type===144)noteOff(d[1]);else if(type===176&&d[1]===64)sustain(d[2]>=64);else if(type===176&&d[1]===66){if(d[2]>=64&&!middle.current){middle.current=true;setMix(v=>v>.5?0:1);setOscillate(false);}else if(d[2]<64)middle.current=false;}},status:s=>setMessage(s),lost:()=>{stop();setMessage('Piano déconnecté. Réactive Local Control si nécessaire.');}});
 const p=await midi.current.scan();setPorts(p);setInput(p.inputs.find(x=>/yamaha|clp/i.test(x.name??''))?.id??p.inputs[0]?.id??'');setOutput(p.outputs.find(x=>/yamaha|clp/i.test(x.name??''))?.id??p.outputs[0]?.id??'');setMessage(p.inputs.length&&p.outputs.length?'Sélectionne le piano puis confirme Local Control OFF.':'Aucun port MIDI disponible. Vérifie le câble USB et le navigateur.');
 }catch(e){setMessage(String(e));}finally{setLoading(false);}}
 async function connect(){const m=midi.current;if(!m||!localOff||!input||!output)return;setLoading(true);try{await m.bind(input,output,3);if(midi.current!==m)return;native.current=new NativeMorph(m);native.current.configure(state.current.profile,state.current.mix);setReady(true);setMessage('Yamaha connecté · moteur natif.');}catch(e){setMessage('MIDI : '+String(e));}finally{setLoading(false);}}
 const fields:[keyof Morph,string,number,number,number][]=[['brightness','Brillance',0,127,1],['reverb','Réverbération',0,127,1],['chorus','Chorus',0,127,1],['velocity','Dynamique',.4,1.15,.01],['release','Relâchement (aperçu)',.12,1.8,.01],['attack','Attaque (aperçu)',.003,.18,.001],['echo','Échos',0,.45,.01],['delay','Espacement des échos',0,.8,.01],['octave','Octave (− grave / + aigu)',-.32,.32,.01],['strings','Nappe de cordes',0,.4,.01],['warmth','Chaleur (aperçu)',0,5,.1]];
 return <main className="morph-app">
 <header><div className="brand">Pianorizon<span>•°</span></div><div className="badge">V0.9 · PATINE</div></header>
 <div className="heading"><p>Un nouvel horizon pour chaque improvisation.</p><div className="orizon-nav"><button aria-label="Style précédent" onClick={()=>setIndex(i=>(i+MORPHS.length-1)%MORPHS.length)}>‹</button><h1>O•° {profile.name}</h1><button aria-label="Style suivant" onClick={()=>setIndex(i=>(i+1)%MORPHS.length)}>›</button></div><p className="native-voice">{profile.description} · {YAMAHA_VOICES.find(v=>v.id===profile.voice)?.name}</p></div>
 <div className="session-modes"><button className={mode==='touch'?'selected':''} aria-pressed={mode==='touch'} onClick={()=>changeMode('touch')}>Explorer</button><button className={mode==='native'?'selected':''} aria-pressed={mode==='native'} onClick={()=>changeMode('native')}>Yamaha USB</button></div>
 <div className="stage stage-explore" ref={stage}><div className="legend"><span><i style={{background:colors.a}}/>Original</span><span><i style={{background:colors.b}}/>Morphose</span></div></div>
 <section className="controls">
 {mode==='touch'?<><div className="session-intro"><p>{ready?'Joue seul. Écoute ton piano changer.':'Découvre les styles avec de vrais sons de piano.'}</p><button className="primary" disabled={loading} onClick={()=>ready?stop():void begin()}>{loading?'Chargement…':ready?'Arrêter':'Jouer'}</button></div><TouchPiano enabled={ready} color={colors.a} onNote={noteOn} offNote={noteOff}/></>:<div className="editor"><p>Mode natif expérimental. Désactive Local Control sur le CLP-825, relie le piano en USB puis sélectionne ses ports. Le clavier transmet les notes ; le moteur Yamaha produit les deux timbres sur des canaux séparés.</p>{ready?<button onClick={stop}>Déconnecter</button>:<><button disabled={loading} onClick={()=>void scan()}>Rechercher le piano</button>{ports.inputs.length>0&&<><label>Entrée MIDI</label><select value={input} onChange={e=>setInput(e.target.value)}>{ports.inputs.map(p=><option key={p.id} value={p.id}>{p.name??p.id}</option>)}</select><label>Sortie MIDI</label><select value={output} onChange={e=>setOutput(e.target.value)}>{ports.outputs.map(p=><option key={p.id} value={p.id}>{p.name??p.id}</option>)}</select><label className="local-check"><input type="checkbox" checked={localOff} onChange={e=>setLocalOff(e.target.checked)}/>Local Control est désactivé sur le piano.</label><button className="primary" disabled={!localOff||loading||!input||!output} onClick={()=>void connect()}>Connecter</button></>}</>}<p>Réactive Local Control après déconnexion. Les effets audio logiciels ne sont pas envoyés au Yamaha.</p></div>}
 <div className="morph-mix"><div className="mix-label"><span>Original</span><b>{Math.round(mix*100)} %</b><span>Morphose</span></div><input aria-label="Mix original morphose" type="range" min="0" max="1" step=".01" value={mix} onChange={e=>manual(Number(e.target.value))}/><div className="mix-actions"><button onClick={()=>manual(0)}>Original</button><button onClick={toggleOsc} aria-pressed={oscillate} className={oscillate?'selected':''}>Oscillateur</button><button onClick={()=>manual(1)}>Morphose</button></div>{oscillate&&<label className="native-slider">Cycle · {period} s<input type="range" min="3" max="20" value={period} onChange={e=>setPeriod(Number(e.target.value))}/></label>}</div>
 <div className="morph-presets">{MORPHS.map((m,i)=><button key={m.id} aria-pressed={i===index} className={i===index?'selected':''} onClick={()=>setIndex(i)}>{m.name}</button>)}</div>
 <PatinaPanel profile={profile.id} ready={ready} native={mode==='native'} mix={mix} player={patina} shared={()=>audio.current?.patinaOutput()}/>
 <details><summary>Affiner cet O•°</summary><div className="editor">{fields.filter(([k])=>mode==='touch'||!['attack','release','warmth'].includes(k)).map(([k,label,min,max,step])=><label key={k} className="native-slider"><span>{label} · {Number(profile[k]).toFixed(step===1?0:step===.001?3:2)}</span><input aria-label={label} type="range" min={min} max={max} step={step} value={Number(profile[k])} onChange={e=>edit(k,Number(e.target.value))}/></label>)}<button onClick={()=>setProfiles(prev=>({...prev,[profile.id]:{...MORPHS[index]}}))}>Réinitialiser ce style</button></div></details>
 {message&&<p role="status">{message}</p>}
 <p className="foot">Un seul pianiste. Aucun accompagnement généré.<br/>{mode==='touch'?(sampled?'Piano échantillonné · ':'Aperçu local · '):'Moteur Yamaha natif · '}<a href="https://github.com/Tonejs/audio/tree/master/salamander" target="_blank" rel="noreferrer">Salamander Grand Piano V3</a> · Alexander Holm · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a></p>
 </section></main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
