import test from 'node:test';
import assert from 'node:assert/strict';
import {readAccount,saveAccount,access} from '../src/account.ts';
test('local simulated access preserves favorite and other browser data on downgrade',()=>{
 const data=new Map([['takes','protected']]);
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}});
 try{
  assert.deepEqual(readAccount(),{plan:'free',favorite:'',direct:false});
  assert.equal(saveAccount({plan:'premium',favorite:'pat2',direct:true}),true);
  assert.equal(access(readAccount().plan).homeFavorite,true);
  saveAccount({...readAccount(),plan:'free'});
  assert.equal(access(readAccount().plan).homeFavorite,false);
  assert.equal(readAccount().favorite,'pat2');assert.equal(readAccount().direct,true);
  assert.equal(data.get('takes'),'protected');
  data.set('po-account-demo-v1','{');assert.equal(readAccount().plan,'free');
 }finally{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage}
});
