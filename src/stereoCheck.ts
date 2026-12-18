export function stereoCheck(a:Float32Array[],b:Float32Array[]){
 if(a.length<2||b.length<2)return 'Un seul canal reçu. Le Studio conserve le mono.';
 const power=(x:Float32Array)=>x.reduce((s,v)=>s+v*v,0)/x.length;
 const diff=([l,r]:Float32Array[])=>10*Math.log10((power(l)+1e-10)/(power(r)+1e-10));
 const left=diff(a),right=diff(b);
 if(left>6&&right< -6)return 'Stéréo confirmée · gauche et droite distinctes.';
 if(left< -6&&right>6)return 'Canaux gauche et droit inversés.';
 return 'Séparation non confirmée. Le navigateur ou le piano peut ignorer le panoramique.';
}
