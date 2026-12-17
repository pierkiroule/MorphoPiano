export const grains=['Vinyle','Cassette','Poussière','Projecteur','Pluie','Orage','Brume','Cheminée','Électricité','Glitch','Modem','Entropie'];
export function texture(kind:number,seed:number,wear:number,rate=22050){
 const data=new Float32Array(rate*4);
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1);
 let lp=0,bass=0,hit=0,f=0,phase=0,step=0;
 const dirt=.2+.8*wear;
 for(let i=0;i<data.length;i++){
  const t=i/rate,x=rand();
  lp+=.15*(x-lp);bass+=.016*(lp-bass);
  if(rand()>1-[.001,.0001,.0007,.0001,.009,.0003,.0001,.002,.0003,.001,.0005,.001][kind]*dirt){
   hit=rand();f=250+Math.abs(rand())*2600;
  }
  hit*=kind===0?.85:kind===7?.979:.994;
  if(i%2205===0)step=Math.floor(8*Math.abs(rand()));
  phase+=6.283*f/rate;
  const wave=Math.sin(phase),tick=t*17%1;
  let y=0;
  switch(kind){
   case 0:y=.16*lp+hit;break;
   case 1:y=(x-lp)*.072*(1+.38*Math.sin(t*7))+bass;break;
   case 2:y=wave*hit*.54;break;
   case 3:y=lp*.12+Math.exp(-tick*13)*(.32*x+.14*Math.sin(t*900));break;
   case 4:y=.32*lp+hit*wave*.24;break;
   case 5:y=bass*3*(.5+.5*Math.sin(5*t))+.09*Math.sin(t*260+Math.sin(22*t))*Math.exp(-t);break;
   case 6:y=bass*1.65*(.8+.2*Math.sin(t*3));break;
   case 7:y=.63*hit*x+1.1*bass;break;
   case 8:y=.08*Math.sin(314*t)+.04*Math.sin(628*t)+hit*.38;break;
   case 9:y=step>4?.18*Math.sign(wave)*hit:0;break;
   case 10:y=.095*Math.sin((680+step*165)*6.283*t)*Math.sin(31.416*t)**2;break;
   case 11:y=(lp*.22+hit*.51*wave)*(1-t/4)+Math.round(x*3)*.035*t/4*(step%2);break;
  }
  data[i]=Math.tanh(y)*Math.min(1,t*30,(4-t)*2)*(1+wear*.5);
 }
 return data;
}
