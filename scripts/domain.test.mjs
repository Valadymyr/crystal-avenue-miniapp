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
const {makeRow,upsert,passCode,validatePass,normalizedPlate,mockApi}=require('../src/repository.ts');
const {initialData}=require('../src/seed.ts');
const {nav}=require('../src/catalog.ts');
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
 assert.equal(nav.resident.length,15);assert.ok(nav.admin.includes('events'));assert.ok(nav.guard.includes('gate'));
 for(const views of Object.values(nav))assert.equal(new Set(views).size,views.length);
});
