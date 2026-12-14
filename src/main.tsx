import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Interweaver} from './engine';
import {VirtualPianist,PianoSound,STYLES,type Style} from './demo';
import {Dance,PALETTES,calm,type Pulse} from './dance';
import {ORIZONS,COMMANDS,defaultConfig,normalizeConfig,moveCommand,type Config,type Command} from './orizons';
import {YAMAHA_VOICES,type YamahaSettings,type PianoVoice} from './yamaha';
import {TouchPiano} from './TouchPiano';
import {EXPLORE_SCALE} from './explore';
import './style.css';
const STORAGE='pianorizon-orizons-v2';
function loadConfigs():Record<string,Config>{let raw:Record<string,unknown>={};try{raw=JSON.parse(localStorage.getItem(STORAGE)||'{}')||{};}catch{}return Object.fromEntries(ORIZONS.map(o=>[o.id,normalizeConfig(o,raw[o.id])]));}
function CommandButton({id,on,change,edit}:{id:Command;on:boolean;change:()=>void;edit:()=>void}){
 const c=COMMANDS.find(c=>c.id===id)!;const timer=useRef<number>(0),long=useRef(false),start=useRef({x:0,y:0}),moved=useRef(false);
 const clear=()=>{window.clearTimeout(timer.current);timer.current=0;};useEffect(()=>clear,[]);
 return <button className={'command '+(on?'selected':'')} aria-pressed={on} aria-label={c.label+' : '+(on?'actif':'inactif')} onPointerDown={e=>{clear();long.current=false;moved.current=false;start.current={x:e.clientX,y:e.clientY};timer.current=window.setTimeout(()=>{long.current=true;edit();},550);}} onPointerMove={e=>{if(Math.hypot(e.clientX-start.current.x,e.clientY-start.current.y)>12){moved.current=true;clear();}}} onPointerUp={clear} onPointerCancel={()=>{moved.current=true;clear();}} onPointerLeave={clear} onContextMenu={e=>e.preventDefault()} onClick={e=>{if(e.detail===0||(!long.current&&!moved.current))change();long.current=false;moved.current=false;}}><span aria-hidden="true">{c.icon}</span><small>{c.label}</small></button>;
}

type SessionMode='explorer'|'ecouter';
type Runtime={mode:SessionMode;engine:Interweaver;pianist:VirtualPianist|null;sound:PianoSound;start:number;timer:number;replyTimers:Map<number,number>;counts:[number,number];overlap:number;last:number;activePlayer:Set<number>;activePartner:Set<number>;lastPlayer:number;lastPartner:number};
function App(){
 const [sessionMode,setSessionMode]=useState<SessionMode>('explorer'),[playing,setPlaying]=useState(false),[loading,setLoading]=useState(false),[style,setStyle]=useState<Style>('Ondulant'),[orizonIndex,setOrizonIndex]=useState(0),[configs,setConfigs]=useState(loadConfigs),[page,setPage]=useState(0),[edit,setEdit]=useState<number|null>(null),[presence,setPresence]=useState(.8),[solo,setSolo]=useState(false),[status,setStatus]=useState(''),[debug,setDebug]=useState(false),[stats,setStats]=useState({time:0,a:0,b:0,overlap:0,mode:'écoute'});
 const orizon=ORIZONS[orizonIndex],config=configs[orizon.id],palette=config.palette;
 const updateConfig=(fn:(c:Config)=>Config)=>setConfigs(old=>({...old,[orizon.id]:fn(old[orizon.id])}));
 const swipe=useRef<{x:number;y:number}|null>(null);
 useEffect(()=>{try{localStorage.setItem(STORAGE,JSON.stringify(configs));}catch{}},[configs]);
 const runtime=useRef<Runtime|null>(null),pending=useRef<PianoSound|null>(null),generation=useRef(0),stage=useRef<HTMLDivElement>(null),dance=useRef<Dance|null>(null),pulses=useRef<[Pulse,Pulse]>([calm(),calm()]),controls=useRef({presence,solo,orizon,flags:config.flags,yamaha:config.yamaha});
 controls.current={presence,solo,orizon,flags:config.flags,yamaha:config.yamaha};
 useEffect(()=>{const el=stage.current!;let d:Dance;try{d=new Dance(el,0);}catch{setStatus('WebGL indisponible : la démo sonore reste accessible.');return;}dance.current=d;d.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const resize=()=>d.resize(el.clientWidth||1,el.clientHeight||1),ro=new ResizeObserver(resize);ro.observe(el);resize();let raf=0,last=performance.now();
  const draw=(now:number)=>{const dt=Math.min(.1,(now-last)/1000);last=now;for(const p of pulses.current){p.energy*=Math.exp(-dt*1.25);p.density*=Math.exp(-dt*.75);}d.draw(now/1000,pulses.current[0],pulses.current[1],controls.current.solo?0:controls.current.presence,ORIZONS.findIndex(o=>o.id===controls.current.orizon.id),runtime.current?.sound.outputLevel()??0);raf=requestAnimationFrame(draw);};
  raf=requestAnimationFrame(draw);return()=>{cancelAnimationFrame(raf);ro.disconnect();d.dispose();dance.current=null;};
 },[]);
 useEffect(()=>dance.current?.palette(palette),[palette]);
 function flash(lane:0|1,n:number,v:number){const p=pulses.current[lane];p.energy+=(1-p.energy)*(.12+.37*Math.pow(v/127,.8));p.pitch=p.pitch*.76+(n-21)/87*.24;p.density+=(1-p.density)*.14;dance.current?.note(lane,n,v);}
 function stop(){generation.current++;pulses.current=[calm(),calm()];dance.current?.resetNotes();const r=runtime.current;runtime.current=null;if(r){clearInterval(r.timer);r.replyTimers.forEach(t=>clearTimeout(t));void r.sound.close();}if(pending.current){void pending.current.close();pending.current=null;}setLoading(false);setPlaying(false);}
 function playerOn(r:Runtime,n:number,v:number,now:number){
  for(const partner of [...r.activePartner]){const interval=((partner-n)%12+12)%12;if(partner===n||([1,2,6,10,11].includes(interval)&&Math.abs(partner-n)<10)){const timer=r.replyTimers.get(partner);if(timer)clearTimeout(timer);r.replyTimers.delete(partner);r.activePartner.delete(partner);r.sound.off(1,partner);}}
  r.engine.on(n,v,now);r.sound.on(0,n,v);r.activePlayer.add(n);r.counts[0]++;r.lastPlayer=now;flash(0,n,v);
 }
 function playerOff(r:Runtime,n:number){r.engine.off(n);r.sound.off(0,n);r.activePlayer.delete(n);}
 function touchOn(n:number,v:number){const r=runtime.current;if(r?.mode==='explorer')playerOn(r,n,v,performance.now()-r.start);}
 function touchOff(n:number){const r=runtime.current;if(r?.mode==='explorer')playerOff(r,n);}
 function chooseMode(mode:SessionMode){if(mode===sessionMode)return;stop();setSessionMode(mode);setStatus('');setStats({time:0,a:0,b:0,overlap:0,mode:'écoute'});}
 async function begin(nextStyle=style,mode:SessionMode=sessionMode){
  stop();const g=++generation.current;setLoading(true);setStatus('');setStats({time:0,a:0,b:0,overlap:0,mode:'écoute'});const sound=new PianoSound();pending.current=sound;
  try{await sound.start(mode==='explorer');if(g!==generation.current){await sound.close();return;}
   pending.current=null;const r:Runtime={mode,engine:new Interweaver(),pianist:mode==='ecouter'?new VirtualPianist(nextStyle):null,sound,start:performance.now(),timer:0,replyTimers:new Map(),counts:[0,0],overlap:0,last:0,activePlayer:new Set(),activePartner:new Set(),lastPlayer:0,lastPartner:0};runtime.current=r;
   if(mode==='explorer')r.engine.guide(EXPLORE_SCALE);
   const initial=controls.current;r.engine.configure(initial.orizon,initial.flags);sound.configure(initial.flags,initial.yamaha,initial.solo?0:initial.presence);
   r.timer=window.setInterval(()=>{
    if(runtime.current!==r)return;const now=performance.now()-r.start;
    for(const ev of r.pianist?.tick(now)??[]){const [kind,n,v]=ev.data;if(kind===144&&v>0)playerOn(r,n,v,now);else playerOff(r,n);}
    const c=controls.current;r.engine.configure(c.orizon,c.flags);
    if(c.solo||c.presence===0||(!c.flags.echo&&!c.flags.tressage&&!c.flags.derive)){for(const [n,t] of r.replyTimers){clearTimeout(t);r.sound.off(1,n);}r.replyTimers.clear();r.activePartner.clear();}
    else for(const note of r.engine.tick(now,c.presence)){
     const old=r.replyTimers.get(note.n);if(old)clearTimeout(old);
     r.sound.on(1,note.n,note.v);r.activePartner.add(note.n);r.counts[1]++;r.lastPartner=now;flash(1,note.n,note.v);
     const t=window.setTimeout(()=>{if(runtime.current!==r||r.replyTimers.get(note.n)!==t)return;r.replyTimers.delete(note.n);r.sound.off(1,note.n);r.activePartner.delete(note.n);},note.len);r.replyTimers.set(note.n,t);
    }
    if(r.activePlayer.size&&r.activePartner.size)r.overlap+=Math.min(100,now-r.last);
    r.last=now;if(Math.floor(now/250)!==Math.floor((now-25)/250))setStats({time:Math.floor(now/1000),a:r.counts[0],b:r.counts[1],overlap:Math.round(r.overlap/1000),mode:c.solo?'solo':r.engine.mode});
   },25);setPlaying(true);
  }catch(e){if(g===generation.current){setStatus('Audio : '+String(e));pending.current=null;}await sound.close();}
  finally{if(g===generation.current)setLoading(false);}
 }
 useEffect(()=>{const hide=()=>{if(document.hidden)stop();};document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',stop);return()=>{document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',stop);stop();};},[]);
 const colors=PALETTES[palette];
 useEffect(()=>{runtime.current?.sound.configure(config.flags,config.yamaha,solo?0:presence);},[config.flags,config.yamaha,playing,presence,solo]);
 return <main>
  <header><div className="brand">Pianorizon<span>•°</span></div><div className="badge">V0.6 · EXPLORER</div></header>
  <div className="heading"><p>Quand deux horizons se rencontrent.</p><div className="orizon-nav"><button aria-label="Orizon précédent" onClick={()=>{setOrizonIndex(i=>(i+ORIZONS.length-1)%ORIZONS.length);setEdit(null);}}>‹</button><h1>O•° {orizon.name}</h1><button aria-label="Orizon suivant" onClick={()=>{setOrizonIndex(i=>(i+1)%ORIZONS.length);setEdit(null);}}>›</button></div><p className="native-voice">{YAMAHA_VOICES.find(v=>v.id===config.yamaha.voice)?.name} · {orizon.description}</p></div>
  <div className="session-modes" aria-label="Mode de jeu"><button aria-pressed={sessionMode==='explorer'} className={sessionMode==='explorer'?'selected':''} onClick={()=>chooseMode('explorer')}>Explorer</button><button aria-pressed={sessionMode==='ecouter'} className={sessionMode==='ecouter'?'selected':''} onClick={()=>chooseMode('ecouter')}>Écouter</button></div>
  <div className={'stage '+(sessionMode==='explorer'?'stage-explore':'')} ref={stage}><div className="legend"><span><i style={{background:colors.a}}/>{sessionMode==='explorer'?'Toi':'Pianiste'}</span><span><i style={{background:colors.b}}/>Horizon</span></div></div>
  <section className="controls">
   <div className="session-intro"><p>{sessionMode==='explorer'?(playing?(stats.a===0?'Joue quelques notes. Horizon t’écoute.':'Continue à jouer, ou laisse un silence.'): 'Joue librement. L’autre horizon s’entrelace à tes notes.'): 'Deux pianistes virtuels improvisent ensemble.'}</p><button className="primary" disabled={loading} onClick={()=>playing?stop():void begin()}>{loading?'Ouverture…':playing?'Arrêter':sessionMode==='explorer'?'Commencer à jouer':'Écouter la rencontre'}</button></div>
   {sessionMode==='explorer'&&<TouchPiano enabled={playing&&!loading} color={colors.a} onNote={touchOn} offNote={touchOff}/>}
   <div className="mix"><label htmlFor="presence">Pédale virtuelle · Présence {Math.round(presence*100)} %</label><input id="presence" type="range" min="0" max="1" step=".01" value={presence} onChange={e=>setPresence(Number(e.target.value))}/><button className={solo?'selected':''} aria-pressed={solo} onClick={()=>setSolo(x=>!x)}>{solo?'Solo':'À deux'}</button></div>
   <div className="command-carousel" onPointerDown={e=>{swipe.current={x:e.clientX,y:e.clientY};}} onPointerUp={e=>{const p=swipe.current;swipe.current=null;if(p&&Math.abs(e.clientX-p.x)>48&&Math.abs(e.clientY-p.y)<35){setPage(i=>(i+(e.clientX<p.x?1:3))%4);setEdit(null);}}} onPointerCancel={()=>{swipe.current=null;}}>
    <button className="arrow" aria-label="Panneau précédent" onClick={()=>{setPage(i=>(i+3)%4);setEdit(null);}}>‹</button>
    <div className="command-bank" key={page}>{config.slots.slice(page*3,page*3+3).map((id,i)=><CommandButton key={id} id={id} on={config.flags[id]} change={()=>updateConfig(c=>({...c,flags:{...c.flags,[id]:!c.flags[id]}}))} edit={()=>setEdit(page*3+i)}/>)}</div>
    <button className="arrow" aria-label="Panneau suivant" onClick={()=>{setPage(i=>(i+1)%4);setEdit(null);}}>›</button>
   </div>
   <div className="dots" aria-label="Panneaux">{['A','B','C','D'].map((letter,i)=><button key={letter} aria-label={'Panneau '+letter} aria-current={page===i?'page':undefined} className={page===i?'current':''} onClick={()=>{setPage(i);setEdit(null);}}><span/></button>)}</div>
   {edit!==null&&<div className="editor"><label>Remplacer la commande {edit%3+1}</label><select value={config.slots[edit]} onChange={e=>{const id=e.target.value as Command;updateConfig(c=>({...c,slots:moveCommand(c.slots,edit,id)}));setEdit(null);}}>{COMMANDS.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select><button onClick={()=>setEdit(null)}>Fermer</button></div>}
   <details><summary>Personnaliser · Yamaha CLP-825</summary><p>Sonorité et réglages MIDI de l’alter ego. La démo utilise une approximation locale, pas les échantillons Yamaha.</p><div className="editor"><label htmlFor="nativeVoice">Sonorité native</label><select id="nativeVoice" value={config.yamaha.voice} onChange={e=>updateConfig(c=>({...c,yamaha:{...c.yamaha,voice:e.target.value as PianoVoice}}))}>{YAMAHA_VOICES.slice(0,5).map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select>{([['volume','Volume'],['pan','Panoramique'],['expression','Expression'],['reverb','Réverbération'],['chorus','Chorus'],['brightness','Brillance (Feutré)']] as const).map(([k,label])=><label key={k} className="native-slider"><span>{label} · {config.yamaha[k]}</span><input aria-label={label} type="range" min="0" max="127" value={config.yamaha[k]} onChange={e=>updateConfig(c=>({...c,yamaha:{...c.yamaha,[k]:Number(e.target.value)}}))}/></label>)}</div><p>Appui long sur une commande pour la déplacer. Les flèches et le balayage changent de panneau sans interrompre le jeu.</p><div className="palette" aria-label="Palette bichrome">{PALETTES.map((p,i)=><button key={p.name} className={i===palette?'swatch selected':'swatch'} aria-label={p.name} aria-pressed={i===palette} title={p.name} onClick={()=>updateConfig(c=>({...c,palette:i}))}><i style={{background:p.a}}/><i style={{background:p.b}}/></button>)}</div><div className="editor"><label>Commande du panneau</label><div className="slots">{config.slots.slice(page*3,page*3+3).map((id,i)=><button key={id} onClick={()=>setEdit(page*3+i)}>{COMMANDS.find(c=>c.id===id)?.label}</button>)}</div></div><button className="subtle" onClick={()=>updateConfig(()=>defaultConfig(orizon))}>Réinitialiser cet O•°</button></details>
   <details open={debug} onToggle={e=>setDebug(e.currentTarget.open)}><summary>Laboratoire de démonstration</summary>{sessionMode==='ecouter'&&<div className="styles" aria-label="Jeu du pianiste virtuel">{STYLES.map(s=><button key={s} aria-pressed={style===s} className={s===style?'selected':''} onClick={()=>{setStyle(s);if(playing)void begin(s);}} >{s}</button>)}</div>}<button className="subtle" disabled={loading} onClick={()=>void begin()}>{sessionMode==='explorer'?'Nouvelle rencontre':'Nouvelle improvisation'}</button><div className="stats"><span>Durée <b>{stats.time} s</b></span><span>Pianiste <b>{stats.a}</b></span><span>Horizon <b>{stats.b}</b></span><span>Jeu simultané <b>{stats.overlap} s</b></span><span>Comportement <b>{stats.mode}</b></span></div><p>{sessionMode==='explorer'?'Ton clavier tactile pilote un flux de notes. Le second horizon répond en temps réel.':'Deux flux MIDI simulés, deux voix Web Audio indépendantes.'} La pédale règle la présence de l’alter ego.</p></details>
   {status&&<p role="status">{status}</p>}
   <p className="foot">Sans piano connecté · Intelligence locale<br/>Rencontrer sur Yamaha : connexion matérielle à venir.</p>
  </section>
 </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
