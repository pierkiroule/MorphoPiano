export type Plan='free'|'premium';
export type Account={plan:Plan;direct:boolean;favorite:string};
const key='po-account-demo-v1';
export function readAccount():Account{
 try{
  const x=JSON.parse(localStorage.getItem(key)??'null');
  return {plan:x?.plan==='premium'?'premium':'free',direct:x?.direct===true,favorite:typeof x?.favorite==='string'?x.favorite:''};
 }catch{return {plan:'free',direct:false,favorite:''}}
}
export function saveAccount(a:Account){
 try{localStorage.setItem(key,JSON.stringify(a));return true}catch{return false}
}
export const access=(plan:Plan)=>({homeFavorite:plan==='premium'});
