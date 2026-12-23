"use strict";
// This publishable key is intentionally public. Access is enforced by Supabase RLS.
const FAYAN_URL="https://kmfnftgimbtfnadykiop.supabase.co";
const FAYAN_PUBLIC_KEY="sb_publishable_8cEafIFUC08y-GeWptEChA_yyEG--AU";
const FAYAN_ACCOUNT_ID="057833e8-61d4-454e-aea2-e4599d9b3c4a";
window.FayanCloud=(()=>{
 let client;
 function db(){if(!client){if(!window.supabase)throw Error("Connexion Supabase indisponible. Recharge la page.");client=window.supabase.createClient(FAYAN_URL,FAYAN_PUBLIC_KEY,{auth:{storageKey:"fayan-anais-auth-v1",detectSessionInUrl:false,persistSession:true,autoRefreshToken:true}})}return client}
 function check(error){if(error)throw Error("Supabase : "+error.message)}
 async function session(){const {data,error}=await db().auth.getSession();check(error);if(!data.session)return null;const {data:u,error:e}=await db().auth.getUser();check(e);if(u.user?.id!==FAYAN_ACCOUNT_ID)throw Error("Compte non autorisé.");return u.user}
 async function login(password){const response=await fetch(FAYAN_URL+"/functions/v1/fayan-password-login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password}),cache:"no-store"});const result=await response.json();if(!response.ok)throw Error(result.error||"Connexion impossible.");const {data,error}=await db().auth.setSession({access_token:result.access_token,refresh_token:result.refresh_token});check(error);if(data.user?.id!==FAYAN_ACCOUNT_ID){await db().auth.signOut({scope:"local"});throw Error("Compte non autorisé.")}return data.user}
 async function logout(){const {error}=await db().auth.signOut({scope:"local"});check(error)}
 async function list(){const out=[];for(let i=0;;i+=250){const {data,error}=await db().from("fayan_jobs").select("job_id,payload,archived_at").order("job_id").range(i,i+249);check(error);out.push(...data);if(data.length<250)break}return out}
 const encode=r=>({job_id:r.id,payload:r});
 async function createMany(rows){if(!rows.length)return;for(let i=0;i<rows.length;i+=100){const {error}=await db().from("fayan_jobs").upsert(rows.slice(i,i+100).map(encode),{onConflict:"user_id,job_id",ignoreDuplicates:true});check(error)}}
 async function put(row,existing){const query=existing?db().from("fayan_jobs").update({payload:row}).eq("job_id",row.id).is("archived_at",null):db().from("fayan_jobs").insert(encode(row));const {data,error}=await query.select("job_id").single();check(error);if(data?.job_id!==row.id)throw Error("Enregistrement non confirmé. Actualise la liste.")}
 async function archive(id,restore){const {data,error}=await db().from("fayan_jobs").update({archived_at:restore?null:new Date().toISOString()}).eq("job_id",id).select("job_id").single();check(error);if(data?.job_id!==id)throw Error("Modification non confirmée.")}
 async function listTravel(){const out=[];for(let i=0;;i+=250){const {data,error}=await db().from("fayan_daily_travel").select("work_date,distance_m,consumption_l100,fuel_price_cents,departure,method,route_signature").order("work_date").range(i,i+249);check(error);out.push(...data);if(data.length<250)break}return out}
 async function putTravel(row){const {data,error}=await db().from("fayan_daily_travel").upsert({...row,user_id:FAYAN_ACCOUNT_ID},{onConflict:"user_id,work_date"}).select("work_date").single();check(error);if(data?.work_date!==row.work_date)throw Error("Frais non confirmés. Actualise les interventions.")}
 async function listRates(){const out=[];for(let i=0;;i+=250){const {data,error}=await db().from("fayan_travel_settings").select("id,effective_date,created_at,consumption_l100,fuel_price_cents").order("effective_date",{ascending:false}).order("created_at",{ascending:false}).order("id",{ascending:false}).range(i,i+249);check(error);out.push(...data);if(data.length<250)break}return out}
 async function addRate(row){const {data,error}=await db().from("fayan_travel_settings").insert(row).select("id").single();check(error);if(!data?.id)throw Error("Réglage non confirmé. Actualise les données.")}
 async function listBpu(){const {data,error}=await db().from("fayan_bpu_settings").select("code,cents");check(error);return data}
 async function putBpu(code,cents){const {data,error}=await db().from("fayan_bpu_settings").upsert({user_id:FAYAN_ACCOUNT_ID,code,cents},{onConflict:"user_id,code"}).select("code").single();check(error);if(data?.code!==code)throw Error("Tarif non confirmé. Actualise les données.")}
 function onLogout(callback){return db().auth.onAuthStateChange(event=>{if(event==="SIGNED_OUT")callback()})}
 return {session,login,logout,list,createMany,put,archive,listTravel,putTravel,listRates,addRate,listBpu,putBpu,onLogout};
})();

