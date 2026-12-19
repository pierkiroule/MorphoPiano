package fr.pianorizon.mobile;
import android.app.Activity;
import android.os.*;
import android.webkit.*;
import android.media.*;
import android.media.midi.*;
import android.view.*;
import android.content.*;
import android.net.Uri;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.webkit.WebViewAssetLoader;
import java.io.*;
import java.util.Arrays;
import org.json.*;

public class Piano extends Activity {
 static {System.loadLibrary("piano");}
 static native int begin(int id);
 static native int readFrames(byte[] data);
 static native void end();
 static final String SITE="https://appassets.androidplatform.net";
 WebView web;
 MidiManager midi;
 AudioManager audio;
 Bridge bridge=new Bridge();
 PermissionRequest pending;
 ValueCallback<Uri[]> picker;
 volatile boolean foreground;
 void js(String s){runOnUiThread(()->{if(!isDestroyed())web.evaluateJavascript(s,null);});}
 boolean permitted(){return checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)==0;}
 void ask(){requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO},7);}
 final MidiManager.DeviceCallback devices=new MidiManager.DeviceCallback(){
  public void onDeviceAdded(MidiDeviceInfo d){js("window.refreshMidi?.()");}
  public void onDeviceRemoved(MidiDeviceInfo d){js("window.refreshMidi?.()");}
 };
 public void onCreate(Bundle b){
  super.onCreate(b);
  midi=getSystemService(MidiManager.class);
  audio=getSystemService(AudioManager.class);
  web=new WebView(this);
  setContentView(web);
  web.setOnApplyWindowInsetsListener((v,i)->{v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i;});
  web.setBackgroundColor(0xff0b0b0d);
  WebSettings s=web.getSettings();
  s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);
  s.setMediaPlaybackRequiresUserGesture(false);
  WebViewAssetLoader assets=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
  web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return !r.getUrl().toString().startsWith(SITE+"/assets/");}
   public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
    WebResourceResponse response=assets.shouldInterceptRequest(r.getUrl());
    if(response==null)return new WebResourceResponse("text/plain","utf-8",new ByteArrayInputStream(new byte[0]));
    String path=r.getUrl().getPath();
    if(path.endsWith(".mjs")||path.endsWith(".js"))response.setMimeType("application/javascript");
    return response;
   }
  });
  web.setWebChromeClient(new WebChromeClient(){
   public void onPermissionRequest(PermissionRequest r){
    if(!SITE.equals(r.getOrigin().toString().replaceAll("/$",""))||!Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)){r.deny();return;}
    if(permitted())r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
    else{pending=r;ask();}
   }
   public void onPermissionRequestCanceled(PermissionRequest r){if(pending==r)pending=null;}
   public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){
    if(picker!=null)picker.onReceiveValue(null);picker=cb;
    try{startActivityForResult(p.createIntent(),2);}catch(Exception e){cb.onReceiveValue(null);picker=null;}return true;
   }
  });
  web.addJavascriptInterface(bridge,"PianoAndroid");
  web.loadUrl(SITE+"/assets/index.html");
  if(midi!=null)midi.registerDeviceCallback(devices,new Handler(Looper.getMainLooper()));
 }
 public void onRequestPermissionsResult(int code,String[] p,int[] g){
  super.onRequestPermissionsResult(code,p,g);
  if(pending!=null){if(permitted())pending.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});else pending.deny();pending=null;}
  js("window.permissionDone?.("+permitted()+")");
 }
 protected void onActivityResult(int k,int r,Intent d){
  super.onActivityResult(k,r,d);
  if(k==2&&picker!=null){picker.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r,d));picker=null;}
 }
 protected void onResume(){super.onResume();foreground=true;web.onResume();}
 protected void onStop(){foreground=false;bridge.cleanup();web.onPause();super.onStop();}
 protected void onDestroy(){if(midi!=null)midi.unregisterDeviceCallback(devices);bridge.cleanup();web.destroy();super.onDestroy();}
 public class Bridge {
  MidiDevice piano; MidiInputPort out; MidiOutputPort in; int generation;
  @JavascriptInterface public String ports(){
   JSONArray a=new JSONArray();
   if(midi!=null)for(MidiDeviceInfo d:midi.getDevices()){
    if(d.getType()!=MidiDeviceInfo.TYPE_USB||d.getInputPortCount()==0||d.getOutputPortCount()==0)continue;
    Bundle b=d.getProperties();
    a.put(new JSONArray().put(d.getId()).put(b.getString(MidiDeviceInfo.PROPERTY_NAME,"USB MIDI")).put(b.getString(MidiDeviceInfo.PROPERTY_MANUFACTURER,"")));
   }
   return a.toString();
  }
  @JavascriptInterface public synchronized void connect(int id,int seq){
   disconnect();int token=generation;
   if(midi!=null)for(MidiDeviceInfo d:midi.getDevices())if(d.getId()==id&&d.getType()==MidiDeviceInfo.TYPE_USB){
    midi.openDevice(d,dev->{synchronized(Bridge.this){
     if(generation!=token||!foreground){close(dev);return;}
     piano=dev;
     if(dev!=null){out=dev.openInputPort(0);in=dev.openOutputPort(0);}
     boolean ok=in!=null&&out!=null;
     if(ok)in.connect(new MidiReceiver(){
      public void onSend(byte[] bytes,int off,int len,long stamp){
       String data=Base64.encodeToString(bytes,off,len,Base64.NO_WRAP);
       js("window.receiveMidi?.("+id+",'"+data+"')");
      }
     });else disconnect();
     js("window.midiReady?.("+seq+","+ok+")");
    }},new Handler(Looper.getMainLooper()));return;
   }
   js("window.midiReady?.("+seq+",false)");
  }
  @JavascriptInterface public synchronized boolean send(int s,int a,int b){
   if(out==null||s<128||s>=240)return false;
   try{out.send(new byte[]{(byte)s,(byte)(a&127),(byte)(b&127)},0,b<0?2:3);return true;}catch(Exception e){return false;}
  }
  void close(Closeable c){if(c!=null)try{c.close();}catch(Exception ignored){}}
  @JavascriptInterface public synchronized void disconnect(){
   generation++;
   if(out!=null){for(int i=1;i<14;i++){send(176+i,64,0);send(176+i,123,0);}send(176,122,127);}
   close(in);close(out);close(piano);in=null;out=null;piano=null;
  }
  @JavascriptInterface public boolean permission(){if(permitted())return true;runOnUiThread(()->ask());return false;}
  @JavascriptInterface public String inputs(){
   JSONArray a=new JSONArray();
   for(AudioDeviceInfo d:audio.getDevices(AudioManager.GET_DEVICES_INPUTS))
    if(d.getType()==AudioDeviceInfo.TYPE_USB_DEVICE)a.put(new JSONArray().put(d.getId()).put(d.getProductName().toString()));
   return a.toString();
  }
  volatile boolean running,failed;
  Thread reader;
  File pcm;
  RandomAccessFile source;
  private final java.util.concurrent.ArrayBlockingQueue<byte[]> liveBlocks=new java.util.concurrent.ArrayBlockingQueue<>(5);
  private int liveToken=0;
  @JavascriptInterface public synchronized int monitor(int id,int token){
   if(running)return -3;
   int rate=startInput(id,true);
   if(rate>0)liveToken=token;
   return rate;
  }
  @JavascriptInterface public synchronized String pollAudio(int token){
   if(token!=liveToken||!running||failed)return "lost";
   byte[] block=liveBlocks.poll();
   return block==null?"":Base64.encodeToString(block,Base64.NO_WRAP);
  }
  @JavascriptInterface public synchronized void stopMonitor(int token){
   if(liveToken==token)clear();
  }
  @JavascriptInterface public synchronized int record(int id){return startInput(id,false);}
  private int startInput(int id,boolean monitor){
   clear();
   if(!foreground||!permitted())return -1;
   boolean found=false;
   for(AudioDeviceInfo d:audio.getDevices(AudioManager.GET_DEVICES_INPUTS))if(d.getId()==id&&d.getType()==AudioDeviceInfo.TYPE_USB_DEVICE)found=true;
   if(!found)return -2;
   int rate=begin(id);if(rate<=0)return rate;
   if(!monitor)pcm=new File(getCacheDir(),"usb.pcm");
   failed=false;running=true;
   reader=new Thread(()->{
    android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_AUDIO);
    try(FileOutputStream file=monitor?null:new FileOutputStream(pcm)){
     byte[] block=new byte[8192];int count=0,empty=0;
     while(running){
      int n=readFrames(block);
      if(n<0||(!monitor&&(count+=n)>rate*190)||(n==0&&++empty>20)){failed=true;break;}
      if(n>0){
       empty=0;
       if(monitor){
        byte[] copy=Arrays.copyOf(block,n*8);
        if(!liveBlocks.offer(copy)){liveBlocks.poll();liveBlocks.offer(copy);}
       }else file.write(block,0,n*8);
      }
     }
    }catch(Exception e){failed=true;}finally{running=false;end();}
   });reader.start();return rate;
  }
  @JavascriptInterface public synchronized int finish(){
   running=false;
   try{if(reader!=null){reader.join(1500);if(reader.isAlive())return -1;reader=null;}
    if(failed||pcm==null)return -1;
    if(source==null)source=new RandomAccessFile(pcm,"r");
    return (int)(source.length()/8);
   }catch(Exception e){return -1;}
  }
  @JavascriptInterface public synchronized String chunk(){
   try{byte[] data=new byte[131072];int n=source.read(data);return n<1?"":Base64.encodeToString(data,0,n,Base64.NO_WRAP);}catch(Exception e){return "";}
  }
  @JavascriptInterface public synchronized void clear(){
   if(reader!=null)finish();liveToken=0;liveBlocks.clear();close(source);source=null;if(pcm!=null)pcm.delete();pcm=null;
  }
  OutputStream sink; Uri uri;
  @JavascriptInterface public synchronized boolean save(String name,String mime){
   commit(false);
   try{
    ContentValues v=new ContentValues();v.put(MediaStore.MediaColumns.DISPLAY_NAME,name.replaceAll("[^a-zA-Z0-9._ -]","_"));
    v.put(MediaStore.MediaColumns.MIME_TYPE,mime);v.put(MediaStore.MediaColumns.IS_PENDING,1);
    uri=getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI,v);
    sink=getContentResolver().openOutputStream(uri);return sink!=null;
   }catch(Exception e){commit(false);return false;}
  }
  @JavascriptInterface public synchronized boolean write(String data){
   try{sink.write(Base64.decode(data,Base64.DEFAULT));return true;}catch(Exception e){return false;}
  }
  @JavascriptInterface public synchronized void commit(boolean ok){
   close(sink);sink=null;
   if(uri!=null){
    if(ok){ContentValues v=new ContentValues();v.put(MediaStore.MediaColumns.IS_PENDING,0);getContentResolver().update(uri,v,null,null);}
    else getContentResolver().delete(uri,null,null);
    uri=null;
   }
  }
  synchronized void cleanup(){disconnect();clear();commit(false);}
 }
}
