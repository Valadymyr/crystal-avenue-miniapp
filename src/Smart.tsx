'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Activity,Bell,Building2,ChevronDown,DoorOpen,Menu,Radio,ShieldCheck,Wallet,X,Download} from 'lucide-react';
import {brand,collections,nav,roles,type Collection,type Data,type Role,type Row,type View} from './catalog';
import {initialData,defaults} from './seed';
import {makeRow,mockApi,upsert,validatePass,passCode} from './repository';
import {access} from './adapters';
import {Analytics,Concierge,EditForm,Gate,GuardAccess,History,Intercom,PassCheck,PassQr} from './operations';
import {Icon,Modal,Records,money,stamp,titleOf} from './ui';

type Dialog={type:'edit';k:Collection;row?:Row}|{type:'delete'|'detail';k:Collection;row:Row}|{type:'qr';row:Row}|{type:'open';label:string};
const isCollection=(v:View):v is Collection=>v in collections;
const residentEdit:Collection[]=['cars','passes','tickets','meters','family'];
const securityEdit:Collection[]=['incidents','traffic'];
const unique=(v:View[])=>[...new Set(v)];
const notes:Partial<Record<View,string>>={
keys:'Керуйте демонстраційними ключами та перевірте сценарій відкриття.',
call:'Прийміть тестовий виклик з лобі. Камера та мікрофон не вмикаються.',
passes:'Створюйте та перевіряйте тимчасові перепустки з QR-кодом.',
tickets:'Подайте заявку та відстежуйте, як змінюється її статус.',
bills:'Демонстраційні нарахування. Жодних списань чи банківських даних.',
docs:'Паспорт квартири, правила комплексу й демонстраційні документи.',
family:'Демонстраційний профіль мешканця та спільний доступ.',
devices:'Стан симульованих BAS-IP, ANPR та контролерів доступу.',
roles:'Довідник ролей. Перемикач кабінетів не є авторизацією.',
events:'Події симуляції та зміни, зроблені в цьому браузері.',
settings:'Демонстраційні налаштування. Зовнішні розсилки вимкнені.',
news:'Оголошення комплексу. Публікації видимі лише в цьому браузері.'
};
export default function Smart(){
 const [data,setData]=useState<Data|null>(null),dataRef=useRef<Data|null>(null);
 const [role,setRole]=useState<Role>('resident'),[complex,setComplex]=useState('crystal'),[view,setView]=useState<View>('home');
 const [query,setQuery]=useState(''),[menu,setMenu]=useState(false),[dialog,setDialog]=useState<Dialog|null>(null),[toast,setToast]=useState('');
 const [unread,setUnread]=useState(true);
 const [busy,setBusy]=useState(false);
 useEffect(()=>{
 let alive=true;
 mockApi.load().then(d=>{if(alive){dataRef.current=d;setData(d);try{const pref=JSON.parse(localStorage.getItem(brand.tenant+':view')??'{}');if(pref.role in roles)setRole(pref.role);if(typeof pref.complex==='string'&&d.complexes.some(r=>r.id===pref.complex))setComplex(pref.complex);if(pref.role in roles&&nav[pref.role as Role].includes(pref.view))setView(pref.view)}catch{}
 }}).catch(()=>{if(alive){const d=initialData();dataRef.current=d;setData(d);setToast('Сховище браузера недоступне. Зміни можуть не зберегтися.')}});
 if(process.env.NODE_ENV==='production'&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{});
 return()=>{alive=false};
 },[]);
 useEffect(()=>{if(!data)return;try{localStorage.setItem(brand.tenant+':view',JSON.stringify({role,complex,view}))}catch{}},[data,role,complex,view]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),4100);return()=>clearTimeout(t)},[toast]);
 const update=(fn:(old:Data)=>Data)=>{
 if(!dataRef.current)return;
 const next=fn(dataRef.current);dataRef.current=next;setData(next);mockApi.save(next).catch(()=>setToast('Зміни не записані: сховище браузера недоступне.'));
 };
 const active=data?.complexes.find(r=>r.id===complex);
 const context=active?.name??'Без комплексу';
 const rows=(k:Collection)=>data?.[k].filter(r=>k==='complexes'||r.complexId===complex)??[];
 const go=(v:View)=>{setView(v);setQuery('');setMenu(false);setDialog(null);if(v==='news')setUnread(false);window.scrollTo({top:0,behavior:'instant'})};
 const changeRole=(r:Role)=>{setRole(r);go('home')};
 const log=(name:string,detail:string)=>update(d=>upsert(d,'events',makeRow({name,detail,status:'Симуляція',complexId:complex})));
 const event=(d:Data,name:string,detail:string)=>upsert(d,'events',makeRow({name,detail,status:'Зареєстровано',complexId:complex}));
 const save=(k:Collection,row:Row,note:string)=>{
 update(d=>k==='events'?upsert(d,k,row):event(upsert(d,k,row),note,titleOf(k)+' · '+row.name));
 setToast(note);setDialog(null);
 };
 const open=(label:string)=>setDialog({type:'open',label});
 const usePass=(r:Row)=>{
 update(d=>{
 const result=validatePass(passCode(r),d.passes.filter(p=>p.complexId===complex));
 if(!result.match)return d;
 return event(upsert(d,'passes',{...r,status:'Використана'}),'Гостьовий вхід',r.name+' · симуляція перевірки');
 });setToast('Вхід зареєстровано · симуляція');
 };
 const download=(r:Row)=>{
 const url=URL.createObjectURL(new Blob([r.name+'\n\n'+r.detail+'\n\nДЕМО · '+context],{type:'text/plain;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=r.name.replace(/[^\p{L}\p{N} _-]/gu,'')+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
 };
 const navButton=(v:View)=> <button key={v} className={'nav-row '+(v===view?'selected':'')} aria-current={v===view?'page':undefined} onClick={()=>go(v)}><Icon v={v} size={18}/><span>{titleOf(v)}</span></button>;
 const darkStyle={'--ink':brand.theme.ink,'--gold':brand.theme.gold,'--milk':brand.theme.milk} as CSSProperties;
 const due=rows('bills').filter(r=>r.status==='До сплати').reduce((sum,r)=>sum+Number(r.detail.replace(',','.')),0);
 const progress=rows('buyer').filter(r=>r.status==='Завершено').length;
 const overview:Record<Role,{title:string;sub:string;links:View[];metric:[View,string,string][]}>={
 resident:{title:'Дім у вашому телефоні',sub:'Ключі, послуги та життя комплексу в одному застосунку.',links:['keys','call','passes','tickets','bills','meters','news','cars','docs','family','market','concierge','buyer','polls'],metric:[['bills','До сплати',money(due)],['tickets','Активні заявки',String(rows('tickets').filter(r=>r.status!=='Виконана').length)],['passes','Дійсні перепустки',String(rows('passes').filter(r=>validatePass(passCode(r),[r]).match).length)]]},
 admin:{title:'Панель адміністратора',sub:'Операційний стан комплексу та журнали демонстрації.',links:['complexes','tickets','people','devices','analytics','events'],metric:[['units','Квартири й приміщення',String(rows('units').length)],['tickets','Відкриті заявки',String(rows('tickets').filter(r=>r.status!=='Виконана').length)],['bills','До сплати',money(due)]]},
 guard:{title:'Пост охорони',sub:'Черга гостей, проїзд та ручне керування в режимі симуляції.',links:['gate','traffic','passes','guardAccess','incidents','devices'],metric:[['traffic','У журналі проїздів',String(rows('traffic').length)],['incidents','Відкриті інциденти',String(rows('incidents').filter(r=>r.status!=='Закритий').length)],['devices','Пристрої онлайн',String(rows('devices').filter(r=>r.status==='Онлайн').length)]]}
 };
 const home=overview[role];
 const currentTitle=view==='cars'&&role==='admin'?'Автомобілі':view==='devices'&&role==='guard'?'Статуси обладнання':view==='family'?'Профіль і сімейний доступ':titleOf(view);
 return <div className={'app '+(role==='resident'?'resident':'operator')} style={darkStyle}>
 <aside className="desktop-nav"><div className="brand"><div className="brand-icon"><Building2 size={23}/></div><div><strong>{brand.name}</strong><small>ЦИФРОВА ЕКОСИСТЕМА</small></div></div><div className="side-label">НАВІГАЦІЯ</div><nav aria-label="Розділи кабінету">{nav[role].map(navButton)}</nav><div className="side-foot"><Radio size={16}/> Демо · без зовнішніх підключень</div></aside>
 <div className="workspace"><header className="top"><div className="mobile-brand"><div className="brand-icon"><Building2 size={20}/></div><strong>{brand.name}</strong></div><div className="context"><Building2 size={18}/><label><span className="sr-only">Житловий комплекс</span><select aria-label="Житловий комплекс" value={complex} onChange={e=>{setComplex(e.target.value);go('home')}}>{!active&&<option value={complex}>Без комплексу</option>}{data?.complexes.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><ChevronDown size={14}/></div><div className="top-controls"><span className="demo-pill"><i/> ДЕМО</span><label className="role-select"><ShieldCheck size={17}/><select aria-label="Кабінет" value={role} onChange={e=>changeRole(e.target.value as Role)}>{Object.entries(roles).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><ChevronDown size={14}/></label>{role!=='guard'&&<button className="top-button" aria-label="Сповіщення" onClick={()=>go('news')}><Bell size={19}/>{unread&&<i/>}</button>}</div></header>
 <main id="main">
 {!data?<div className="soft empty" role="status">Завантаження демонстраційних даних…</div>:<>
 {view==='home'?<>
 <section className="hero"><div className="hero-lines" aria-hidden/><div className="hero-content"><p className="eyebrow"><i/> {context} · {roles[role]}</p><h1>{home.title}</h1><p>{home.sub}</p><div className="actions"><button className="primary" onClick={()=>go(role==='resident'?'keys':role==='admin'?'tickets':'gate')}><Icon v={role==='resident'?'keys':role==='admin'?'tickets':'gate'} size={18}/> {role==='resident'?'Мої ключі':role==='admin'?'Переглянути заявки':'Перевірити номер'}</button><button className="secondary" onClick={()=>go('passes')}>Гостьові перепустки</button></div></div></section>
 <div className="stat-grid">{home.metric.map(([v,label,n])=><button className="stat light" key={v} onClick={()=>go(v)}><div className="record-icon"><Icon v={v}/></div><div><small>{label}</small><strong>{n}</strong></div></button>)}</div>
 <section><div className="section-head"><h2>{role==='resident'?'Сервіси комплексу':'Швидкі переходи'}</h2><span>{home.links.length} розділів</span></div><div className="tiles">{home.links.map(v=><button key={v} className="tile soft" onClick={()=>go(v)}><div className="tile-icon"><Icon v={v}/></div><span>{titleOf(v)}</span></button>)}</div></section>
 {role!=='guard'&&rows('news').some(r=>r.status==='Опубліковано')&&<section><div className="section-head"><h2>У комплексі</h2><button className="text-button" onClick={()=>go('news')}>Усі новини</button></div><div className="news-home">{rows('news').filter(r=>r.status==='Опубліковано').slice(0,2).map(r=><button className="light preview-news" key={r.id} onClick={()=>{go('news');setDialog({type:'detail',k:'news',row:r})}}><Bell size={20}/><div><strong>{r.name}</strong><p>{r.detail}</p></div></button>)}</div></section>}
 {role==='guard'&&<PassCheck rows={rows('passes')} usePass={usePass}/>}
 </>:<>
 <div className="page-title"><div className="tile-icon"><Icon v={view} size={23}/></div><div><div className="eyebrow">{context} · {roles[role]}</div><h1>{currentTitle}</h1>{notes[view]&&<p>{notes[view]}</p>}</div></div>
 {!active&&view!=='complexes'?<div className="soft empty">Для цього кабінету немає активного ЖК.{role==='admin'&&<div><button className="primary" onClick={()=>go('complexes')}>Додати ЖК</button></div>}</div>:<>
 {view==='call'&&<Intercom log={log} open={open}/>}
 {view==='concierge'&&<Concierge go={go}/>}
 {view==='gate'&&<Gate cars={rows('cars')} record={(name,detail,status)=>{update(d=>event(upsert(d,'traffic',makeRow({complexId:complex,name,detail,status})),'Перевірка номерного знака',name+' · '+status));}}/>}
 {view==='guardAccess'&&<GuardAccess rows={rows('keys')} open={open}/>}
 {view==='analytics'&&<Analytics rows={{tickets:rows('tickets'),bills:rows('bills'),devices:rows('devices'),passes:rows('passes')}}/>}
 {view==='passes'&&role==='guard'&&<PassCheck rows={rows('passes')} usePass={usePass}/>}
 {view==='bills'&&<div className="soft summary"><Wallet/><div><small>Демонстраційний баланс до сплати</small><strong>{money(due)}</strong></div></div>}
 {view==='buyer'&&<section className="soft op"><h2>Шлях до власної квартири</h2><p>Завершено {progress} із {rows('buyer').length} етапів</p><progress value={progress} max={rows('buyer').length||1} aria-label="Прогрес покупця"/><button className="secondary" onClick={()=>go('docs')}>Переглянути документи</button></section>}
 {view==='family'&&role==='resident'&&<div className="soft summary"><ShieldCheck/><div><small>Демонстраційний профіль</small><strong>Мешканець Демо</strong><p>Квартира №24 · Будинок 2</p></div></div>}
 {isCollection(view)&&(()=>{
 const k=view,editable=k!=='events'&&(role==='admin'||(role==='resident'&&residentEdit.includes(k))||(role==='guard'&&securityEdit.includes(k)));
 const list=rows(k).filter(r=>role!=='resident'||(k==='news'?r.status==='Опубліковано':k==='docs'?r.status==='Доступний':true));
 return <Records key={k} k={k} rows={list} query={query} setQuery={setQuery} add={editable?()=>setDialog({type:'edit',k}):undefined} edit={editable?r=>setDialog({type:'edit',k,row:r}):undefined} remove={editable?r=>setDialog({type:'delete',k,row:r}):undefined} actions={r=><>
 {k==='keys'&&role==='resident'&&r.status==='Активний'&&<button className="small-action" onClick={()=>open(r.name)}><DoorOpen size={16}/> Симулювати відкриття</button>}
 {k==='passes'&&<><button className="small-action" onClick={()=>setDialog({type:'qr',row:r})}>QR і код</button>{editable&&r.status==='Активна'&&<button className="small-action" onClick={()=>save(k,{...r,status:'Скасована'},'Перепустку скасовано')}>Скасувати перепустку</button>}</>}
 {k==='complexes'&&<button className="small-action" onClick={()=>{setComplex(r.id);go('home')}}>Відкрити ЖК</button>}
 {k==='tickets'&&<button className="small-action" onClick={()=>setDialog({type:'detail',k,row:r})}>Історія виконання</button>}
 {k==='bills'&&role==='resident'&&r.status==='До сплати'&&<button className="small-action" onClick={()=>save(k,{...r,status:'Сплачено'},'Демо-оплата успішна. Кошти не списано.')}>Симулювати оплату</button>}
 {(k==='docs'||k==='news'||k==='buyer'||k==='traffic'||k==='events')&&<button className="small-action" onClick={()=>setDialog({type:'detail',k,row:r})}>Деталі</button>}
 {k==='docs'&&<button className="small-action" onClick={()=>download(r)}><Download size={16}/> TXT</button>}
 {k==='market'&&role==='resident'&&r.status==='Доступна'&&<button className="small-action" onClick={()=>{save('tickets',makeRow({complexId:complex,name:'Послуга: '+r.name,detail:r.detail,status:defaults('tickets')}),'Демо-заявку створено');go('tickets')}}>Замовити демо-послугу</button>}
 {k==='polls'&&role==='resident'&&(data.votes[r.id]?<strong>Ваш голос: {data.votes[r.id]}</strong>:r.status==='Відкрите'&&(['За','Проти','Утримуюсь'] as const).map(choice=><button className="small-action" key={choice} onClick={()=>{update(d=>event({...d,votes:{...d.votes,[r.id]:choice}},'Голосування',r.name));setToast('Голос збережено')}}>{choice}</button>))}
 </>}/>;
 })()}
 </>}
 </>}
 </>}
 <footer>NovaBudova Smart <span>·</span> Демонстрація. Не вводьте реальні персональні дані.</footer>
 </main></div>
 <div className="bottom-nav"><nav aria-label="Швидка мобільна навігація">{unique(role==='resident'?['home','keys','passes','tickets']:role==='admin'?['home','tickets','devices','events']:['home','gate','passes','incidents']).map(v=><button key={v} className={view===v?'selected':''} aria-current={view===v?'page':undefined} onClick={()=>go(v)}><Icon v={v} size={21}/><span>{v==='home'?'Огляд':v==='passes'?'Гості':v==='tickets'?'Заявки':v==='gate'?'ANPR':v==='keys'?'Ключі':v==='devices'?'Пристрої':v==='events'?'Журнал':'Інциденти'}</span></button>)}<button onClick={()=>setMenu(true)}><Menu size={21}/><span>Ще</span></button></nav></div>
 {menu&&<Modal title="Усі розділи" close={()=>setMenu(false)}><nav className="mobile-menu" aria-label="Усі розділи кабінету">{nav[role].map(navButton)}</nav></Modal>}
 {dialog?.type==='edit'&&<EditForm k={dialog.k} row={dialog.row} close={()=>setDialog(null)} save={values=>{
 const k=dialog.k,row=dialog.row;const next=row?{...row,...values}:makeRow({...values,complexId:k==='complexes'?'':complex});
 save(k,next,row?'Зміни збережено':'Запис створено');if(k==='complexes'&&!active)setComplex(next.id);
 }}/>}
 {dialog?.type==='delete'&&<Modal title="Видалити запис?" close={()=>setDialog(null)}><p><strong>{dialog.row.name}</strong> буде видалено з демонстрації.{dialog.k==='complexes'?' Записи цього ЖК також буде видалено.':''}</p><div className="actions"><button className="secondary" onClick={()=>setDialog(null)}>Скасувати</button><button className="danger-button" onClick={()=>{
 const {k,row}=dialog;
 update(d=>{
 let next={...d,[k]:d[k].filter(x=>x.id!==row.id)};
 if(k==='complexes'){for(const key of Object.keys(collections) as Collection[])if(key!=='complexes')next={...next,[key]:next[key].filter(r=>r.complexId!==row.id)}}
 return event(next,'Запис видалено',titleOf(k)+' · '+row.name);
 });
 if(k==='complexes'&&complex===row.id)setComplex(data?.complexes.find(x=>x.id!==row.id)?.id??'');
 setDialog(null);setToast('Запис видалено');
 }}>Видалити</button></div></Modal>}
 {dialog?.type==='detail'&&<Modal title={dialog.row.name} close={()=>setDialog(null)}><p className="whitespace-pre-wrap">{dialog.row.detail}</p><p><span className="status">{dialog.row.status}</span></p>{dialog.k==='tickets'?<History r={dialog.row}/>:<small>Оновлено {stamp(dialog.row.updatedAt)} · Київ</small>}</Modal>}
 {dialog?.type==='qr'&&<PassQr row={dialog.row} close={()=>setDialog(null)}/>}
 {dialog?.type==='open'&&<Modal title="Симуляція відкриття" close={()=>{if(!busy)setDialog(null)}}><p><strong>{dialog.label}.</strong> Система лише запише подію. Справжнє обладнання не підключено.</p><div className="actions"><button className="secondary" disabled={busy} onClick={()=>setDialog(null)}>Скасувати</button><button className="primary" disabled={busy} onClick={async()=>{setBusy(true);const r=await access.simulateOpening(dialog.label);log('Симуляція відкриття',r.label);setBusy(false);setDialog(null);setToast('Відкриття симульовано. Подію записано.')}}><DoorOpen size={17}/> Підтвердити симуляцію</button></div></Modal>}
 {toast&&<div className="toast" role="status"><Activity size={18}/><span>{toast}</span><button type="button" onClick={()=>setToast('')} aria-label="Приховати повідомлення"><X size={16}/></button></div>}
 </div>;
}
