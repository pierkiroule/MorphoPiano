#include <aaudio/AAudio.h>
#include <jni.h>
#include <mutex>
#include <array>
static AAudioStream* stream=nullptr;
static std::mutex guard;
static int device=0;
static void finish(){
 if(stream){AAudioStream_requestStop(stream);AAudioStream_close(stream);stream=nullptr;}
}
extern "C" JNIEXPORT jint JNICALL Java_fr_pianorizon_mobile_Piano_begin(JNIEnv*,jclass,jint id){
 std::lock_guard<std::mutex> l(guard);
 finish();
 AAudioStreamBuilder* b=nullptr;
 if(AAudio_createStreamBuilder(&b)!=AAUDIO_OK)return -1;
 AAudioStreamBuilder_setDirection(b,AAUDIO_DIRECTION_INPUT);
 AAudioStreamBuilder_setDeviceId(b,id);
 AAudioStreamBuilder_setInputPreset(b,AAUDIO_INPUT_PRESET_UNPROCESSED);
 AAudioStreamBuilder_setChannelCount(b,2);
 AAudioStreamBuilder_setFormat(b,AAUDIO_FORMAT_PCM_FLOAT);
 auto status=AAudioStreamBuilder_openStream(b,&stream);
 AAudioStreamBuilder_delete(b);
 if(status!=AAUDIO_OK){stream=nullptr;return status;}
 device=id;
 if(AAudioStream_getDeviceId(stream)!=id||AAudioStream_getChannelCount(stream)!=2||
    AAudioStream_requestStart(stream)!=AAUDIO_OK){finish();return -2;}
 return AAudioStream_getSampleRate(stream);
}
extern "C" JNIEXPORT jint JNICALL Java_fr_pianorizon_mobile_Piano_readFrames(JNIEnv* env,jclass,jbyteArray data){
 std::lock_guard<std::mutex> l(guard);
 if(!stream)return -1;
 std::array<float,2048> buf;
 int n=AAudioStream_read(stream,buf.data(),1024,100000000);
 if(n<0||AAudioStream_getDeviceId(stream)!=device||AAudioStream_getState(stream)==AAUDIO_STREAM_STATE_DISCONNECTED)return -1;
 if(n)env->SetByteArrayRegion(data,0,n*8,reinterpret_cast<jbyte*>(buf.data()));
 return n;
}
extern "C" JNIEXPORT void JNICALL Java_fr_pianorizon_mobile_Piano_end(JNIEnv*,jclass){
 std::lock_guard<std::mutex> l(guard);finish();
}
