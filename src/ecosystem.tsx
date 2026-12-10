'use client';
import {useState,type FormEvent} from 'react';
import {QrCode,ShieldCheck,Zap,HardHat,SquareParking,Star} from 'lucide-react';
import type {Data,Power,Row} from './catalog';
import {validatePass,passCode} from './repository';
import {stamp} from './ui';

/** QR-зчитувач хвіртки: перша дійсна перепустка відчиняє хвіртку й стає використаною, тому повторний прохід за тим самим кодом відхиляється. */
export function Wicket({rows,pass}:{rows:Row[];pass:(r:Row)=>void}){
 const [code,setCode]=useState(''),[res,setRes]=useState<{ok:boolean;text:string}|null>(null);
 const queue=rows.filter(r=>r.status==='Активна'&&r.expiresAt&&Date.parse(r.expiresAt)>Date.now());
 function scan(value:string){
  const r=validatePass(value,rows);
  if(r.match){pass(r.match);setRes({ok:true,text:r.match.name+'. Прохід записано в журнал; повторно цей код не спрацює.'})}
  else setRes({ok:false,text:r.message});
 }
 return <section className="soft op"><div className="video-panel"><QrCode size={36}/><div>QR-зчитувач · хвіртка з Оксамитової</div><small>Гість підносить код з телефона · симуляція без камери</small></div>
 <h2>Скан QR на хвіртці</h2><p>Хвіртка відчиняється сама, без участі охорони. Код діє один раз і лише в межах часу перепустки.</p>
 {queue.length>0&&<div className="actions">{queue.map(r=><button key={r.id} className="secondary" onClick={()=>{setCode(passCode(r));scan(passCode(r))}}>{r.name}</button>)}</div>}
 <form className="inline" onSubmit={e=>{e.preventDefault();scan(code)}}><input value={code} required onChange={e=>{setCode(e.target.value);setRes(null)}} placeholder="NB-DEMO:…" aria-label="Код з QR для хвіртки"/><button className="primary"><QrCode size={17}/> Зчитати</button></form>
 {res&&<div className={'verdict '+(res.ok?'ok':'warn')} role="status"><strong>{res.ok?'Хвіртку відчинено':'Відмовлено'}</strong><p>{res.text}</p></div>}</section>;
}

/** Портфель забудовника: усі ЖК і їхній операційний стан в одній таблиці. */
export function Portfolio({data,open}:{data:Data;open:(id:string)=>void}){
 const rows=data.complexes.map(c=>{
  const of=(k:'tickets'|'warranty'|'people'|'units')=>data[k].filter(r=>r.complexId===c.id);
  const tickets=of('tickets');
  return {c,units:c.meta?.units??String(of('units').length),people:of('people').length,open:tickets.filter(t=>t.status==='Нова'||t.status==='У роботі').length,late:tickets.filter(t=>t.meta?.late&&t.status==='Нова').length,warranty:of('warranty').filter(w=>w.status!=='Усунено').length,power:data.power[c.id]?.off};
 });
 const total=rows.reduce((a,r)=>a+(Number(r.units)||0),0);
 return <section className="soft op"><h2>Усі ЖК забудовника</h2><p>{rows.length} комплекси в системі · {total} квартир за даними забудовника. Інші показники демонстраційні.</p>
 <div className="table-wrap"><table className="tbl"><thead><tr><th>ЖК</th><th className="n">Квартир</th><th className="n">Людей у системі</th><th className="n">Заявки</th><th className="n">Прострочено</th><th className="n">Гарантія</th><th>Світло</th><th></th></tr></thead><tbody>
 {rows.map(r=><tr key={r.c.id}><td><strong>{r.c.name}</strong><small>{r.c.detail}</small></td><td className="n">{r.units}</td><td className="n">{r.people}</td><td className="n">{r.open}</td><td className="n">{r.late?<span className="status bad">{r.late}</span>:0}</td><td className="n">{r.warranty}</td><td>{r.power?<span className="status bad">Генератор</span>:<span className="status">Основне</span>}</td><td><button className="small-action" onClick={()=>open(r.c.id)}>Відкрити</button></td></tr>)}
 </tbody></table></div></section>;
}

export function PowerBanner({state}:{state?:Power}){
 if(!state?.off)return null;
 return <div className="soft power-alert" role="status"><Zap/><div><strong>Світла немає з {state.since}</strong><p>Генератор живить ліфт 1, насосну та освітлення сходів. Укриття в паркінгу відчинене. Домофон, хвіртка й двері працюють від резерву.</p></div></div>;
}
export function PowerPanel({state,toggle}:{state?:Power;toggle:()=>void}){
 const off=!!state?.off;
 return <section className="soft op"><div className="line"><Zap/><h2>{off?'Режим відключення світла':'Основне живлення'}</h2></div>
 <p>{off?'Генератор працює з '+state?.since+'. Мешканці бачать статус на головній і отримали новину.':'Мешканці бачать «Світло є». Увімкніть режим, щоб показати, як ЖК повідомляє про відключення.'}</p>
 <ul className="plain">{[['Генератор',off?'Працює':'Резерв'],['Ліфт 1',off?'Працює від генератора':'Працює'],['Ліфт 2',off?'Вимкнено':'Працює'],['Насосна станція','Працює'],['Домофон і хвіртка',off?'Від резерву':'Працює']].map(([a,b])=><li key={a}><span>{a}</span><strong>{b}</strong></li>)}</ul>
 <div className="actions"><button className={off?'primary':'danger-button'} onClick={toggle}>{off?'Світло повернулося':'Світло зникло'}</button></div></section>;
}

/** Розширення кабінету покупця: готовність, фотозвіти, графік платежів і приймання з дефектами. */
export function BuyerExtra({complex,reports,payments,defects,addDefect}:{complex?:Row;reports:Row[];payments:Row[];defects:Row[];addDefect:(text:string)=>void}){
 const [text,setText]=useState(''),[on,setOn]=useState(false);
 const ready=Number(complex?.meta?.ready??100);
 function submit(e:FormEvent){e.preventDefault();if(text.trim().length<3)return;addDefect(text.trim());setText('')}
 return <>
 <section className="soft op"><div className="line"><HardHat/><h2>Будівництво</h2></div><p>Готовність вашої секції: <strong>{ready}%</strong></p><progress value={ready} max={100} aria-label="Готовність секції"/>
 {reports.filter(r=>r.status==='Опубліковано').length?<ol className="history">{reports.filter(r=>r.status==='Опубліковано').map(r=><li key={r.id}><div className="photo" aria-hidden/><strong>{r.name}</strong><span>{r.detail}</span><small>{stamp(r.createdAt)} · Київ</small></li>)}</ol>:<p>Фотозвіти з’являться, щойно забудовник їх опублікує.</p>}</section>
 {payments.length>0&&<section className="soft op"><h2>Графік платежів</h2><ul className="plain">{payments.map(p=><li key={p.id}><span>{p.name}<small>{p.detail}</small></span><span className={'status'+(p.status==='Сплачено'?'':' warn')}>{p.status}</span></li>)}</ul></section>}
 <section className="soft op"><div className="line"><ShieldCheck/><h2>Приймання квартири</h2></div>
 {!on?<><p>На огляді покупець фіксує дефекти, і кожен стає гарантійним зверненням у забудовника.</p><div className="actions"><button className="secondary" onClick={()=>setOn(true)}>Спробувати приймання (демо)</button></div></>:
 <><form className="inline" onSubmit={submit}><input value={text} onChange={e=>setText(e.target.value)} maxLength={140} placeholder="Наприклад, подряпина на склопакеті" aria-label="Опис дефекту"/><button className="primary">Додати дефект</button></form>
 {defects.length>0&&<ul className="plain">{defects.map(d=><li key={d.id}><span>{d.name}</span><span className="status">{d.status}</span></li>)}</ul>}</>}</section></>;
}

/** Оренда паркомісця сусіду: місце виставляється, після оренди охорона отримує номер авто орендаря. */
export function ParkingShare({spot,offer,rent}:{spot?:Row;offer:()=>void;rent:()=>void}){
 if(!spot)return null;
 return <section className="soft op"><div className="line"><SquareParking/><h2>Моє місце {spot.name}</h2></div>
 {spot.status==='В оренді'?<p>Місце орендує сусід: <strong>{spot.meta?.renter}</strong> до {spot.meta?.till}. Охорона й камера на в’їзді вже знають номер.</p>:
  spot.status==='Пропонується в оренду'?<><p>Місце виставлено для сусідів по ЖК: 150 грн/доба до неділі.</p><div className="actions"><button className="secondary" onClick={rent}>Сусід орендував (демо)</button></div></>:
  <><p>Їдете на кілька днів? Здайте місце сусідам по ЖК, охорона знатиме, хто паркується.</p><div className="actions"><button className="primary" onClick={offer}>Здати місце до неділі</button></div></>}</section>;
}

export function Stars({rate}:{rate:(n:number)=>void}){
 return <span className="stars" aria-label="Оцінка роботи">{[1,2,3,4,5].map(n=><button key={n} className="icon-button" aria-label={'Оцінка '+n} onClick={()=>rate(n)}><Star size={16}/></button>)}</span>;
}
