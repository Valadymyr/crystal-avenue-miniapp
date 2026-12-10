'use client';
import {useState,type FormEvent} from 'react';
import {House,UserPlus,ShieldCheck,Search,KeyRound,Phone} from 'lucide-react';
import type {Row} from './catalog';
import {ROLES,PERMS,DEFAULT_PERMS,STATUS,DOCS,perms,roleOf,unitOf,effective,ownerOf,ownerConflict,buyerMatch,inviteCode,statusTone,type MemberRole,type Perm} from './members';

export type Put=(row:Row,note:string,event?:string)=>void;
export type Add=(fields:{name:string;detail:string;status:string;meta:Record<string,string>},note:string,event?:string)=>void;
const chip=(s:string)=><span className={'status '+statusTone(s)}>{s}</span>;
const plus=(days:number)=>{const d=new Date();d.setDate(d.getDate()+days);return d.toISOString().slice(0,10)};
const ua=(iso?:string)=>iso?iso.split('-').reverse().join('.'):'';
const unitNo=(u:Row)=>u.name.replace(/\D/g,'');

function PermBoxes({value,set}:{value:Perm[];set:(p:Perm[])=>void}){
 return <fieldset className="perm-grid"><legend>Права</legend>{(Object.keys(PERMS) as Perm[]).map(p=><label key={p} className="check"><input type="checkbox" checked={value.includes(p)} onChange={e=>set(e.target.checked?[...value,p]:value.filter(x=>x!==p))}/>{PERMS[p]}</label>)}</fieldset>;
}
function MemberLine({m,children}:{m:Row;children?:React.ReactNode}){
 const st=effective(m),p=perms(m);
 return <article className="member"><div className="member-top"><div><strong>{m.name}</strong><small>{ROLES[roleOf(m)]} · кв. {unitOf(m)}{m.meta?.till?' · до '+ua(m.meta.till):''}{m.meta?.schedule?' · '+m.meta.schedule:''}</small></div>{chip(st)}</div>
 {p.length>0&&<p className="perm-line">{p.map(x=>PERMS[x]).join(' · ')}</p>}
 {m.meta?.code&&st===STATUS.invited&&<p className="perm-line">Код запрошення <strong>{m.meta.code}</strong> · діє 72 години</p>}
 {m.meta?.reason&&<p className="perm-line">Причина: {m.meta.reason}</p>}
 {children&&<div className="actions">{children}</div>}</article>;
}

/** «Моя квартира»: картка квартири для власника, мешканці, запити, запрошення та реєстрація нового мешканця. */
export function Apartment({units,members,myUnit,put,add}:{units:Row[];members:Row[];myUnit:string;put:Put;add:Add}){
 const unit=units.find(u=>unitNo(u)===myUnit);
 const mine=members.filter(m=>unitOf(m)===myUnit);
 const owner=ownerOf(members,myUnit);
 const requests=mine.filter(m=>m.status===STATUS.pending&&roleOf(m)!=='owner');
 const people=mine.filter(m=>m.id!==owner?.id&&m.status!==STATUS.pending&&m.status!==STATUS.rejected);
 const [role,setRole]=useState<MemberRole>('family'),[p,setP]=useState<Perm[]>(DEFAULT_PERMS.family),[err,setErr]=useState(''),[reg,setReg]=useState(false);
 function invite(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget);const name=String(f.get('name')).trim(),phone=String(f.get('phone')).trim(),till=String(f.get('till')||''),schedule=String(f.get('schedule')||'').trim();
  if(name.length<2){setErr('Вкажіть ім’я.');return}
  if(!/^\+?[0-9 ()-]{10,18}$/.test(phone)){setErr('Вкажіть телефон, напр. +380 67 123 45 67.');return}
  if((role==='tenant'||role==='trusted')&&!till){setErr('Для орендаря й довіреної особи потрібен строк доступу.');return}
  const code=inviteCode();
  add({name,detail:'кв. '+myUnit+' · '+ROLES[role].toLowerCase(),status:STATUS.invited,meta:{unit:myUnit,role,phone,perms:p.join(','),...(till?{till}:{}),...(schedule?{schedule}:{}),code,by:'Власник',source:'Запрошення'}},'Запрошення надіслано, код '+code,'Запрошення мешканця');
  setErr('');e.currentTarget.reset();setRole('family');setP(DEFAULT_PERMS.family);
 }
 return <>
 <section className="soft op apt-card"><div className="line"><House/><h2>{unit?.name??'Квартира '+myUnit}</h2></div><p>{unit?.detail}</p>
  <div className="apt-owner"><div><small>Власник</small><strong>{owner?.name??'Не підтверджено'}</strong><small>{owner?.meta?.doc}{owner?.meta?.by?' · підтвердив: '+owner.meta.by:''}</small></div>{owner?chip(STATUS.active):chip(STATUS.pending)}</div>
  <div className="apt-stats"><span><b>{people.filter(m=>effective(m)===STATUS.active).length+(owner?1:0)}</b> з доступом</span><span><b>{requests.length}</b> запитів</span><span><b>{people.filter(m=>effective(m)===STATUS.invited).length}</b> запрошень</span></div></section>
 {requests.length>0&&<section className="soft op"><h2>Запити на доступ</h2><p>Ці люди просять доступ до вашої квартири. Підтвердіть із правами за замовчуванням або відхиліть.</p>
  {requests.map(m=><MemberLine key={m.id} m={m}><button className="primary" onClick={()=>put({...m,status:STATUS.active,meta:{...m.meta,perms:DEFAULT_PERMS[roleOf(m)].join(','),by:'Власник'}},m.name+': доступ підтверджено','Власник підтвердив мешканця')}>Підтвердити</button><button className="secondary" onClick={()=>put({...m,status:STATUS.rejected,meta:{...m.meta,reason:'Відхилено власником'}},'Запит відхилено','Власник відхилив запит')}>Відхилити</button></MemberLine>)}</section>}
 <section className="soft op"><h2>Мешканці квартири</h2>
  {people.length===0&&<p>Поки що тут тільки ви. Додайте родину, орендаря чи довірену особу нижче.</p>}
  {people.map(m=>{const st=effective(m),temp=roleOf(m)==='tenant'||roleOf(m)==='trusted';return <MemberLine key={m.id} m={m}>
   {st===STATUS.invited&&<button className="secondary" onClick={()=>put({...m,status:STATUS.active,meta:{...m.meta,code:''}},m.name+' прийняв запрошення','Запрошення прийнято')}>Симулювати прийняття (демо)</button>}
   {st===STATUS.active&&<button className="secondary" onClick={()=>put({...m,status:STATUS.paused},'Доступ призупинено, ключі не працюють','Доступ призупинено')}>Призупинити</button>}
   {st===STATUS.paused&&<button className="secondary" onClick={()=>put({...m,status:STATUS.active},'Доступ відновлено','Доступ відновлено')}>Відновити</button>}
   {temp&&(st===STATUS.active||st===STATUS.ended)&&<button className="secondary" onClick={()=>put({...m,status:STATUS.active,meta:{...m.meta,till:plus(30)}},'Доступ продовжено на 30 днів','Строк доступу продовжено')}>Продовжити на 30 днів</button>}
   {st!==STATUS.ended&&<button className="danger-button" onClick={()=>put({...m,status:STATUS.ended,meta:{...m.meta,till:''}},m.name+': доступ завершено','Мешканця видалено')}>Видалити</button>}
  </MemberLine>})}</section>
 <section className="soft op"><div className="line"><UserPlus/><h2>Додати мешканця</h2></div><p>Людина отримає посилання й код. Після прийняття ключі з’являться в її телефоні. Підтвердження УК не потрібне: за мешканців відповідає власник.</p>
  <form className="form" onSubmit={invite}><label>Ім’я<input name="name" maxLength={60} required/></label><label>Телефон<input name="phone" inputMode="tel" placeholder="+380 67 123 45 67" required/></label>
  <label>Роль<select value={role} onChange={e=>{const r=e.target.value as MemberRole;setRole(r);setP(DEFAULT_PERMS[r])}}>{(['family','tenant','trusted'] as MemberRole[]).map(r=><option key={r} value={r}>{ROLES[r]}</option>)}</select></label>
  {(role==='tenant'||role==='trusted')&&<label>Доступ до<input name="till" type="date" min={plus(1)} defaultValue={plus(role==='tenant'?180:30)}/></label>}
  {role==='trusted'&&<label>Розклад<input name="schedule" defaultValue="пн–пт 8:00–20:00" maxLength={60}/></label>}
  <PermBoxes value={p} set={setP}/>{err&&<p role="alert">{err}</p>}<div className="actions"><button className="primary">Надіслати запрошення</button></div></form></section>
 <section className="soft op"><h2>Новий мешканець цього ЖК?</h2><p>Так виглядає реєстрація людини, яка ще не має доступу: власник підтверджує право власності, решта просить доступ у власника.</p>
  {reg?<Register units={units} members={members} add={add} done={()=>setReg(false)}/>:<div className="actions"><button className="secondary" onClick={()=>setReg(true)}>Пройти реєстрацію (демо)</button></div>}</section>
 </>;
}

/** Реєстрація: власник подає документ (або підтверджується за реєстром покупців), мешканець надсилає запит власнику. */
export function Register({units,members,add,done}:{units:Row[];members:Row[];add:Add;done:()=>void}){
 const [role,setRole]=useState<MemberRole>('owner'),[msg,setMsg]=useState(''),[err,setErr]=useState('');
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget);const name=String(f.get('name')).trim(),phone=String(f.get('phone')).replace(/[\s()-]/g,''),unit=String(f.get('unit')),doc=String(f.get('doc')||'');
  if(name.length<2||!/^\+?\d{10,13}$/.test(phone)){setErr('Вкажіть ім’я й телефон.');return}
  if(role==='owner'){
   const match=buyerMatch(unit,phone);
   const draft={id:'x',complexId:'',name,detail:'',status:STATUS.pending,createdAt:'',updatedAt:'',meta:{unit,role:'owner'}};
   const conflict=ownerConflict(members,draft);
   const status=match&&!conflict?STATUS.active:STATUS.pending;
   add({name,detail:'кв. '+unit+' · власник',status,meta:{unit,role:'owner',phone,doc,source:match?'Реєстр покупців забудовника':'Реєстрація',...(status===STATUS.active?{perms:DEFAULT_PERMS.owner.join(','),by:'Автоматично'}:{}),...(conflict?{conflict:'1'}:{})}},status===STATUS.active?'Знайдено в реєстрі покупців, власника підтверджено':'Документ надіслано в УК','Реєстрація власника');
   setMsg(status===STATUS.active?'Вас знайдено в реєстрі покупців забудовника. Власність підтверджено одразу, ключі вже доступні.':conflict?'У квартири вже є власник або інший запит. УК перевірить документи вручну.':'Документ надіслано в керуючу компанію. Зазвичай перевірка триває до одного робочого дня.');
  }else{
   add({name,detail:'кв. '+unit+' · '+ROLES[role].toLowerCase(),status:STATUS.pending,meta:{unit,role,phone,source:'Запит мешканця'}},'Запит надіслано власнику квартири','Запит доступу');
   setMsg('Запит надіслано власнику квартири '+unit+'. Якщо він не відповість за 3 дні, можна звернутися в УК з документом.');
  }
  setErr('');
 }
 if(msg)return <div className="verdict ok" role="status"><strong>Готово</strong><p>{msg}</p><div className="actions"><button className="secondary" onClick={done}>Закрити</button></div></div>;
 return <form className="form" onSubmit={submit}>
  <label>Ім’я<input name="name" required maxLength={60}/></label><label>Телефон<input name="phone" inputMode="tel" required placeholder="+380 50 123 45 67"/></label>
  <label>Квартира<select name="unit">{units.map(u=><option key={u.id} value={unitNo(u)}>{u.name} · {u.detail.split(' · ').slice(0,2).join(' · ')}</option>)}</select></label>
  <label>Хто ви<select value={role} onChange={e=>setRole(e.target.value as MemberRole)}>{(Object.keys(ROLES) as MemberRole[]).map(r=><option key={r} value={r}>{ROLES[r]}</option>)}</select></label>
  {role==='owner'&&<><label>Документ<select name="doc">{DOCS.map(d=><option key={d}>{d}</option>)}</select></label><label>Файл документа<input type="file" accept="image/*,.pdf"/></label><p className="hint">Демо: телефон +380 50 123 45 67 і кв. 31 є в реєстрі покупців, тому підтвердження буде миттєвим.</p></>}
  {err&&<p role="alert">{err}</p>}<div className="actions"><button className="primary">{role==='owner'?'Надіслати на підтвердження':'Надіслати запит власнику'}</button><button type="button" className="secondary" onClick={done}>Скасувати</button></div></form>;
}

const REASONS=['Документ нечитабельний','Не збігається з реєстром власників','У квартири вже є підтверджений власник'];
/** Робоче місце УК: черга підтверджень, реєстр квартир із картками, ручне додавання й зміна власника. */
export function MembersAdmin({units,members,put,add}:{units:Row[];members:Row[];put:Put;add:Add}){
 const [q,setQ]=useState(''),[open,setOpen]=useState<string|null>(null),[reason,setReason]=useState(REASONS[0]);
 const owners=members.filter(m=>roleOf(m)==='owner'&&m.status===STATUS.pending);
 const stale=members.filter(m=>roleOf(m)!=='owner'&&m.status===STATUS.pending);
 const active=members.filter(m=>effective(m)===STATUS.active);
 const list=units.filter(u=>{const n=unitNo(u),t=q.trim().toLowerCase();return !t||n===t.replace(/\D/g,'')||u.detail.toLowerCase().includes(t)||members.some(m=>unitOf(m)===n&&m.name.toLowerCase().includes(t))});
 function changeOwner(e:FormEvent<HTMLFormElement>,unit:string){
  e.preventDefault();const f=new FormData(e.currentTarget);const name=String(f.get('name')).trim();if(name.length<2)return;
  members.filter(m=>unitOf(m)===unit&&effective(m)!==STATUS.ended&&m.status!==STATUS.rejected).forEach(m=>put({...m,status:STATUS.ended,meta:{...m.meta,reason:'Зміна власника'}},'Доступ попередніх мешканців завершено','Зміна власника: доступ завершено'));
  add({name,detail:'кв. '+unit+' · власник',status:STATUS.active,meta:{unit,role:'owner',doc:String(f.get('doc')),perms:DEFAULT_PERMS.owner.join(','),by:'УК',source:'Зміна власника'}},'Нового власника підтверджено, паспорт квартири передано','Зміна власника');
 }
 function manual(e:FormEvent<HTMLFormElement>,unit:string){
  e.preventDefault();const f=new FormData(e.currentTarget);const name=String(f.get('name')).trim();if(name.length<2)return;const role=String(f.get('role')) as MemberRole;
  add({name,detail:'кв. '+unit+' · '+ROLES[role].toLowerCase(),status:STATUS.active,meta:{unit,role,perms:DEFAULT_PERMS[role].join(','),card:String(f.get('card')||''),by:'УК',source:'Вручну, без смартфона'}},'Мешканця додано, видано картку-ключ','Мешканця додано вручну');e.currentTarget.reset();
 }
 return <>
 <div className="stat-grid">{[['Підтверджених власників',members.filter(m=>roleOf(m)==='owner'&&m.status===STATUS.active).length],['Мешканців з доступом',active.length],['Чекають перевірки УК',owners.length]].map(([l,n])=><div className="stat light" key={l}><div><small>{l}</small><strong>{n}</strong></div></div>)}</div>
 <section className="soft op"><div className="line"><ShieldCheck/><h2>Черга підтверджень власників</h2></div>
  {owners.length===0?<p>Усі запити оброблено.</p>:<><label className="inline-label">Причина відмови<select value={reason} onChange={e=>setReason(e.target.value)}>{REASONS.map(r=><option key={r}>{r}</option>)}</select></label>
  {owners.map(m=><MemberLine key={m.id} m={m}><span className="hint">{m.meta?.doc}{ownerConflict(members,m)?' · конфлікт: у квартири вже є власник або інший запит':''}</span>
   <button className="primary" onClick={()=>{const prev=ownerOf(members,unitOf(m));if(prev)put({...prev,status:STATUS.ended,meta:{...prev.meta,reason:'Зміна власника'}},'Попереднього власника завершено','Зміна власника');put({...m,status:STATUS.active,meta:{...m.meta,perms:DEFAULT_PERMS.owner.join(','),by:'УК',conflict:''}},m.name+': власника підтверджено','УК підтвердила власника')}}>Підтвердити</button>
   <button className="secondary" onClick={()=>put({...m,status:STATUS.rejected,meta:{...m.meta,reason}},'Запит відхилено: '+reason.toLowerCase(),'УК відхилила запит')}>Відхилити</button></MemberLine>)}</>}
  {stale.length>0&&<><h3>Чекають рішення власника</h3><p>Якщо власник недоступний, УК підтверджує лише за документом: договір оренди або письмова згода власника.</p>
  {stale.map(m=><MemberLine key={m.id} m={m}><button className="secondary" onClick={()=>put({...m,status:STATUS.active,meta:{...m.meta,perms:DEFAULT_PERMS[roleOf(m)].join(','),by:'УК за документом'}},'Підтверджено за документом','УК підтвердила мешканця за документом')}>Підтвердити за документом</button></MemberLine>)}</>}</section>
 <section className="soft op"><div className="line"><Search/><h2>Реєстр квартир</h2></div>
  <label className="search"><Search size={18}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Номер квартири, адреса або прізвище" aria-label="Пошук у реєстрі квартир"/></label>
  <div className="table-wrap"><table className="tbl"><thead><tr><th>Квартира</th><th>Власник</th><th className="n">З доступом</th><th className="n">Запити</th><th></th></tr></thead><tbody>
  {list.map(u=>{const n=unitNo(u),own=ownerOf(members,n),ms=members.filter(m=>unitOf(m)===n).sort((a,b)=>Number(roleOf(b)==='owner')-Number(roleOf(a)==='owner'));return [<tr key={u.id}><td><strong>{u.name}</strong><small>{u.detail}</small></td><td>{own?own.name:<span className="status warn">Не підтверджено</span>}</td><td className="n">{ms.filter(m=>effective(m)===STATUS.active).length}</td><td className="n">{ms.filter(m=>m.status===STATUS.pending).length}</td><td><button className="small-action" aria-expanded={open===n} onClick={()=>setOpen(open===n?null:n)}>{open===n?'Згорнути':'Картка'}</button></td></tr>,
   open===n&&<tr key={u.id+'-card'}><td colSpan={5}><div className="unit-card">
    {ms.length===0&&<p>У квартирі ще немає мешканців у системі.</p>}
    {ms.map(m=>{const st=effective(m);return <MemberLine key={m.id} m={m}>{st===STATUS.active&&<button className="small-action" onClick={()=>put({...m,status:STATUS.paused},'Доступ призупинено','УК призупинила доступ')}>Призупинити</button>}{st===STATUS.paused&&<button className="small-action" onClick={()=>put({...m,status:STATUS.active},'Доступ відновлено','УК відновила доступ')}>Відновити</button>}{st!==STATUS.ended&&st!==STATUS.rejected&&<button className="small-action" onClick={()=>put({...m,status:STATUS.ended},'Доступ завершено','УК завершила доступ')}>Завершити доступ</button>}<span className="hint">Джерело: {m.meta?.source??'—'}{m.meta?.by?' · підтвердив: '+m.meta.by:''}{m.meta?.card?' · картка '+m.meta.card:''}</span></MemberLine>})}
    <div className="two-forms"><form className="form" onSubmit={e=>manual(e,n)}><h3>Додати без смартфона</h3><label>Ім’я<input name="name" required/></label><label>Роль<select name="role">{(['family','tenant','trusted'] as MemberRole[]).map(r=><option key={r} value={r}>{ROLES[r]}</option>)}</select></label><label>Номер картки-ключа<input name="card" placeholder="напр. 004512"/></label><button className="secondary">Додати й видати картку</button></form>
    <form className="form" onSubmit={e=>changeOwner(e,n)}><h3>Зміна власника</h3><label>Новий власник<input name="name" required/></label><label>Документ<select name="doc">{DOCS.map(d=><option key={d}>{d}</option>)}</select></label><button className="danger-button">Підтвердити передачу</button><p className="hint">Доступ попереднього власника й усіх його мешканців завершиться, паспорт квартири перейде новому власнику.</p></form></div>
   </div></td></tr>]})}
  </tbody></table></div></section></>;
}

/** Охорона: чи є людина мешканцем і чи діє її доступ. Без телефонів, фінансів і документів. */
export function GuardResidents({members,cars,call}:{members:Row[];cars:Row[];call:(m:Row)=>void}){
 const [q,setQ]=useState('');
 const t=q.trim().toLowerCase(),plate=t.toUpperCase().replace(/[\s-]/g,'');
 const found=!t?[]:members.filter(m=>m.status!==STATUS.rejected&&(m.name.toLowerCase().includes(t)||unitOf(m)===t.replace(/\D/g,'')||cars.some(c=>c.name.toUpperCase().replace(/[\s-]/g,'')===plate&&c.detail.includes('кв. '+unitOf(m)))));
 return <section className="soft op"><div className="line"><KeyRound/><h2>Перевірка мешканця</h2></div><p>Ім’я, номер квартири або номер авто. Охорона бачить роль, статус і авто, без телефонів і фінансів.</p>
  <label className="search"><Search size={18}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Напр. 112, Коваль або DE 2024 MO" aria-label="Пошук мешканця"/></label>
  {t&&found.length===0&&<div className="verdict warn" role="status"><strong>Не знайдено</strong><p>Такої людини немає серед мешканців. Зателефонуйте власнику квартири або в УК.</p></div>}
  {found.map(m=>{const st=effective(m),ok=st===STATUS.active,myCars=cars.filter(c=>c.detail.includes('кв. '+unitOf(m)));return <div key={m.id} className={'verdict '+(ok?'ok':'warn')}><strong>{ok?'Мешканець · доступ діє':st}</strong><p>{m.name} · {ROLES[roleOf(m)]} · кв. {unitOf(m)}{m.meta?.schedule?' · '+m.meta.schedule:''}{m.meta?.till?' · до '+ua(m.meta.till):''}</p>{myCars.length>0&&<p>Авто: {myCars.map(c=>c.name).join(', ')}</p>}<div className="actions"><button className="secondary" onClick={()=>call(m)}><Phone size={16}/> Подзвонити через застосунок</button></div></div>})}</section>;
}
