// C major pentatonic, two octaves. The player chooses timing, velocity and chords.
export const EXPLORE_SCALE=[0,2,4,7,9] as const;
export const TOUCH_KEYS=[
 {n:48,label:'Do',shortcut:'a'},{n:50,label:'Ré',shortcut:'z'},{n:52,label:'Mi',shortcut:'e'},{n:55,label:'Sol',shortcut:'r'},{n:57,label:'La',shortcut:'t'},
 {n:60,label:'Do',shortcut:'y'},{n:62,label:'Ré',shortcut:'u'},{n:64,label:'Mi',shortcut:'i'},{n:67,label:'Sol',shortcut:'o'},{n:69,label:'La',shortcut:'p'}
] as const;
export function touchVelocity(position:number,pressure=0){const y=Math.max(0,Math.min(1,Number.isFinite(position)?position:.5));const p=pressure>0&&pressure!==.5?Math.max(0,Math.min(1,pressure)):y;return Math.round(48+48*p);}
