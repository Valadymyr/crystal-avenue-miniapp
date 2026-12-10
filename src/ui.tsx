'use client';
import {useEffect,useRef,type ReactNode} from 'react';
import {Building2,X,Plus,Search,Pencil,Trash2} from 'lucide-react';
import {Building,Users,ShieldCheck,KeyRound,CarFront,QrCode,Wrench,Wallet,Gauge,Bell,FolderClosed,ShoppingBag,House,Vote,Cpu,ScrollText,ListChecks,Siren,Settings,SquareParking,LayoutDashboard,Video,Sparkles,ChartNoAxesCombined,DoorOpen,ScanLine,HardHat,Zap} from 'lucide-react';
const icons={Building2,Building,Users,ShieldCheck,KeyRound,CarFront,QrCode,Wrench,Wallet,Gauge,Bell,FolderClosed,ShoppingBag,House,Vote,Cpu,ScrollText,ListChecks,Siren,Settings,SquareParking,LayoutDashboard,Video,Sparkles,ChartNoAxesCombined,DoorOpen,ScanLine,HardHat,Zap};
import type {LucideIcon} from 'lucide-react';
import {collections,special,type View,type Collection,type Row} from './catalog';
export const titleOf=(v:View)=>v in collections?collections[v as Collection][0]:special[v as keyof typeof special][0];
export function Icon({v,size=20}:{v:View;size?:number}){
 const name=v in collections?collections[v as Collection][1]:special[v as keyof typeof special][1];
 const C=(icons as unknown as Record<string,LucideIcon>)[name]||Building2; return <C size={size} aria-hidden/>;
}
export const stamp=(s:string)=>new Intl.DateTimeFormat('uk-UA',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Kyiv'}).format(new Date(s));
export const money=(n:number)=>new Intl.NumberFormat('uk-UA',{style:'currency',currency:'UAH',maximumFractionDigits:2}).format(n);
export function Modal({title,children,close}:{title:string;children:ReactNode;close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current;d?.showModal();return ()=>d?.close()},[]);
 return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}><div className="dialog-inner"><header><h2 id="dialog-title">{title}</h2><button type="button" className="icon-button" aria-label="Закрити" onClick={close}><X size={20}/></button></header>{children}</div></dialog>;
}
export function Records({k,rows,query,setQuery,add,edit,remove,actions}:{k:Collection;rows:Row[];query:string;setQuery:(v:string)=>void;add?:()=>void;edit?:(r:Row)=>void;remove?:(r:Row)=>void;actions?:(r:Row)=>ReactNode}){
 const shown=rows.filter(r=>[r.name,r.detail,r.status].join(' ').toLocaleLowerCase('uk').includes(query.trim().toLocaleLowerCase('uk')));
 return <><div className="toolbar"><label className="search"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Пошук записів" aria-label="Пошук записів"/></label>{add&&<button className="primary" onClick={add}><Plus size={18}/> Додати запис</button>}</div>
 <div className="records">{shown.map(r=><article className="record light" key={r.id}><div className="record-icon"><Icon v={k}/></div><div className="min-w-0 flex-1"><div className="record-top"><h3>{r.name}</h3><span className="status">{r.status}</span></div><p>{k==='bills'?money(Number(r.detail.replace(',','.'))):r.detail}</p>{r.expiresAt&&<small>Діє до {stamp(r.expiresAt)} · Київ</small>}<div className="record-actions">{actions?.(r)}{edit&&<button className="icon-button" onClick={()=>edit(r)} aria-label={'Редагувати '+r.name}><Pencil size={16}/></button>}{remove&&<button className="icon-button danger" onClick={()=>remove(r)} aria-label={'Видалити '+r.name}><Trash2 size={16}/></button>}</div></div></article>)}
 {!shown.length&&<div className="soft empty"><h3>{query?'Нічого не знайдено':'Записів поки немає'}</h3><p>{query?'Змініть пошуковий запит.':add?'Скористайтеся кнопкою «Додати запис».':'Тут відображатимуться записи цього ЖК.'}</p></div>}</div></>;
}
