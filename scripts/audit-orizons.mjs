import {mock} from 'node:test';
import {ALL} from '../src/morph.ts';
import {NativeMorph} from '../src/nativeMorph.ts';
const line=(notes,step,len,v)=>notes.map((n,i)=>[i*step,n,len,Array.isArray(v)?v[i]:v]);
const samples=[
 [...line([48,60,74],1600,180,44),[4800,60,1200,77],[4800,67,1200,77]],
 line([48,60,64,67],5,1900,75),
 line([60,64,67,69,67],350,415,68),
 [...line([41],0,3200,65),...line([65,69,72,76],500,220,53)],
 line([60,62,64,65,67,69,71,72],110,75,92),
 [...line([48,58,63,66],5,760,82),...line([49,59,64,68],5,810,70).map(([t,...a])=>[t+800,...a])],
 line([60,62,64,67,72],420,185,[33,47,63,80,103])
];
let now=0;
mock.method(performance,'now',()=>now);
mock.timers.enable({apis:['setTimeout']});
function run(m,mix,notes){
 now=0;
 const trace=[],vol={},voice={};
 const p=new NativeMorph({send:([s,n,v])=>{
  const c=s&15;
  if((s&240)===192)voice[c]=n;
  if((s&240)===176&&n===11)vol[c]=v;
  if((s&240)===144&&(vol[c]>0||c===6&&mix>0))trace.push([now,c,voice[c],n,v]);
  return true;
 }});
 p.configure(m,mix);
 const events=notes.flatMap(([t,n,d,v])=>[[t,n,v],[t+d,n,0]]).sort((a,b)=>a[0]-b[0]);
 const until=t=>{while(now<t){now+=5;mock.timers.tick(5)}};
 for(const [t,n,v] of events){until(t);if(v)p.on(n,v);else p.off(n)}
 until(now+3000);p.panic();return trace;
}
for(const mix of [0,.5,1]){
 const traces=new Set();
 for(const m of ALL){
  const runs=samples.map(notes=>run(m,mix,notes));
  traces.add(JSON.stringify(runs));
  if(mix===1)console.log(m.name,runs.map(a=>a.filter(x=>x[1]===6).length).join(' '));
 }
 console.log(mix,traces.size,'distinct note traces');
}
mock.reset();
