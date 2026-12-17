import React,{useEffect,useRef,useState,useMemo} from 'react';
import {padAt,editPad,renderPad,type Pad,buildKit,clamp,readKit,renderBar,type Kit} from './chop';
import {download,wav24} from './edition';

type Props={b:AudioBuffer;id:string;c:AudioContext;name:string;useLoop:(file:File)=>Promise<boolean>;leave:()=>void};
export function Chopper({b,id,c,name,useLoop,leave}:Props){
 const key='po-kit-'+id+'-'+b.sampleRate;
 const [kit,set]=useState<Kit>(()=>{try{return readKit(b,JSON.parse(localStorage.getItem(key)??'null'))}catch{return buildKit(b)}});
 const [pad,select]=useState(0),[step,mark]=useState(-1),[playing,play]=useState(false),[error,warn]=useState('');
 const taps=useRef<number[]>([]);
 function tap(){
   const now=performance.now();
   if(now-(taps.current.at(-1)??0)>1400)taps.current=[];
   taps.current=[...taps.current.slice(-5),now];
   const t=taps.current;
   if(t.length>1)set({...kit,bpm:clamp(Math.round(60000*(t.length-1)/(now-t[0])),50,200)});
 }
 const current=useRef(kit),sources=useRef(new Set<AudioBufferSourceNode>()),timer=useRef(0);
 current.current=kit;
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(kit))}catch{warn('Sauvegarde locale indisponible.')}},[kit,key]);
 const bars=useMemo(()=>{
   const a=b.getChannelData(0),r=b.getChannelData(b.numberOfChannels-1);
   return Array.from({length:220},(_,i)=>{
    let v=0;
    for(let j=Math.floor(i*b.length/220);j<(i+1)*b.length/220;j++)v=Math.max(v,Math.abs(a[j]),Math.abs(r[j]));
    return Math.max(.02,Math.sqrt(v));
   });
 },[b]);
 const cache=useRef(new Map<number,{key:string;audio:AudioBuffer}>());
 function strike(i:number,t:number){
   const k=current.current,key=JSON.stringify([padAt(k,i),k.bpm]);
   let hit=cache.current.get(i);
   if(hit?.key!==key){
     const pcm=renderPad(b,k,i),audio=c.createBuffer(pcm.length,pcm[0].length,b.sampleRate);
     pcm.forEach((v,j)=>audio.getChannelData(j).set(v));
     hit={key,audio};cache.current.set(i,hit);
   }
   const s=c.createBufferSource(),g=c.createGain();
   g.gain.value=.42;s.buffer=hit.audio;s.connect(g).connect(c.destination);sources.current.add(s);
   s.onended=()=>{sources.current.delete(s);g.disconnect()};s.start(t);
 }
 function halt(){
   clearInterval(timer.current);
   for(const s of sources.current)s.stop();
   sources.current.clear();
 }
 function stop(){halt();play(false);mark(-1);}
 useEffect(()=>{const hide=()=>{if(document.hidden)stop()};document.addEventListener('visibilitychange',hide);return()=>{halt();document.removeEventListener('visibilitychange',hide)}},[]);
 function start(){
   void c.resume();play(true);
   let next=c.currentTime+.035,i=0;
   const tick=()=>{
     if(next<c.currentTime-.1)next=c.currentTime+.01;
     while(next<c.currentTime+.065){
       current.current.rows.forEach((m,p)=>{if(m&(1<<i))strike(p,next)});
       mark(i);next+=15/current.current.bpm;i=(i+1)%16;
     }
   };
   tick();timer.current=window.setInterval(tick,20);
 }
 function save(use:boolean){
   stop();
   const pcm=renderBar(b,kit);
   if(!pcm.peak){warn('Sélectionne au moins une frappe audible.');return;}
   const filename=name.replace(/\.[^.]+$/,'')+' · '+kit.bpm+' BPM.wav';
   const file=new File([wav24(pcm)],filename,{type:'audio/wav'});
   if(use)void useLoop(file);else download(file,filename);
 }
 const fx=padAt(kit,pad),lo=kit.cuts[pad],hi=kit.cuts[pad+1];
 const min=Math.max(1,Math.min(hi-lo,Math.round(.005*b.sampleRate)));
 const zoom=useMemo(()=>{
   const x=b.getChannelData(0),y=b.getChannelData(b.numberOfChannels-1);
   return Array.from({length:200},(_,i)=>{
     let peak=0;
     for(let j=lo+Math.floor(i*(hi-lo)/200);j<lo+(i+1)*(hi-lo)/200;j++)peak=Math.max(peak,Math.abs(x[j]),Math.abs(y[j]));
     return Math.max(.02,Math.sqrt(peak));
   });
 },[lo,hi,b]);
 function change(p:Partial<Pad>){set(k=>editPad(k,pad,p));warn('')}
 function audition(){void c.resume();strike(pad,c.currentTime);}
 function trim(key:'start'|'end',title:string,a:number,z:number){
   const n=fx[key],ms=Math.max(1,Math.round(b.sampleRate/1000));
   return <div className="trim-line">
    <label>{title} · {Math.round((n-lo)*1000/b.sampleRate)} ms
     <input type="range" min={a} max={z} step="1" value={n} onChange={e=>change({[key]:+e.target.value})}/>
    </label>
    {[-1,1].map(d=><button key={d} aria-label={title+(d<0?' moins':' plus')+' une milliseconde'} disabled={n+d*ms<a||n+d*ms>z} onClick={()=>change({[key]:n+d*ms})}>{d<0?'−':'+'}</button>)}
   </div>
 }
 const dials=[['pitch','Hauteur',-12,12],['gain','Volume',0,150],['tone','Clarté',0,100],['decay','Tenue',0,100]] as const;
 return <div className="chopper">
  <button onClick={leave}>‹ Mes sons</button>
  <h3>Drum Chopper•°</h3><p>{name}</p>
  <div className="pins">{['Détecter les frappes','8 parts égales'].map((x,i)=><button key={x} onClick={()=>(!kit.pads||confirm('Redécouper et réinitialiser les réglages des 8 pads ? Le rythme sera conservé.'))&&set({...kit,pads:undefined,cuts:buildKit(b,!!i).cuts})}>{x}</button>)}</div>
  <svg viewBox="0 0 220 50" role="img" aria-label="Découpe du son en huit pads">
   <rect x={220*fx.start/b.length} width={220*(fx.end-fx.start)/b.length} height="50" fill="currentColor" opacity=".23"/>
   {bars.map((v,i)=><line key={i} x1={i} x2={i} y1={25-23*v} y2={25+23*v} stroke="currentColor" strokeWidth=".7"/>)}
   {kit.cuts.map((n,i)=><line key={i} x1={220*n/b.length} x2={220*n/b.length} y2="50" stroke="white" strokeWidth=".55"/>)}
  </svg>
  <p>Touche un pad pour l’écouter. Chaque pad possède ses propres réglages.</p>
  <div className="drumpads">{kit.rows.map((_,i)=><button key={i} aria-pressed={pad===i} onClick={()=>{select(i);void c.resume();strike(i,c.currentTime)}}>P{i+1}</button>)}</div>
  <details className="padfx">
   <summary>Façonner P{pad+1} · découpe et effets</summary>
   <div className="pins"><button className="primary" onClick={audition}>▶ Écouter P{pad+1}</button>
    <button aria-pressed={fx.reverse} onClick={()=>change({reverse:!fx.reverse})}>À l’envers</button>
    <button onClick={()=>change(padAt({...kit,pads:undefined},pad))}>Réinitialiser P{pad+1}</button></div>
   <svg viewBox="0 0 200 44" aria-label="Zone conservée du pad sélectionné" role="img">
    <rect x={200*(fx.start-lo)/(hi-lo)} width={200*(fx.end-fx.start)/(hi-lo)} height="44" fill="currentColor" opacity=".18"/>
    {zoom.map((v,i)=><line key={i} x1={i} x2={i} y1={22-21*v} y2={22+21*v} stroke="currentColor" opacity={lo+i*(hi-lo)/200>=fx.start&&lo+i*(hi-lo)/200<fx.end?1:.18} strokeWidth=".8"/>)}
   </svg>
   {trim('start' ,'Début',lo,fx.end-min)}
   {trim('end','Fin',fx.start+min,hi)}
   {dials.map(([key,title,a,z])=><label key={key}>{title} · {fx[key]} {key==='pitch'?'demi-tons':'%'}
    <input type="range" min={a} max={z} step="1" value={fx[key]} onChange={e=>change({[key]:+e.target.value})}/>
   </label>)}
   <small>La hauteur change la vitesse du son. Le tempo du rythme reste fixe.</small>
  </details>
  <h3>Une mesure · 16 pas</h3>
  <small>Tempo initial estimé selon la durée du fichier. Modifie-le sans changer la hauteur des pads.</small><label>Tempo · {kit.bpm} BPM<input type="range" min="50" max="200" step=".1" value={kit.bpm} onChange={e=>set({...kit,bpm:clamp(+e.target.value,50,200)})}/></label>
  <div className="pins"><button className="primary" onClick={playing?stop:start}>{playing?'■ Stop':'▶ Écouter'}</button>
  <button onClick={tap}>Taper le tempo</button><button onClick={()=>set({...kit,rows:kit.rows.map(()=>0)})}>Vider</button>
  <button onClick={()=>set({...kit,rows:kit.rows.map((_,i)=>1<<(2*i))})}>Dans l’ordre</button></div>
  <p>Active les cases pour placer les frappes. Plusieurs pads peuvent jouer ensemble.</p>
  <div className="steps">{kit.rows.map((row,i)=><div key={i}><button className="rowpad" onClick={()=>{select(i);strike(i,c.currentTime)}}>P{i+1}</button>
   {Array.from({length:16},(_,j)=><button key={j} className={j===step?'now':''} aria-label={'Pad '+(i+1)+' pas '+(j+1)} aria-pressed={!!(row&(1<<j))} onClick={()=>{select(i);set({...kit,rows:kit.rows.map((r,k)=>k===i?r^(1<<j):r)})}}/>)}</div>)}</div>
  <small>Kit mémorisé sur cet appareil. Fais défiler la grille pour voir les 16 pas.</small>
  <p>La boucle WAV rejoint Mes sons et démarre à la première note du piano.</p>
  {error&&<p role="alert">{error}</p>}
  <div className="pins"><button className="primary" onClick={()=>save(true)}>Créer la boucle et jouer</button><button onClick={()=>save(false)}>Exporter WAV</button></div>
 </div>
}
