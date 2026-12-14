import {mkdir,copyFile,writeFile} from 'node:fs/promises';
const root='public/vendor',pkg='node_modules/@breezystack/lamejs';
await mkdir(root,{recursive:true});
await copyFile(pkg+'/dist/lamejs.js',root+'/lamejs.js');
await copyFile(pkg+'/LICENSE',root+'/LAME-LICENSE.txt');
await copyFile(pkg+'/README.md',root+'/LAME-README.md');
// The source and rebuild instructions remain accessible beside the separate unmodified encoder.
const source='https://github.com/shijinyu/lamejs/archive/1fb0ef5fa177413107e2e107d054a9b994e3f79c.tar.gz';
let archived=false;try{const r=await fetch(source,{signal:AbortSignal.timeout(18000)});if(r.ok){const a=new Uint8Array(await r.arrayBuffer());if(a[0]===31&&a[1]===139){await writeFile(root+'/lamejs-source.tar.gz',a);archived=true;}}}catch{}
await writeFile(root+'/index.html','<!doctype html><html lang="fr"><meta charset="utf-8"><title>Licence encodeur MP3</title><h1>Encodeur MP3</h1><p>@breezystack/lamejs 1.2.7 — Alex Zhukov et contributeurs — LGPL-3.0. Bibliothèque distribuée sans modification et chargée séparément par mp3.worker.js.</p><p><a href="LAME-LICENSE.txt">Notice du paquet</a> · <a href="https://www.gnu.org/licenses/lgpl-3.0.html">LGPL v3</a> · <a href="https://www.gnu.org/licenses/gpl-3.0.html">GPL v3</a> · <a href="LAME-README.md">Documentation</a> · <a href="'+source+'">Code source correspondant (archive amont)</a>'+(archived?' · <a href="lamejs-source.tar.gz">Copie locale du source</a>':'')+'</p><p>Pour substituer une version compatible, reconstruire le module ESM exposant Mp3Encoder, remplacer public/vendor/lamejs.js et relancer la construction. Le wrapper worker est disponible sous LGPL-3.0-only dans le dépôt MorphoPiano. Aucune restriction au débogage de cette modification.</p></html>');
console.log('MP3 module packaged; local source archive:',archived);
