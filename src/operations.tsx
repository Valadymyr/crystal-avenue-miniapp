'use client';
import {useState,useEffect,type FormEvent} from 'react';
import {Bot,DoorOpen,ScanLine,Send,Video,Phone,PhoneOff,ShieldCheck,KeyRound} from 'lucide-react';
import QRCode from 'qrcode';
import {collections, type Collection,type Row,type Data,type View} from './catalog';
import {basIp,anpr} from './adapters';
import {normalizedPlate,passCode,validatePass} from './repository';
import {Modal,stamp} from './ui';
export function EditForm({k,row,close,save}:{k:Collection;row?:Row;close:()=>void;save:(v:Pick<Row,'name'|'detail'|'status'|'expiresAt'>)=>void}){
 const [, ,nl,dl,sl,statuses]=collections[k];
 const localExpiry=(date:Date)=>new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
 const [error,setError]=useState('');
 function submit(e:FormEvent<HTMLFormElement>){
 e.preventDefault();const fd=new FormData(e.currentTarget);const name=String(fd.get('name')).trim(),detail=String(fd.get('detail')).trim(),status=String(fd.get('status')),expiry=fd.get('expiry');
 if(!name||!detail){setError('Заповніть назву й деталі.');return}
 if((k==='bills'||k==='meters')&&(!/^\d+([.,]\d{1,3})?$/.test(detail)||!Number.isFinite(Number(detail.replace(',','.'))))){setError('Введіть коректне невід’ємне число.');return}
 save({name:k==='cars'?name.toUpperCase():name,detail,status, ...(expiry?{expiresAt:new Date(String(expiry)).toISOString()}: {})});
 }
 return <Modal title={row?'Редагувати запис':'Новий запис'} close={close}><form onSubmit={submit} className="form"><label>{nl}<input name="name" required maxLength={100} defaultValue={row?.name} autoFocus/></label><label>{dl}<textarea name="detail" defaultValue={row?.detail} required maxLength={2500} rows={3} inputMode={k==='bills'||k==='meters'?'decimal':undefined}/></label><label>{sl}<select name="status" defaultValue={row?.status??statuses[0]}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>{k==='passes'&&<label>Діє до (час пристрою)<input name="expiry" type="datetime-local" required defaultValue={localExpiry(row?.expiresAt?new Date(row.expiresAt):new Date(Date.now()+86400000))}/></label>}{error&&<p role="alert">{error}</p>}<div className="actions"><button className="secondary" type="button" onClick={close}>Скасувати</button><button className="primary" type="submit">Зберегти</button></div></form></Modal>;
}
export function PassQr({row,close}:{row:Row;close:()=>void}){
 const [url,setUrl]=useState('');
 useEffect(()=>{let ok=true;QRCode.toDataURL(passCode(row),{width:256,margin:2}).then(v=>{if(ok)setUrl(v)}).catch(()=>{});return()=>{ok=false}},[row]);
 return <Modal title={row.name} close={close}><div className="qr">{url?<img src={url} width={216} height={216} alt="Демонстраційний QR-код перепустки"/>:<p>Код для ручної перевірки нижче</p>}<strong>{row.status}</strong><p>Скопіюйте код для ручної перевірки в кабінеті охорони. Не відкриває справжні двері.</p><input aria-label="Код перепустки" readOnly value={passCode(row)} onFocus={e=>e.target.select()}/></div></Modal>;
}
export function PassCheck({rows,usePass}:{rows:Row[];usePass:(r:Row)=>void}){
 const [code,setCode]=useState(''),[attempt,setAttempt]=useState<string|null>(null);
 const result=attempt?validatePass(attempt,rows):null;
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kyiv'}).format(new Date());
 const kyiv=(d:string)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kyiv'}).format(new Date(d));
 const queue=rows.filter(r=>r.expiresAt&&kyiv(r.createdAt)<=today&&kyiv(r.expiresAt)>=today&&r.status==='Активна'&&Date.parse(r.expiresAt)>Date.now());
 return <section className="soft op"><h2>Перевірка перепустки</h2><p>Черга на сьогодні · Київ · {queue.length}</p>{queue.length>0&&<div className="actions">{queue.map(r=><button key={r.id} className="secondary" onClick={()=>{setCode(passCode(r));setAttempt(passCode(r))}}>{r.name}</button>)}</div>}<form className="inline" onSubmit={e=>{e.preventDefault();setAttempt(code)}}><input value={code} required onChange={e=>{setCode(e.target.value);setAttempt(null)}} placeholder="NB-DEMO:…" aria-label="Код перепустки для перевірки"/><button className="primary"><ShieldCheck size={17}/> Перевірити</button></form>{result&&<div className="actions" role="status"><span>{result.message}</span>{result.match&&<button className="secondary" onClick={()=>{if(result.match)usePass(result.match)}}>Зареєструвати вхід</button>}</div>}</section>;
}
export function Intercom({log,open}:{log:(s:string,d:string)=>void;open:(s:string)=>void}){
 const [phase,setPhase]=useState<'idle'|'loading'|'ring'|'live'|'ended'>('idle'),[label,setLabel]=useState('Лобі · будинок 2');
 return <section className="soft op"><div className="video-panel"><Video size={36}/><div>Відеопанель · BAS-IP</div><small>{phase==='live'?'З’єднання встановлено (демо)':'Відеопотік вимкнено · симуляція'}</small></div><h2>{phase==='ring'?'Вхідний виклик':phase==='ended'?'Виклик завершено':label}</h2>
 <div className="actions">{(phase==='idle'||phase==='ended'||phase==='loading')&&<button className="primary" disabled={phase==='loading'} onClick={async()=>{setPhase('loading');const r=await basIp.incoming();setLabel(r.label);setPhase('ring');log('Вхідний виклик',r.label)}}><Phone size={17}/> Симулювати вхідний виклик</button>}{phase==='ring'&&<button className="primary" onClick={()=>{setPhase('live');log('Виклик прийнято',label)}}><Phone size={17}/> Прийняти</button>}{(phase==='ring'||phase==='live')&&<button className="secondary" onClick={()=>{log(phase==='ring'?'Виклик відхилено':'Виклик завершено',label);setPhase('ended')}}><PhoneOff size={17}/> {phase==='ring'?'Відхилити':'Завершити'}</button>}{phase==='live'&&<button className="secondary" onClick={()=>open(label)}><DoorOpen size={17}/> Симулювати відкриття</button>}</div></section>;
}
export function Gate({cars,record}:{cars:Row[];record:(name:string,detail:string,status:string)=>void}){
 const [plate,setPlate]=useState('DE 2024 MO'),[direction,setDirection]=useState('В’їзд'),[result,setResult]=useState(''),[busy,setBusy]=useState(false);
 return <section className="soft op"><div className="video-panel"><ScanLine size={36}/><div>ANPR · камера №1</div><small>Тестове розпізнавання без відеопотоку</small></div><form className="form" onSubmit={async e=>{e.preventDefault();if(!/^[A-Z0-9]{3,12}$/.test(normalizedPlate(plate))){setResult('Введіть тестовий номер: від 3 до 12 літер та цифр.');return}setBusy(true);const r=await anpr.recognize(plate);const allowed=cars.some(c=>c.status==='Дозволено'&&normalizedPlate(c.name)===normalizedPlate(r.plate));const status=allowed?'Дозволено':'Потрібна перевірка';record(r.plate,direction+' · ANPR-симуляція',status);setResult(r.plate+' · '+status+'. Подію збережено в журналі.');setBusy(false)}}><label>Тестовий номер<input required maxLength={16} value={plate} onChange={e=>setPlate(e.target.value)}/></label><label>Напрямок<select value={direction} onChange={e=>setDirection(e.target.value)}><option>В’їзд</option><option>Виїзд</option></select></label><button className="primary" disabled={busy}>Симулювати розпізнавання</button></form>{result&&<p role="status">{result}</p>}</section>;
}
const hints=[['Як запросити гостя?','Створіть перепустку, відкрийте QR та передайте демонстраційний код.','passes'],['Куди подати заявку?','Відкрийте сервісні заявки, додайте тему й опишіть проблему.','tickets'],['Де рахунки?','У комунальних платежах можна подивитися суму й протестувати оплату.','bills'],['Як подати показник?','Відкрийте лічильники й додайте показник у відповідних одиницях.','meters']] as const;
export function Concierge({go}:{go:(v:View)=>void}){
 const [q,setQ]=useState(''),[thread,setThread]=useState<{q:string;a:string;v?:View}[]>([]);
 function answer(input:string){
 const t=input.trim().toLowerCase();if(!t)return;const i=/гост|перепуст|qr/.test(t)?0:/заяв|проблем|ремонт/.test(t)?1:/рахун|плат|комунал/.test(t)?2:/лічил|показник|вода/.test(t)?3:-1;
 setThread(old=>[...old,{q:input,a:i===-1?'Я демонстраційний помічник із готовими відповідями про перепустки, заявки, платежі та лічильники. Оберіть тему нижче.':hints[i][1],v:i===-1?undefined:hints[i][2]}]);setQ('');
 }
 return <section className="soft op"><div className="line"><Bot/><h2>Консьєрж Crystal Avenue</h2></div><p>Демо з готовими відповідями. Без підключення мовної моделі.</p><div className="chat" aria-live="polite">{thread.map((m,i)=><div key={i}><div className="user-bubble">{m.q}</div><div className="bot-bubble">{m.a}{m.v&&<div><button className="text-button" onClick={()=>m.v&&go(m.v)}>Відкрити розділ</button></div>}</div></div>)}</div><div className="actions">{hints.map(([x])=><button className="secondary" key={x} onClick={()=>answer(x)}>{x}</button>)}</div><form className="inline" onSubmit={e=>{e.preventDefault();answer(q)}}><input value={q} onChange={e=>setQ(e.target.value)} aria-label="Питання консьєржу" placeholder="Запитайте про сервіс" maxLength={300} required/><button className="primary" aria-label="Надіслати питання"><Send size={18}/></button></form></section>;
}
export function GuardAccess({rows,open}:{rows:Row[];open:(s:string)=>void}){return <section className="soft op"><h2>Ручне керування · симуляція</h2><p>Команди записуються в журнал, але не надсилаються на пристрої.</p><div className="actions">{['В’їзний шлагбаум','Виїзний шлагбаум',...rows.filter(r=>r.status==='Активний').map(r=>r.name)].map((s,i)=><button className="primary" key={s+i} onClick={()=>open(s)}><KeyRound size={17}/> {s}</button>)}</div></section>}
export function History({r}:{r:Row}){return <ol className="history">{(r.history??[]).map((h,i)=><li key={i}><strong>{h.text}</strong><small>{stamp(h.at)} · Київ</small></li>)}</ol>}
export function Analytics({rows}:{rows:Pick<Data,'tickets'|'bills'|'devices'|'passes'>}){
 const metrics=[['Заявки виконано',rows.tickets.filter(r=>r.status==='Виконана').length,rows.tickets.length],['Рахунки сплачено',rows.bills.filter(r=>r.status==='Сплачено').length,rows.bills.length],['Пристрої онлайн',rows.devices.filter(r=>r.status==='Онлайн').length,rows.devices.length],['Перепустки використано',rows.passes.filter(r=>r.status==='Використана').length,rows.passes.length]] as const;
 return <section className="soft op"><h2>Зріз по комплексу</h2>{metrics.map(([name,n,total])=><div className="metric" key={name}><label>{name} <strong>{n} / {total}</strong></label><progress value={n} max={total||1} aria-label={name}/></div>)}</section>;
}
