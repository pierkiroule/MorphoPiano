import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Interweaver} from './engine';
import {VirtualPianist,PianoSound,STYLES,type Style} from './demo';
import {Dance,PALETTES,calm,type Pulse} from './dance';
import './style.css';

type Runtime={engine:Interweaver;pianist:VirtualPianist;sound:PianoSound;start:number;timer:number;replyTimers:Map<number,number>;counts:[number,number];overlap:number;last:number;activePlayer:Set<number>;activePartner:Set<number>;lastPlayer:number;lastPartner:number};
function App(){
 const [playing,setPlaying]=useState(false),[loading,setLoading]=useState(false),[style,setStyle]=useState<Style>('Ondulant'),[palette,setPalette]=useState(0),[presence,setPresence]=useState(.8),[solo,setSolo]=useState(false),[status,setStatus]=useState(''),[debug,setDebug]=useState(false),[stats,setStats]=useState({time:0,a:0,b:0,overlap:0,mode:'écoute'});
 const runtime=useRef<Runtime|null>(null),pending=useRef<PianoSound|null>(null),generation=useRef(0),stage=useRef<HTMLDivElement>(null),dance=useRef<Dance|null>(null),pulses=useRef<[Pulse,Pulse]>([calm(),calm()]),controls=useRef({presence,solo});
 controls.current={presence,solo};
 useEffect(()=>{const el=stage.current!;let d:Dance;try{d=new Dance(el,0);}catch{setStatus('WebGL indisponible : la démo sonore reste accessible.');return;}dance.current=d;d.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const resize=()=>d.resize(el.clientWidth||1,el.clientHeight||1),ro=new ResizeObserver(resize);ro.observe(el);resize();let raf=0,last=performance.now();
  const draw=(now:number)=>{const dt=Math.min(.1,(now-last)/1000);last=now;for(const p of pulses.current){p.energy*=Math.exp(-dt*2);p.density*=Math.exp(-dt*1.1);}d.draw(now/1000,pulses.current[0],pulses.current[1]);raf=requestAnimationFrame(draw);};
  raf=requestAnimationFrame(draw);return()=>{cancelAnimationFrame(raf);ro.disconnect();d.dispose();dance.current=null;};
 },[]);
 useEffect(()=>dance.current?.palette(palette),[palette]);
 function flash(lane:0|1,n:number,v:number){const p=pulses.current[lane];p.energy=Math.min(1,p.energy+.20+v/180);p.pitch=p.pitch*.7+(n-21)/87*.3;p.density=Math.min(1,p.density+.15);}
 function stop(){generation.current++;const r=runtime.current;runtime.current=null;if(r){clearInterval(r.timer);r.replyTimers.forEach(t=>clearTimeout(t));void r.sound.close();}if(pending.current){void pending.current.close();pending.current=null;}setLoading(false);setPlaying(false);}
 async function begin(nextStyle=style){
  stop();const g=++generation.current;setLoading(true);setStatus('');setStats({time:0,a:0,b:0,overlap:0,mode:'écoute'});const sound=new PianoSound();pending.current=sound;
  try{await sound.start();if(g!==generation.current){await sound.close();return;}
   pending.current=null;const r:Runtime={engine:new Interweaver(),pianist:new VirtualPianist(nextStyle),sound,start:performance.now(),timer:0,replyTimers:new Map(),counts:[0,0],overlap:0,last:0,activePlayer:new Set(),activePartner:new Set(),lastPlayer:0,lastPartner:0};runtime.current=r;
   r.timer=window.setInterval(()=>{
    if(runtime.current!==r)return;const now=performance.now()-r.start;
    for(const ev of r.pianist.tick(now)){const [kind,n,v]=ev.data;if(kind===144&&v>0){r.engine.on(n,v,now);r.sound.on(0,n,v);r.activePlayer.add(n);r.counts[0]++;r.lastPlayer=now;flash(0,n,v);}else{r.engine.off(n);r.sound.off(0,n);r.activePlayer.delete(n);}}
    const c=controls.current;
    if(c.solo){for(const [n,t] of r.replyTimers){clearTimeout(t);r.sound.off(1,n);}r.replyTimers.clear();r.activePartner.clear();}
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
 return <main>
  <header><div className="brand">Pianorizon<span>•°</span></div><div className="badge">DEMO · V0.1</div></header>
  <div className="heading"><h1>Quand deux horizons<br/>se rencontrent.</h1><p>Une improvisation. Deux présences. Aucun chemin imposé.</p></div>
  <div className="stage" ref={stage}><div className="legend"><span><i style={{background:colors.a}}/>Pianiste</span><span><i style={{background:colors.b}}/>Horizon</span></div></div>
  <section className="controls">
   <div className="styles" aria-label="Jeu du pianiste virtuel">{STYLES.map(s=><button key={s} aria-pressed={style===s} className={s===style?'selected':''} onClick={()=>{setStyle(s);if(playing)void begin(s);}}>{s}</button>)}</div>
   <div className="palette" aria-label="Palette bichrome">{PALETTES.map((p,i)=><button key={p.name} className={i===palette?'swatch selected':'swatch'} aria-label={p.name} aria-pressed={i===palette} title={p.name} onClick={()=>setPalette(i)}><i style={{background:p.a}}/><i style={{background:p.b}}/></button>)}</div>
   <button className="primary" disabled={loading} onClick={()=>playing?stop():void begin()}>{loading?'Ouverture…':playing?'Arrêter la danse':'Écouter la rencontre'}</button>
   <div className="mix"><label htmlFor="presence">Présence de l’horizon</label><input id="presence" type="range" min="0" max="1" step=".05" value={presence} onChange={e=>setPresence(Number(e.target.value))}/><button className={solo?'selected':''} aria-pressed={solo} onClick={()=>setSolo(x=>!x)}>{solo?'Solo':'À deux'}</button></div>
   <button className="subtle" disabled={loading} onClick={()=>void begin()}>Nouvelle improvisation</button>
   <details open={debug} onToggle={e=>setDebug(e.currentTarget.open)}><summary>Laboratoire du moteur</summary><div className="stats"><span>Durée <b>{stats.time} s</b></span><span>Pianiste <b>{stats.a}</b></span><span>Horizon <b>{stats.b}</b></span><span>Jeu simultané <b>{stats.overlap} s</b></span><span>Comportement <b>{stats.mode}</b></span></div><p>Les deux voix sont synthétisées localement. Le partenaire reçoit les mêmes messages note-on/note-off que recevra le futur moteur Web MIDI.</p></details>
   {status&&<p role="status">{status}</p>}
   <p className="foot">Sans piano connecté · Son de démonstration · Intelligence locale</p>
  </section>
 </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
