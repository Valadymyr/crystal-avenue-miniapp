import type {Row} from './catalog';

/** Ролі в квартирі. Власник один на квартиру, решту додає він сам. */
export const ROLES={owner:'Власник',family:'Член родини',tenant:'Орендар',trusted:'Довірена особа'} as const;
export type MemberRole=keyof typeof ROLES;
export const PERMS={keys:'Під’їзд, хвіртка, ліфт',barrier:'Шлагбаум і паркінг',passes:'Гостьові перепустки',tickets:'Заявки',bills:'Рахунки й оплата',meters:'Лічильники',vote:'Голосування',members:'Додавати мешканців',cars:'Авто на паркінг',docs:'Документи квартири'} as const;
export type Perm=keyof typeof PERMS;
export const DEFAULT_PERMS:Record<MemberRole,Perm[]>={
 owner:['keys','barrier','passes','tickets','bills','meters','vote','members','cars','docs'],
 family:['keys','barrier','passes','tickets','meters','cars','docs'],
 tenant:['keys','barrier','passes','tickets','meters','cars'],
 trusted:['keys']
};
export const STATUS={invited:'Запрошено',pending:'Очікує підтвердження',active:'Підтверджено',paused:'Призупинено',ended:'Доступ завершено',rejected:'Відхилено'} as const;
export const DOCS=['Витяг з реєстру речових прав','Договір купівлі-продажу','Договір купівлі-продажу майнових прав','Акт приймання-передачі'] as const;
/** Демо-реєстр покупців забудовника: збіг телефону й квартири підтверджує власника миттєво. */
export const BUYERS=[{apt:'31',phone:'+380501234567',name:'Катерина Руденко'},{apt:'57',phone:'+380671112233',name:'Покупець Демо'}];

export const perms=(r:Row)=>(r.meta?.perms??'').split(',').filter(Boolean) as Perm[];
export const roleOf=(r:Row)=>(r.meta?.role??'family') as MemberRole;
export const unitOf=(r:Row)=>r.meta?.unit??'';
/** Строк закінчився — доступ завершено, навіть якщо в записі ще стоїть «Підтверджено». */
export function effective(r:Row,today=new Date()):string{
 const till=r.meta?.till;
 if(r.status===STATUS.active&&till&&Date.parse(till+'T23:59:59')<today.getTime())return STATUS.ended;
 return r.status;
}
export const isActive=(r:Row,today=new Date())=>effective(r,today)===STATUS.active;
export function ownerOf(members:Row[],unit:string){return members.find(m=>unitOf(m)===unit&&roleOf(m)==='owner'&&m.status===STATUS.active)}
/** Інший запит на власника тієї ж квартири, поки є підтверджений власник або ще один запит, — конфлікт, який УК розбирає вручну. */
export function ownerConflict(members:Row[],r:Row){
 return roleOf(r)==='owner'&&members.some(m=>m.id!==r.id&&unitOf(m)===unitOf(r)&&roleOf(m)==='owner'&&(m.status===STATUS.active||m.status===STATUS.pending));
}
export const buyerMatch=(unit:string,phone:string)=>BUYERS.find(b=>b.apt===unit&&b.phone===phone.replace(/[\s()-]/g,''));
export const inviteCode=()=>'INV-'+Math.random().toString(36).slice(2,8).toUpperCase();
export const statusTone=(s:string)=>s===STATUS.active?'ok':s===STATUS.pending||s===STATUS.invited?'warn':s===STATUS.paused?'':'bad';
