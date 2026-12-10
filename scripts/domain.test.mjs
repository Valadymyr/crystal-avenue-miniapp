import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const require=createRequire(import.meta.url);
require.extensions['.ts']=(module,file)=>{
 const output=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 module._compile(output,file);
};
const {makeRow,upsert,passCode,validatePass,normalizedPlate,mockApi,migrate}=require('../src/repository.ts');
const {initialData}=require('../src/seed.ts');
const {nav,roles}=require('../src/catalog.ts');
const {access,basIp,anpr}=require('../src/adapters.ts');
const pass=()=>makeRow({name:'QA Demo',detail:'Тест',status:'Активна',complexId:'crystal',expiresAt:new Date(Date.now()+60000).toISOString()});
test('перепустка дійсна, використана, прострочена або скасована',()=>{
 const r=pass(),code=passCode(r);
 assert.equal(validatePass(code,[r]).match.id,r.id);
 assert.equal(validatePass(code,[]).match,undefined);
 assert.equal(validatePass(code,[{...r,status:'Використана'}]).match,undefined);
 assert.equal(validatePass(code,[{...r,status:'Скасована'}]).match,undefined);
 assert.equal(validatePass(code,[r],Date.now()+120000).match,undefined);
});
test('оновлення заявки додає історію та не дублює запис',()=>{
 const original=initialData(),r=original.tickets[0];
 const updated=upsert(original,'tickets',{...r,status:'Виконана'});
 assert.equal(updated.tickets.length,original.tickets.length);
 assert.equal(updated.tickets[0].history.at(-1).text,'Статус: Виконана');
 assert.equal(original.tickets[0].status,'У роботі');
});
test('Mock API повертає збережені дані після повторного завантаження',async()=>{
 const m=new Map();
 Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)},configurable:true});
 const r=pass(); const changed=upsert(await mockApi.load(),'passes',r);
 await mockApi.save(changed);
 assert.equal((await mockApi.load()).passes[0].id,r.id);
});
test('симулятори не повертають команд реального доступу',async()=>{
 const results=await Promise.all([access.simulateOpening('Лобі'),basIp.incoming(),anpr.recognize('de 2024 mo')]);
 assert.ok(results.every(r=>r.mode==='simulation'));
 assert.equal(results[2].plate,'DE 2024 MO');
 assert.equal(normalizedPlate('АВ 0123 СХ'),'AB0123CX');
});
test('навігація містить окремі розділи для всіх ролей',()=>{
 assert.equal(nav.resident.length,15);assert.ok(nav.resident.includes('apartment'));assert.ok(nav.admin.includes('events'));assert.ok(nav.guard.includes('gate'));
 for(const views of Object.values(nav))assert.equal(new Set(views).size,views.length);
});
test('міграція зберігає старі дані й додає Щасливий Grand, світло та нові колекції',()=>{
 const old=initialData();const custom=makeRow({name:'Моя стара заявка',detail:'з попередньої версії',status:'Нова',complexId:'crystal'});
 const stored={...old,tickets:[custom],complexes:old.complexes.filter(c=>c.id!=='grand')};
 delete stored.power;delete stored.warranty;delete stored.reports;
 const m=migrate(JSON.parse(JSON.stringify(stored)));
 assert.ok(m.tickets.some(t=>t.id===custom.id));
 assert.ok(m.complexes.some(c=>c.id==='grand'));
 assert.equal(m.power.crystal.off,false);
 assert.ok(Array.isArray(m.warranty)&&m.reports.some(r=>r.complexId==='grand'));
 assert.equal(migrate(m).complexes.filter(c=>c.id==='grand').length,1);
 const ids=m.reports.map(r=>r.id);assert.equal(new Set(ids).size,ids.length);
});
test('реальні параметри ЖК і роль забудовника',()=>{
 const d=initialData();
 assert.equal(d.complexes.find(c=>c.id==='crystal').meta.units,'919');
 assert.equal(d.complexes.find(c=>c.id==='grand').meta.units,'527');
 assert.equal(roles.developer,'Забудовник');assert.ok(nav.developer.includes('portfolio'));assert.ok(nav.guard.includes('wicket'));
});
test('QR на хвіртці пропускає один раз',()=>{
 const r=pass(),code=passCode(r);
 assert.ok(validatePass(code,[r]).match);
 assert.equal(validatePass(code,[{...r,status:'Використана'}]).message,'Перепустка неактивна: використана.');
});
const M=require('../src/members.ts');
test('мешканці: один власник на квартиру, строки, реєстр покупців',()=>{
 const d=initialData(),ms=d.members.filter(r=>r.complexId==='crystal');
 for(const u of ['112','203','45'])assert.equal(ms.filter(m=>M.unitOf(m)===u&&M.roleOf(m)==='owner'&&m.status===M.STATUS.active).length,1);
 assert.ok(ms.filter(m=>M.unitOf(m)==='112').length>=4,'у квартири багато мешканців');
 const tenant=ms.find(m=>m.id==='m-203-t');assert.equal(M.effective(tenant),M.STATUS.ended,'прострочений орендар завершений');
 const nanny=ms.find(m=>m.id==='m-112-s');assert.equal(M.effective(nanny),M.STATUS.active);
 assert.ok(M.ownerConflict(ms,ms.find(m=>m.id==='m-45-dup')),'другий власник = конфлікт');
 assert.ok(!M.ownerConflict(ms,ms.find(m=>m.id==='m-204-owner')));
 assert.ok(M.buyerMatch('31','+380 50 123 45 67'));assert.equal(M.buyerMatch('31','+380501111111'),undefined);
 assert.deepEqual(M.DEFAULT_PERMS.trusted,['keys']);assert.ok(!M.DEFAULT_PERMS.tenant.includes('vote'),'голос лише у власника');
});
test('міграція додає мешканців квартир і квартиру 204 до старих даних',()=>{
 const old=initialData();delete old.members;old.units=old.units.filter(u=>!u.name.includes('204'));
 const m=migrate(JSON.parse(JSON.stringify(old)));
 assert.ok(m.members.length>5);assert.ok(m.units.some(u=>u.name==='Квартира 204'));
 const again=migrate(JSON.parse(JSON.stringify(m)));assert.equal(again.units.length,m.units.length);
});
test('історія змін мешканця',()=>{
 const d=initialData(),r=d.members.find(x=>x.id==='m-112-m');
 const n=upsert(d,'members',{...r,status:'Підтверджено'});
 assert.equal(n.members.find(x=>x.id===r.id).history.at(-1).text,'Статус: Підтверджено');
});
