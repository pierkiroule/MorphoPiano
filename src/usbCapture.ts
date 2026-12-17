// Some browsers reject exact stereo even when the native route delivers it.
// Keep the device pinned throughout. Never retry a permission failure.
export async function openPianoInput(id:string,signal:AbortSignal,request=(c:MediaStreamConstraints)=>navigator.mediaDevices.getUserMedia(c)){
 const common={deviceId:{exact:id},echoCancellation:false,noiseSuppression:false,autoGainControl:false};
 const attempts:MediaTrackConstraints[]=[
  {...common,channelCount:{exact:2},sampleRate:{ideal:44100},sampleSize:{ideal:24}},
  {...common,channelCount:{ideal:2}},
  common
 ];
 for(const [i,audio] of attempts.entries()){
  signal.throwIfAborted();
  let stream:MediaStream;
  try{stream=await request({video:false,audio})}
  catch(e){
   const err=e as DOMException & {constraint?:string};
   if(err.name!=='OverconstrainedError')throw e;
   if(err.constraint==='deviceId'||i===attempts.length-1)throw Error('Entrée USB introuvable. Rebranche le piano et sélectionne son entrée audio.');
   continue;
  }
  const settings=stream.getAudioTracks()[0]?.getSettings();
  if(!signal.aborted&&settings&&(!settings.deviceId||settings.deviceId===id)){
   if(settings.channelCount!==1||i===attempts.length-1)return stream;
  }
  stream.getTracks().forEach(track=>track.stop());
  signal.throwIfAborted();
  if(!settings||settings.deviceId&&settings.deviceId!==id)throw Error('Entrée audio différente de celle choisie.');
 }
 throw Error('Entrée USB indisponible.');
}
