'use strict'
const el=id=>document.getElementById(id)
const statusText=s=>el('msg').textContent=s
const random=n=>forge.util.bytesToHex(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n))))
function copy(id,value){
 el(id).onclick=async()=>{
  try{await navigator.clipboard.writeText(value);statusText('Valeur copiée. Colle-la dans le champ correspondant.')}
  catch{statusText('Copie impossible. Ouvre cette page dans Chrome et autorise le presse-papiers.')}
 }
}
el('create').onclick=async()=>{
 el('create').disabled=true
 statusText('Création en cours…')
 try{
  const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',hash:'SHA-256',modulusLength:3072,publicExponent:new Uint8Array([1,0,1])},true,['sign','verify'])
  const read=async(format,key)=>forge.asn1.fromDer(forge.util.createBuffer(await crypto.subtle.exportKey(format,key)))
  const priv=forge.pki.privateKeyFromAsn1(await read('pkcs8',keys.privateKey))
  const cert=forge.pki.createCertificate()
  cert.publicKey=forge.pki.publicKeyFromAsn1(await read('spki',keys.publicKey))
  cert.serialNumber='01'+random(15)
  cert.validity.notBefore=new Date(Date.now()-86400000)
  cert.validity.notAfter=new Date(Date.now()+40*365.25*86400000)
  const attrs=[{name:'commonName',value:'pianOrizon Android'}]
  cert.setSubject(attrs);cert.setIssuer(attrs);cert.sign(priv,forge.md.sha256.create())
  const pass=random(24)
  const p12=forge.pkcs12.toPkcs12Asn1(priv,[cert],pass,{algorithm:'aes256',friendlyName:'pianorizon',count:10000})
  const bytes=forge.asn1.toDer(p12).getBytes()
  el('backup').href=URL.createObjectURL(new Blob([Uint8Array.from(bytes,c=>c.charCodeAt(0))]))
  copy('copyKey',btoa(bytes));copy('copyPass',pass)
  el('steps').hidden=false
  statusText('Clé créée. Sauvegarde-la maintenant.')
 }catch(err){statusText('Création impossible. '+err.message);el('create').disabled=false}
}
