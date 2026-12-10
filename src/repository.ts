import {brand,collections,type Data,type Row,type Collection} from './catalog';
import {initialData,grandRows} from './seed';
export interface Repository {load():Promise<Data>; save(data:Data):Promise<void>}
const storageKey=brand.tenant+':smart:v1';
export const mockApi:Repository = {
 async load(){ const raw=localStorage.getItem(storageKey); if(raw){try{return migrate(JSON.parse(raw))}catch{}} return initialData() },
 async save(data){localStorage.setItem(storageKey,JSON.stringify(data))}
};
export function makeRow(input:Pick<Row,'name'|'detail'|'status'|'complexId'> & {expiresAt?:string}):Row{
 const now=new Date().toISOString();return {...input,id:crypto.randomUUID(),createdAt:now,updatedAt:now};
}
export function upsert(data:Data,k:Collection,row:Row):Data {
 const prev=data[k].find(r=>r.id===row.id);
 const updatedAt=new Date().toISOString();
 const next={...row,updatedAt,...(k==='tickets'||k==='members'?{history:[...(prev?.history??[]),{at:updatedAt,text:prev&&prev.status===row.status?'Деталі оновлено':'Статус: '+row.status}]}:{})};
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

/** Дані, збережені старішою версією демо, лишаються. Додаються нові колекції, стан світла та ЖК «Щасливий Grand», якщо його ще немає. */
export function migrate(stored:Partial<Data>):Data{
 const fresh=initialData();
 const data={...fresh,...stored} as Data;
 for(const k of Object.keys(collections) as Collection[])if(!Array.isArray(data[k]))data[k]=[];
 if(!Array.isArray(stored.members)){const have=new Set(data.units.map(r=>r.id));data.units=[...data.units,...fresh.units.filter(r=>!have.has(r.id))]}
 data.votes=data.votes??{};
 data.power={...fresh.power,...(stored.power??{})};
 if(!data.complexes.some(r=>r.id==='grand')){
  const g=grandRows();
  for(const k of Object.keys(collections) as Collection[]){const have=new Set(data[k].map(r=>r.id));data[k]=[...data[k],...g[k].filter(r=>!have.has(r.id))]}
 }
 return data;
}
