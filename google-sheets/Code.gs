// Existing Script Properties: SPREADSHEET_ID, WEBHOOK_SECRET (32+ characters).
const TZ='Europe/Kyiv';
const HEADERS=['ID','Номер авто','Тип','Черга','Адреса','Квартира','Паркомісце','Мешканець','Телефон мешканця','Телефон водія','Дійсна з','Дійсна до','Скасовано','Статус'];
const VIEW_HEADERS=['Дата перепустки'].concat(HEADERS);
const MONTHS=['Січень','Лютий','Березень','Квітень','Травень','Червень','Липень','Серпень','Вересень','Жовтень','Листопад','Грудень'];
const MARKER='crystal-avenue-calendar-v2';
function output(ok,error){return ContentService.createTextOutput(JSON.stringify({ok:ok,error:error||undefined})).setMimeType(ContentService.MimeType.JSON);}
function safe(v){return typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:(v==null?'':v);}
function dayKey(d){return Utilities.formatDate(d,TZ,'yyyy-MM-dd');}
function nextDay(s){const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);}
function displayDay(s){return s.slice(8,10)+'.'+s.slice(5,7)+'.'+s.slice(0,4);}
function archiveName(s){return 'Архів — '+MONTHS[Number(s.slice(5,7))-1]+' '+s.slice(0,4);}
function spreadsheet(){const id=PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');if(!id)throw Error('SPREADSHEET_ID missing');const ss=SpreadsheetApp.openById(id);ss.setSpreadsheetTimeZone(TZ);return ss;}
function styleHeader(sh,headers){sh.getRange(1,1,1,headers.length).setValues([headers]).setBackground('#183e34').setFontColor('#ffffff').setFontWeight('bold').setWrap(true);sh.setFrozenRows(1);}
function master(ss){const sh=ss.getSheetByName('Перепустки')||ss.insertSheet('Перепустки');if(sh.getLastRow()===0)styleHeader(sh,HEADERS);if(sh.getRange(1,1).getValue()!=='ID')throw Error('Unexpected master header');return sh;}
function rowsOf(sh){return sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,13).getValues():[];}
function formula(row,offset){const a=offset?'L':'K',b=offset?'M':'L',c=offset?'N':'M';return '=IF('+c+row+'<>"";"Скасовано";IF('+b+row+'<=NOW();"Завершено";IF('+a+row+'>NOW();"Очікує";"Активна")))';}
function upsert(sh,passes){
 const addresses=['','Оксамитова 9-А','Оксамитова 11-А','Кришталева 1-А','Кришталева 1','Кришталева 1-Б'];
 const ids=new Map(rowsOf(sh).map((r,i)=>[String(r[0]),i+2]));
 for(const p of passes){
  if(!/^[0-9a-f-]{36}$/i.test(p.id))throw Error('Invalid ID');
  const start=new Date(p.valid_from),end=new Date(p.valid_until);
  if(!isFinite(+start)||!isFinite(+end)||end<=start)throw Error('Invalid validity');
  const row=ids.get(p.id)||sh.getLastRow()+1;ids.set(p.id,row);
  if(row>sh.getMaxRows())sh.insertRowsAfter(sh.getMaxRows(),100);
  const v=[p.id,p.plate,p.kind==='guest'?'Гість':'Доставка',p.phase,addresses[p.phase],p.apartment,p.parking_space,p.resident_name,p.resident_phone,p.driver_phone,start,end,p.cancelled_at?new Date(p.cancelled_at):''].map(safe);
  sh.getRange(row,1,1,13).setValues([v]);sh.getRange(row,11,1,3).setNumberFormat('dd.MM.yyyy HH:mm');
  sh.getRange(row,14).setFormula(formula(row,0));
 }
}
function managed(sh){return sh.getDeveloperMetadata().some(m=>m.getKey()===MARKER);}
function view(ss,name){
 let sh=ss.getSheetByName(name);
 if(sh&&!managed(sh))throw Error('Existing unrelated tab: '+name);
 if(!sh){sh=ss.insertSheet(name);sh.addDeveloperMetadata(MARKER,'1');}
 return sh;
}
function writeView(ss,name,rows,archive,today){
 const sh=view(ss,name), old=sh.getLastRow();
 const filter=sh.getFilter();if(filter)filter.remove();
 // Clear prior row grouping before rebuilding the managed view.
 if(old>1)sh.getRange(2,1,old-1,1).shiftRowGroupDepth(-8);
 if(old>1)sh.getRange(2,1,old-1,15).clearContent();
 styleHeader(sh,VIEW_HEADERS);
 rows.sort((a,b)=>String(a[0]).split('.').reverse().join('-').localeCompare(String(b[0]).split('.').reverse().join('-'))||(+a[11] - +b[11])||String(a[2]).localeCompare(String(b[2])));
 if(rows.length+1>sh.getMaxRows())sh.insertRowsAfter(sh.getMaxRows(),rows.length+1-sh.getMaxRows());
 if(rows.length){
  // Text escaping also applies when copying stored values from master.
  sh.getRange(2,1,rows.length,14).setValues(rows.map(r=>r.map(safe)));
  sh.getRange(2,12,rows.length,3).setNumberFormat('dd.MM.yyyy HH:mm');
  sh.getRange(2,15,rows.length,1).setFormulas(rows.map((_,i)=>[formula(i+2,1)]));
  sh.getRange(1,1,rows.length+1,15).createFilter();
  if(archive){let i=0;while(i<rows.length){let j=i+1;while(j<rows.length&&rows[j][0]===rows[i][0])j++;if(j-i>1)sh.getRange(i+2,1,j-i,1).shiftRowGroupDepth(1);i=j;}}
 }
 sh.setFrozenColumns(3);
 sh.setColumnWidth(1,108);sh.setColumnWidth(2,90);sh.hideColumns(2);
 sh.setColumnWidth(3,120);sh.setColumnWidth(9,180);
 sh.setColumnWidths(10,2,145);sh.setColumnWidths(12,3,145);sh.setColumnWidth(15,120);
 sh.setTabColor(archive?'#94a3b8':name===displayDay(today)?'#16a34a':'#3b82f6');
 const statusRange=sh.getRange(2,15,Math.max(1,sh.getMaxRows()-1),1);
 sh.setConditionalFormatRules([['Активна','#dcfce7','#166534'],['Очікує','#dbeafe','#1d4ed8'],['Скасовано','#fee2e2','#991b1b'],['Завершено','#f1f5f9','#475569']].map(([label,bg,fg])=>SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(label).setBackground(bg).setFontColor(fg).setRanges([statusRange]).build()));
 return sh;
}
function rebuildCalendar(ss,sh){
 const count=sh.getLastRow()-1;if(count>0)sh.getRange(2,14,count,1).setFormulas(Array.from({length:count},(_,i)=>[formula(i+2,0)]));
 const today=dayKey(new Date()),month=today.slice(0,7),groups=new Map();
 groups.set(displayDay(today),[]);groups.set(displayDay(nextDay(today)),[]);
 for(const r of rowsOf(sh)){
  if(!r[0])continue;
  const start=r[10] instanceof Date?r[10]:new Date(r[10]),end=r[11] instanceof Date?r[11]:new Date(r[11]);
  if(!isFinite(+start)||!isFinite(+end)||end<=start)throw Error('Invalid master dates');
  const first=dayKey(start),last=dayKey(new Date(+end-1));
  let d=first,n=0;while(d<=last){if(++n>32)throw Error('Unexpected pass duration');const name=d.slice(0,7)<month?archiveName(d):displayDay(d);if(!groups.has(name))groups.set(name,[]);groups.get(name).push([displayDay(d)].concat(r));d=nextDay(d);}
 }
 const entries=Array.from(groups.entries());
 // Archive destinations must be written successfully before obsolete daily views are removed.
 entries.sort((a,b)=>Number(!a[0].startsWith('Архів — '))-Number(!b[0].startsWith('Архів — ')));
 for(const [name,rows] of entries)writeView(ss,name,rows,name.startsWith('Архів — '),today);
 SpreadsheetApp.flush();
 for(const tab of ss.getSheets()){
  const name=tab.getName();
  if(managed(tab)&&!groups.has(name)&&/^\d{2}\.\d{2}\.\d{4}$/.test(name)){const d=name.split('.').reverse().join('-');if(d.slice(0,7)<month)ss.deleteSheet(tab);}
 }
 const todaySheet=ss.getSheetByName(displayDay(today));ss.setActiveSheet(todaySheet);ss.moveActiveSheet(1);
 ss.setRecalculationInterval(SpreadsheetApp.RecalculationInterval.MINUTE);
 SpreadsheetApp.flush();
}
function doPost(e){
 const props=PropertiesService.getScriptProperties(),secret=props.getProperty('WEBHOOK_SECRET');let lock;
 try{
  const b=JSON.parse(e.postData.contents);
  if(!secret||secret.length<32||b.secret!==secret||!Array.isArray(b.passes)||b.passes.length>100)return output(false,'unauthorized_or_invalid');
  lock=LockService.getScriptLock();lock.waitLock(20000);
  const ss=spreadsheet(),sh=master(ss);upsert(sh,b.passes);
  rebuildCalendar(ss,sh);return output(true);
 }catch(err){console.error('Crystal sync: '+err.message);return output(false,'calendar_sync_failed');}
 finally{if(lock&&lock.hasLock())lock.releaseLock();}
}
// Run once manually after saving; builds existing records and installs daily rollover.
function setupCalendar(){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{const ss=spreadsheet();rebuildCalendar(ss,master(ss));
  if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='dailyCalendarRollover')){
   ScriptApp.newTrigger('dailyCalendarRollover').timeBased().everyDays(1).atHour(0).inTimezone(TZ).create();
  }
 }finally{lock.releaseLock();}
}
function dailyCalendarRollover(){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{const ss=spreadsheet();rebuildCalendar(ss,master(ss));}finally{lock.releaseLock();}
}
