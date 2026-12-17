import test from 'node:test';
import assert from 'node:assert/strict';
import {openPianoInput} from '../src/usbCapture.ts';
const failed=()=>new DOMException('unsupported','OverconstrainedError');
function fake(channelCount,deviceId='piano'){
 const track={getSettings:()=>({channelCount,deviceId}),stop(){this.closed=true}};
 return {getTracks:()=>[track],getAudioTracks:()=>[track]};
}
test('exact stereo failure negotiates ideal then native without switching input',async()=>{
 const mono=fake(1),stereo=fake(2),calls=[];
 const stream=await openPianoInput('piano',new AbortController().signal,async({audio})=>{
  assert.equal(audio.deviceId.exact,'piano');assert.equal(audio.autoGainControl,false);
  calls.push(audio.channelCount);
  if(audio.channelCount?.exact)throw failed();
  return audio.channelCount?mono:stereo;
 });
 assert.equal(stream,stereo);assert.equal(mono.getTracks()[0].closed,true);
 assert.deepEqual(calls,[{exact:2},{ideal:2},undefined]);
});
test('refusal is not retried and unexpected microphones are closed',async()=>{
 const signal=new AbortController().signal;let tries=0;
 await assert.rejects(openPianoInput('piano',signal,async()=>{tries++;throw new DOMException('denied','NotAllowedError')}));
 assert.equal(tries,1);
 const mic=fake(2,'mic');
 await assert.rejects(openPianoInput('piano',signal,async()=>mic));
 assert.equal(mic.getTracks()[0].closed,true);
});
