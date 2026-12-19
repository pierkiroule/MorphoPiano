const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path')
const elements={},document={getElementById:id=>elements[id]??={}}
let copied
const sandbox={crypto:globalThis.crypto,URL,Blob,btoa,atob,Uint8Array,ArrayBuffer,DataView,TextEncoder,TextDecoder,console,setTimeout,clearTimeout,document,navigator:{clipboard:{writeText:s=>copied=s}}}
sandbox.window=sandbox.self=sandbox
for(const name of ['forge.min.js','signature.js'])vm.runInNewContext(fs.readFileSync('dist/'+name,'utf8'),sandbox)
async function test(){
 await elements.create.onclick()
 if(!elements.copyKey)throw Error(elements.msg.textContent)
 await elements.copyKey.onclick()
 const file=path.join(process.env.RUNNER_TEMP,'test.p12')
 fs.writeFileSync(file,Buffer.from(copied,'base64'),{mode:0o600})
 await elements.copyPass.onclick()
 try{require('node:child_process').execFileSync('keytool',['-list','-keystore',file,'-alias','pianorizon','-storepass:env','TEST_PASS'],{env:{...process.env,TEST_PASS:copied}})}
 finally{fs.unlinkSync(file)}
}
test().catch(e=>{console.error(e.message);process.exit(1)})