const enc=new TextEncoder();
const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
async function hmac(key:Uint8Array,data:string){return new Uint8Array(await crypto.subtle.sign("HMAC",await crypto.subtle.importKey("raw",key,{name:"HMAC",hash:"SHA-256"},false,["sign"]),enc.encode(data)));}
async function identity(raw:string,token:string){
 if(typeof raw!=="string"||raw.length>16000)return null;
 const p=new URLSearchParams(raw), hash=p.get("hash"); if(!hash||!/^[a-f0-9]{64}$/.test(hash)||new Set(p.keys()).size!==Array.from(p.keys()).length)return null;
 p.delete("hash"); const age=Date.now()/1000-Number(p.get("auth_date")); if(!p.get("auth_date")||!Number.isFinite(age)||age>3600||age< -60)return null;
 const check=Array.from(p.entries()).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+"="+v).join("\n");
 const expected=await hmac(await hmac(enc.encode("WebAppData"),token),check); let diff=0; for(let i=0;i<32;i++)diff|=expected[i]^parseInt(hash.slice(i*2,i*2+2),16); if(diff)return null;
 try{const u=JSON.parse(p.get("user")||"null");return Number.isSafeInteger(u?.id)&&u.id>0?u:null;}catch{return null;}
}
async function db(path:string,method="GET",body?:unknown){
 const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,url=Deno.env.get("SUPABASE_URL")!;
 const r=await fetch(url+"/rest/v1/"+path,{method,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=representation,resolution=merge-duplicates"},body:body===undefined?undefined:JSON.stringify(body)});
 if(!r.ok)throw new Error("database");return await r.json();
}
const clean=(v:unknown,max:number)=>typeof v==="string"?v.trim().slice(0,max):"";
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});if(req.method!=="POST")return reply({error:"method"},405);
 try{
 const token=Deno.env.get("TELEGRAM_BOT_TOKEN_Cristal");if(!token)return reply({error:"configuration"},503);
 const b=await req.json();const u=await identity(b.initData,token);if(!u)return reply({error:"invalid_telegram_auth"},401);
 const [cfg]=await db("complex_settings?id=eq.crystal-avenue-test&select=telegram_chat_id,verification_method");
 if(!cfg?.telegram_chat_id||cfg.verification_method!=="telegram_group")return reply({error:"verification_unavailable"},503);
 const tg=await fetch("https://api.telegram.org/bot"+token+"/getChatMember",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:cfg.telegram_chat_id,user_id:u.id})});
 const member=await tg.json();if(!member.ok)return reply({error:"telegram_unavailable"},503);
 if(!["creator","administrator","member"].includes(member.result.status)&&!(member.result.status==="restricted"&&member.result.is_member))return reply({error:"not_group_member"},403);
 const [profile]=await db("residents?telegram_id=eq."+u.id+"&select=*");
 if(b.action==="verify"||b.action==="profile")return reply({verified:true,profile:profile??null,name:[u.first_name,u.last_name].filter(Boolean).join(" ")});
 if(b.action==="register"){
 const p=b.profile??{},name=clean(p.full_name,150),phone=clean(p.phone,16),phase=Number(p.phase),apartment=clean(p.apartment,30);
 if(name.length<2||!/^\+[0-9]{9,15}$/.test(phone)||!Number.isInteger(phase)||phase<1||phase>5||!apartment)return reply({error:"invalid_profile"},400);
 const [saved]=await db("residents?on_conflict=telegram_id","POST",{telegram_id:u.id,full_name:name,phone,phase,apartment,parking_space:clean(p.parking_space,30)||null,verification_method:"telegram_group",verified_at:new Date().toISOString()});return reply({profile:saved});
 }
 if(!profile)return reply({error:"registration_required"},403);
 if(b.action==="my_passes")return reply({passes:await db("passes?resident_id=eq."+profile.id+"&order=created_at.desc&limit=100")});
 if(b.action==="create_pass"){
 const p=b.pass??{},plate=clean(p.plate,20).toUpperCase().replace(/\s/g,""),from=Date.parse(p.valid_from),until=Date.parse(p.valid_until),driver=clean(p.driver_phone,16);
 if(!/^[\p{L}0-9-]{2,20}$/u.test(plate)||!["guest","delivery"].includes(p.kind)||!Number.isFinite(from)||!Number.isFinite(until)||until<=Math.max(from,Date.now())||from<Date.now()-86400000||from>Date.now()+30*86400000||until-from>86400000||(driver&&!/^\+[0-9]{9,15}$/.test(driver)))return reply({error:"invalid_pass"},400);
 const [pass]=await db("passes","POST",{resident_id:profile.id,plate,kind:p.kind,valid_from:new Date(from).toISOString(),valid_until:new Date(until).toISOString(),resident_name:profile.full_name,resident_phone:profile.phone,phase:profile.phase,apartment:profile.apartment,parking_space:profile.parking_space,driver_phone:driver||null});return reply({pass,sheet_synced:false},201);
 }
 if(b.action==="cancel_pass"){
 if(typeof b.id!=="string"||!/^[0-9a-f-]{36}$/i.test(b.id))return reply({error:"invalid_id"},400);
 const rows=await db("passes?id=eq."+b.id+"&resident_id=eq."+profile.id+"&cancelled_at=is.null","PATCH",{cancelled_at:new Date().toISOString(),sheet_synced_at:null});return rows.length?reply({pass:rows[0]}):reply({error:"not_found"},404);
 }
 return reply({error:"unknown_action"},400);
 }catch{return reply({error:"server_error"},500);}
});