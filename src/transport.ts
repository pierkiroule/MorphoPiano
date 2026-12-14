import type {Event} from './score';
export function playEvents(events:Event[],send:(e:Event)=>void,signal:AbortSignal,progress?:(ms:number)=>void):Promise<void>{
 return new Promise((resolve,reject)=>{let i=0,timer=0;const start=performance.now();
 const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);};
 const cancel=()=>{cleanup();reject(new DOMException('Lecture interrompue','AbortError'));};
 const tick=()=>{if(signal.aborted){cancel();return;}try{const elapsed=performance.now()-start;
 while(i<events.length&&events[i].t<=elapsed+1){send(events[i++]);}progress?.(elapsed);if(i===events.length){cleanup();resolve();return;}timer=window.setTimeout(tick,Math.min(16,Math.max(1,events[i].t-(performance.now()-start))));}catch(e){cleanup();reject(e);}};
 signal.addEventListener('abort',cancel,{once:true});tick();});
}
export function delay(ms:number,signal:AbortSignal):Promise<void>{return new Promise((resolve,reject)=>{if(signal.aborted){reject(new DOMException('Interrompu','AbortError'));return;}const timer=window.setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve();},ms);function cancel(){clearTimeout(timer);reject(new DOMException('Interrompu','AbortError'));}signal.addEventListener('abort',cancel,{once:true});});}
