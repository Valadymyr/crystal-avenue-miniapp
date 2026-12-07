Deno.serve(async req=>{
const json=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
if(req.method!=="POST")return json({error:"method"},405);
const auth=Deno.env.get("SHEET_SYNC_TRIGGER_SECRET");
const bearer=req.headers.get("Authorization")||"";
if(!auth||bearer!=="Bearer "+auth){
if(!/^Bearer [a-f0-9]{64}$/.test(bearer))return json({error:"unauthorized"},401);
const k=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),b=Deno.env.get("SUPABASE_URL");
if(!k||!b)return json({error:"configuration"},503);
try{const check=await fetch(b+"/rest/v1/rpc/verify_crystal_sheet_cron",{method:"POST",headers:{apikey:k,Authorization:"Bearer "+k,"Content-Type":"application/json"},body:JSON.stringify({candidate:bearer.slice(7)})});if(!check.ok||await check.json()!==true)return json({error:"unauthorized"},401);}catch{return json({error:"auth_unavailable"},503);}
}
const url=Deno.env.get("GOOGLE_SHEETS_WEBHOOK_URL"),secret=Deno.env.get("GOOGLE_SHEETS_WEBHOOK_SECRET"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),base=Deno.env.get("SUPABASE_URL");
if(!url||!secret||!key||!base)return json({error:"configuration"},503);
const headers={apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=representation"};
try{
if(!url.startsWith("https://script.google.com/macros/s/"))return json({error:"invalid_webhook"},503);
const endpoint=base+"/rest/v1/passes";
const r=await fetch(endpoint+"?sheet_synced_at=is.null&order=created_at.asc&limit=50",{headers});
if(!r.ok)throw Error("db");const rows=await r.json();
if(!rows.length)return json({synced:0});
const fields=["id","plate","kind","phase","apartment","parking_space","resident_name","resident_phone","driver_phone","valid_from","valid_until","cancelled_at"];
const passes=rows.map((p:Record<string,unknown>)=>Object.fromEntries(fields.map(k=>[k,p[k]])));
const g=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({secret,passes}),signal:AbortSignal.timeout(30000)});
if(!g.ok||!(await g.json()).ok)return json({error:"sheet_rejected",pending:rows.length},502);
let synced=0;
for(const p of rows){
const filter="?id=eq."+p.id+"&sheet_synced_at=is.null&cancelled_at="+(p.cancelled_at?"eq."+encodeURIComponent(p.cancelled_at):"is.null");
const w=await fetch(endpoint+filter,{method:"PATCH",headers,body:JSON.stringify({sheet_synced_at:new Date().toISOString(),sheet_sync_attempts:p.sheet_sync_attempts+1})});
if(w.ok)synced+=(await w.json()).length;
}
return json({synced,pending:rows.length-synced});
}catch{return json({error:"sync_failed"},502);}
});