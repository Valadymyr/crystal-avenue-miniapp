// Script properties: SPREADSHEET_ID, WEBHOOK_SECRET (random 32+ characters).
const HEADERS = ['ID','Номер авто','Тип','Черга','Адреса','Квартира','Паркомісце','Мешканець','Телефон мешканця','Телефон водія','Дійсна з','Дійсна до','Скасовано','Статус'];
function output(ok){return ContentService.createTextOutput(JSON.stringify({ok:ok})).setMimeType(ContentService.MimeType.JSON);}
function safe(v){return typeof v==='string' && /^[=+\-@\t\r]/.test(v) ? "'"+v : (v==null?'':v);}
function doPost(e){
 const props=PropertiesService.getScriptProperties();
 const secret=props.getProperty('WEBHOOK_SECRET');
 let lock;
 try{
 const b=JSON.parse(e.postData.contents);
 if(!secret || secret.length<32 || b.secret!==secret || !Array.isArray(b.passes) || b.passes.length>100)return output(false);
 lock=LockService.getScriptLock();lock.waitLock(20000);
 const ss=SpreadsheetApp.openById(props.getProperty('SPREADSHEET_ID'));
 ss.setSpreadsheetTimeZone('Europe/Kyiv');
 const sh=ss.getSheetByName('Перепустки')||ss.insertSheet('Перепустки');
 if(sh.getLastRow()===0){sh.getRange(1,1,1,HEADERS.length).setValues([HEADERS]);sh.setFrozenRows(1);sh.getRange(1,1,1,HEADERS.length).setBackground('#183e34').setFontColor('#ffffff').setFontWeight('bold');}
 const rows=sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,1).getValues():[];
 const ids=new Map(rows.map((r,i)=>[String(r[0]),i+2]));
 const addresses=['','Оксамитова 9-А','Оксамитова 11-А','Кришталева 1-А','Кришталева 1','Кришталева 1-Б'];
 for(const p of b.passes){
 if(!/^[0-9a-f-]{36}$/i.test(p.id))throw Error('invalid id');
 const row=ids.get(p.id)||sh.getLastRow()+1;ids.set(p.id,row);
 const values=[p.id,p.plate,p.kind==='guest'?'Гість':'Доставка',p.phase,addresses[p.phase],p.apartment,p.parking_space,p.resident_name,p.resident_phone,p.driver_phone,new Date(p.valid_from),new Date(p.valid_until),p.cancelled_at?new Date(p.cancelled_at):''].map(safe);
 sh.getRange(row,1,1,13).setValues([values]);sh.getRange(row,11,1,3).setNumberFormat('dd.MM.yyyy HH:mm');
 sh.getRange(row,14).setFormula('=IF(M'+row+'<>"","Скасовано",IF(L'+row+'<=NOW(),"Завершено",IF(K'+row+'>NOW(),"Очікує","Активна")))');
 }
 SpreadsheetApp.flush();return output(true);
 }catch(err){return output(false);}finally{if(lock&&lock.hasLock())lock.releaseLock();}
}