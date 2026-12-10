import {brand,type Data,type Row,type Collection} from './catalog';
import {initialData} from './seed';
export interface Repository {load():Promise<Data>; save(data:Data):Promise<void>}
const storageKey=brand.tenant+':smart:v1';
export const mockApi:Repository = {
 async load(){ const raw=localStorage.getItem(storageKey); if(raw){try{return {...initialData(),...JSON.parse(raw)} as Data}catch{}} return initialData() },
 async save(data){localStorage.setItem(storageKey,JSON.stringify(data))}
};
export function makeRow(input:Pick<Row,'name'|'detail'|'status'|'complexId'> & {expiresAt?:string}):Row{
 const now=new Date().toISOString();return {...input,id:crypto.randomUUID(),createdAt:now,updatedAt:now};
}
export function upsert(data:Data,k:Collection,row:Row):Data {
 const prev=data[k].find(r=>r.id===row.id);
 const updatedAt=new Date().toISOString();
 const next={...row,updatedAt,...(k==='tickets'?{history:[...(prev?.history??[]),{at:updatedAt,text:prev&&prev.status===row.status?'Деталі оновлено':'Статус: '+row.status}]}:{})};
 return {...data,[k]:prev?data[k].map(r=>r.id===row.id?next:r):[next,...data[k]]};
}
export const passCode=(r:Row)=>'NB-DEMO:'+r.id;
export function validatePass(value:string,rows:Row[],now=Date.now()){
 const match=rows.find(r=>passCode(r)===value.trim()||r.id===value.trim());
 if(!match)return {message:'Перепустку не знайдено в цьому ЖК.'};
 if(match.status!=='Активна')return {message:'Перепустка неактивна: '+match.status.toLowerCase()+'.'};
 if(!match.expiresAt||Date.parse(match.expiresAt)<=now)return {message:'Термін дії перепустки закінчився.'};
 return {message:'Перепустка дійсна: '+match.name+'.',match};
}
export const normalizedPlate=(value:string)=>value.toUpperCase().replace(/[АВЕКМНОРСТХІ]/g,c=>'ABEKMHOPCTXI'['АВЕКМНОРСТХІ'.indexOf(c)]).replace(/[\s-]/g,'');
