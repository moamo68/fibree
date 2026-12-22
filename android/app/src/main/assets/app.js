"use strict";
const M=window.Fayan,$=id=>document.getElementById(id);
const money=c=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(c/100);
const num=n=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2}).format(n);
const fmt=s=>new Date(s+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"numeric"});
const dateNow=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const key="fayan.terrain.v1", profileKey="fayan.terrain.profile";
let data={version:1,profiles:{m:M.blank(),a:M.blank()}},person="m",month=dateNow().slice(0,7),page="dashboard",jobId=null,tripId=null,timer;
function toast(message){$("toast").textContent=message;$("toast").hidden=false;clearTimeout(timer);timer=setTimeout(()=>$("toast").hidden=true,3500)}
try{const raw=localStorage.getItem(key);if(raw)data=M.parseBackup(raw);person=localStorage.getItem(profileKey)==="a"?"a":"m"}catch(e){setTimeout(()=>toast("Lecture des données impossible. Restaure une sauvegarde si nécessaire."),250)}
const current=()=>data.profiles[person];
function save(next){try{localStorage.setItem(key,JSON.stringify(next));data=next;render();return true}catch(e){toast("Enregistrement impossible : "+e.message);return false}}
function change(p){return save({version:1,profiles:{...data.profiles,[person]:p}})}
function text(id,v){$(id).textContent=v}
function el(tag,cls,val){const e=document.createElement(tag);if(cls)e.className=cls;if(val!==undefined)e.textContent=val;return e}
function empty(container,msg){container.replaceChildren(el("p","empty",msg))}
function entry(main,sub,amount,extra,click){const b=el("button","entry");b.type="button";const left=el("div","entrymain");left.append(el("strong","",main),el("small","",sub));const right=el("div","amount",amount);if(extra)right.append(el("small","",extra));b.append(left,right);b.addEventListener("click",click);return b}
function orderJobs(a,b){return (b.date+"T"+b.time).localeCompare(a.date+"T"+a.time)}
function jobEntry(r){return entry(r.label+(r.detail?" ("+r.detail+")":""),fmt(r.date)+(r.time?" · "+r.time:"")+(r.city?" · "+r.city:"")+" · "+M.categories[r.category],money(r.cents*r.qty),r.qty+" × "+money(r.cents),()=>openJob(r))}
function render(){
  const p=current(),t=M.totals(p,month);
  text("profile",person==="m"?"M · Mohamed":"A · Anaïs");
  text("revenue",money(t.revenue));text("count",t.count+" intervention"+(t.count!==1?"s":""));text("net",money(t.net));text("km",num(t.km)+" km");text("fuel",money(t.fuel));text("tolls",money(t.tolls));text("road",money(t.fuel+t.tolls));
  text("jobsMonth",new Date(month+"-01T12:00:00").toLocaleDateString("fr-FR",{month:"long",year:"numeric"})+" · "+t.count+" intervention"+(t.count!==1?"s":"")+" · "+money(t.revenue));
  const jobs=p.rows.filter(r=>r.date.startsWith(month)).sort(orderJobs);
  for(const [id,rows] of [["jobList",jobs],["recent",jobs.slice(0,3)]]){const c=$(id);if(!rows.length)empty(c,"Aucune intervention pour cette période.");else c.replaceChildren(...rows.map(jobEntry))}
  const trips=p.trips.filter(t=>t.date.startsWith(month)).sort((a,b)=>b.date.localeCompare(a.date));if(!trips.length)empty($("tripList"),"Aucun trajet pour cette période.");else $("tripList").replaceChildren(...trips.map(t=>{const c=M.consumption(p.weeks,t.date),f=M.fuelCents(t,p.weeks);return entry(fmt(t.date)+" · "+num(t.km)+" km",num(c.value)+" L/100 km"+(c.actual?"":" (provisoire)")+" · Péages "+money(t.tolls),money(f+t.tolls),"Frais de route",()=>openTrip(t))}));
  const weeks=Object.keys(p.weeks).sort().reverse();$("weekHistory").replaceChildren();if(!weeks.length)$("weekHistory").append(el("p","subtle","Aucun relevé confirmé. Valeur provisoire : 13 L/100 km."));for(const w of weeks.slice(0,12)){const past=weeks.find(k=>k<w),diff=past?p.weeks[w]-p.weeks[past]:0,delta=past?(Math.abs(diff)<0.00001?"stable":(diff>0?"↑ +":"↓ ")+num(diff)+" L/100"):"Premier relevé";const l=el("div","line");l.append(el("span","",fmt(w)+" · "+delta),el("b","",num(p.weeks[w])+" L/100"));$("weekHistory").append(l)}updateWeek(false);
}
function show(next){if(!["dashboard","jobs","travel","settings"].includes(next))return;page=next;document.querySelectorAll(".page").forEach(s=>s.classList.toggle("hidden",s.id!==next));document.querySelectorAll(".nav button").forEach(b=>{b.classList.toggle("active",b.dataset.page===next);b.setAttribute("aria-current",b.dataset.page===next?"page":"false")});window.scrollTo(0,0)}
document.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>show(b.dataset.page));
window.goBack=()=>{const d=document.querySelector("dialog[open]");if(d)d.close();else show("dashboard")};
function selectPerson(p){person=p;try{localStorage.setItem(profileKey,p)}catch{}updateWeek(true);render();toast("Espace "+(p==="m"?"Mohamed":"Anaïs"))}
$("profile").onclick=()=>selectPerson(person==="m"?"a":"m");$("selectM").onclick=()=>selectPerson("m");$("selectA").onclick=()=>selectPerson("a");
$("month").value=month;$("month").onchange=()=>{if(/^\d{4}-\d{2}$/.test($("month").value)){month=$("month").value;render()}};
for(const [id,name] of Object.entries(M.categories)){const option=el("option","",name);option.value=id;$("jobCategory").append(option);const l=el("div","line");l.append(el("span","",name),el("b","",M.rates[id]===null?"Manuel":money(M.rates[id])));$("rates").append(l)}
function categoryChanged(){const rate=person==="m"?M.rates[$("jobCategory").value]:null;$("jobPrice").value=rate===null?"":(rate/100).toFixed(2);jobPreview()}
$("jobCategory").onchange=categoryChanged;
function jobPreview(){const p=Number($("jobPrice").value),q=Number($("jobQty").value);text("jobPreview",money(Math.round(p*100)*q))}
$("jobPrice").oninput=$("jobQty").oninput=jobPreview;
function defaultDate(){return dateNow().startsWith(month)?dateNow():month+"-01"}
function openJob(r){jobId=r?.id??null;text("jobTitle",r?"Modifier l'intervention":"Nouvelle intervention");$("jobDate").value=r?.date??defaultDate();$("jobTime").value=r?.time??"";$("jobCategory").value=r?.category??"aerien";$("jobLabel").value=r?.label??"";$("jobDetail").value=r?.detail??"";$("jobCity").value=r?.city??"";$("jobQty").value=r?.qty??1;if(r)$("jobPrice").value=(r.cents/100).toFixed(2);else categoryChanged();$("deleteJob").classList.toggle("hidden",!r);jobPreview();$("jobDialog").showModal()}
$("newJob").onclick=()=>openJob(null);
$("jobForm").onsubmit=e=>{e.preventDefault();try{const r=M.row({id:jobId??(Date.now()+"-"+Math.random().toString(36).slice(2)),date:$("jobDate").value,time:$("jobTime").value,category:$("jobCategory").value,label:$("jobLabel").value,detail:$("jobDetail").value,city:$("jobCity").value,qty:$("jobQty").value,cents:Math.round(M.bounded($("jobPrice").value,1000000,"Tarif")*100)});const p=current(),rows=p.rows.filter(x=>x.id!==jobId).concat(r);if(change({...p,rows})){$("jobDialog").close();month=r.date.slice(0,7);$("month").value=month;render();toast("Intervention enregistrée")}}catch(err){toast(err.message)}};
$("deleteJob").onclick=()=>{if(!jobId||!confirm("Supprimer cette intervention ?"))return;const p=current();if(change({...p,rows:p.rows.filter(r=>r.id!==jobId)})){$("jobDialog").close();toast("Intervention supprimée")}};
function openTrip(t){tripId=t?.date??null;text("tripTitle",t?"Modifier le trajet":"Nouveau trajet");$("tripDate").value=t?.date??defaultDate();$("tripKm").value=t?.km??"";const prev=current().trips.slice().sort((a,b)=>b.date.localeCompare(a.date))[0];$("tripFuel").value=t?.fuelPrice??prev?.fuelPrice??"";$("tripTolls").value=t? (t.tolls/100).toFixed(2):"0";$("deleteTrip").classList.toggle("hidden",!t);tripPreview();$("tripDialog").showModal()}
function tripFromForm(){return M.trip({date:$("tripDate").value,km:$("tripKm").value,fuelPrice:$("tripFuel").value,tolls:Math.round(M.bounded($("tripTolls").value,100000,"Péages")*100)})}
function tripPreview(){try{const t=tripFromForm(),c=M.consumption(current().weeks,t.date);text("tripPreview",money(M.fuelCents(t,current().weeks)));text("tripCons",num(c.value)+" L/100 km · "+(c.actual?"relevé confirmé":"valeur provisoire"))}catch{text("tripPreview","—");try{const c=M.consumption(current().weeks,$("tripDate").value);text("tripCons",num(c.value)+" L/100 km"+(c.actual?"":" · provisoire"))}catch{text("tripCons","")}}}
for(const id of ["tripDate","tripKm","tripFuel","tripTolls"])$(id).oninput=tripPreview;
$("newTrip").onclick=()=>openTrip(null);
$("tripForm").onsubmit=e=>{e.preventDefault();try{const t=tripFromForm(),p=current();if(t.date!==tripId&&p.trips.some(x=>x.date===t.date)&&!confirm("Un trajet existe déjà ce jour. Le remplacer ?"))return;const trips=p.trips.filter(x=>x.date!==tripId&&x.date!==t.date).concat(t);if(change({...p,trips})){$("tripDialog").close();month=t.date.slice(0,7);$("month").value=month;render();toast("Trajet enregistré")}}catch(err){toast(err.message)}};
$("deleteTrip").onclick=()=>{if(!tripId||!confirm("Supprimer ce trajet ?"))return;const p=current();if(change({...p,trips:p.trips.filter(x=>x.date!==tripId)})){$("tripDialog").close();toast("Trajet supprimé")}};
$("weekDate").value=M.monday(dateNow());
function updateWeek(fill){try{const w=M.monday($("weekDate").value),c=M.consumption(current().weeks,w);if(fill)$("weekValue").value=c.value;text("weekStatus","Du "+fmt(w)+" · "+(c.actual?"Relevé confirmé":"Valeur provisoire reconduite ou initiale")+" : "+num(c.value)+" L/100 km")}catch{text("weekStatus","Sélectionne une date valide.")}}
$("weekDate").onchange=()=>updateWeek(true);
$("weekForm").onsubmit=e=>{e.preventDefault();try{const w=M.monday($("weekDate").value),v=M.bounded($("weekValue").value,100,"Consommation");if(v<=0)throw Error("La consommation doit être positive");const p=current();if(Object.hasOwn(p.weeks,w)&&p.weeks[w]!==v&&!confirm("Modifier le relevé de cette semaine ? Les frais correspondants seront recalculés."))return;if(change({...p,weeks:{...p.weeks,[w]:v}})){$("weekDate").value=w;updateWeek(true);toast("Relevé de la semaine enregistré")}}catch(err){toast(err.message)}};
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$("export").onclick=()=>{const json=JSON.stringify(data,null,2);if(window.FayanAndroid)window.FayanAndroid.exportBackup(json);else{const a=el("a");const u=URL.createObjectURL(new Blob([json],{type:"application/json"}));a.href=u;a.download="fayan-terrain-sauvegarde.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}};
window.receiveBackup=raw=>{try{const next=M.parseBackup(raw);const count=next.profiles.m.rows.length+next.profiles.a.rows.length;if(confirm("Restaurer "+count+" interventions et les trajets ? Les données des deux espaces seront remplacées.")){if(save(next)){updateWeek(true);toast("Sauvegarde restaurée")}}}catch(e){toast("Import impossible : "+e.message)}};
$("import").onclick=()=>{if(window.FayanAndroid)window.FayanAndroid.importBackup();else $("backupFile").click()};
$("backupFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>2000000)throw Error("Fichier trop volumineux");window.receiveBackup(await f.text())}catch(err){toast(err.message)}finally{e.target.value=""}};
updateWeek(true);render();show("dashboard");
