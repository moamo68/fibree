"use strict";
const M=window.Fayan,$=id=>document.getElementById(id);
const money=c=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(c/100),number=n=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2}).format(n);
const fmt=s=>new Date(s+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"numeric"});
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const C=window.FayanCloud;
let rows=[],archived=[],daily=[],rates=[],bpuOverrides={},travelDirty=false,rateDirty=false,calendarDay=today(),routeMethod="manual",routeSignature="",month=today().slice(0,7),jobId=null,timer,drafts=[],attachments=[],scanId=null,scanFile=null,scanTimer,scanBatch=null,scanReady=false,captureFuelDate=null,user=null,busy=false,epoch=0;
const text=(id,val)=>$(id).textContent=val;
function toast(message){if($("jobDialog").open){text("jobError",message);$("jobError").hidden=false;return}text("toast",message);$("toast").hidden=false;clearTimeout(timer);timer=setTimeout(()=>$("toast").hidden=true,3600)}
function setBusy(value){busy=value;for(const id of ["loginButton","newJob","saveDrafts","deleteJob","refresh","logout","calculateRoute","saveTravel","calendarMonth","departure","dailyKm","dailyCons","dailyPrice","captureFuel","saveRate","rateDate","rateCons","rateFuel"])$(id).disabled=value;const submit=$("jobForm").querySelector('[type=submit]');submit.disabled=value;document.querySelectorAll("#calendarGrid button").forEach(b=>b.disabled=value);updateDraftProgress();if(attachments.length)displayAttachments()}
async function loadJobs(){const version=epoch,[stored,storedTravel,storedRates,storedBpu]=await Promise.all([C.list(),C.listTravel(),C.listRates(),C.listBpu()]);const active=[],removed=[];for(const record of stored){const row=M.row(record.payload);if(row.id!==record.job_id)throw Error("Identifiant de dossier incohérent.");if(record.archived_at)removed.push(row);else active.push(row)}if(version!==epoch||!user)throw Error("Session fermée.");rows=active;archived=removed;daily=storedTravel.map(M.travel);rates=storedRates.map(r=>({...M.rate(r),id:r.id,created_at:r.created_at}));bpuOverrides=Object.fromEntries(storedBpu.filter(r=>Object.hasOwn(M.BPU,r.code)&&M.canonicalBpu(r.code)===r.code).map(r=>[r.code,r.cents]));renderBpu();text("syncStatus","Synchronisé à "+new Date().toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}));render()}
async function operation(task){if(busy||!user)return false;setBusy(true);try{await task();return true}catch(e){toast(e.message||"Opération impossible. Vérifie ta connexion.");return false}finally{setBusy(false)}}
function lock(message="Saisis ton mot de passe."){epoch++;user=null;rows=[];archived=[];daily=[];rates=[];bpuOverrides={};drafts=[];attachments=[];captureFuelDate=null;if(scanBatch||scanId)stopScan("");text("scanDetails","");$("scanDetails").hidden=true;if($("jobDialog").open)$("jobDialog").close();$("ocrText").value="";displayDrafts();displayAttachments();$("jobForm").reset();$("password").value="";$("toast").hidden=true;document.querySelector("nav").classList.add("hidden");$("refresh").classList.add("hidden");document.querySelectorAll(".page").forEach(s=>s.classList.toggle("hidden",s.id!=="login"));text("loginStatus",message);setBusy(false)}
async function unlock(authUser){user=authUser;epoch++;await loadJobs();if(!rows.some(r=>r.date===calendarDay)){calendarDay=defaultDay(month);renderCalendar()}document.querySelector("nav").classList.remove("hidden");$("refresh").classList.remove("hidden");show("dashboard")}
$("loginForm").onsubmit=async e=>{e.preventDefault();if(busy)return;setBusy(true);text("loginStatus","Connexion…");try{const authUser=await C.login($("password").value);$("password").value="";await unlock(authUser)}catch(e){lock("Connexion impossible : "+e.message)}finally{setBusy(false)}};
$("refresh").onclick=()=>{if((travelDirty||rateDirty)&&!confirm("Des frais ou réglages ne sont pas enregistrés. Actualiser quand même ?"))return;operation(async()=>{await loadJobs();toast("Données actualisées depuis Supabase")})};
$("logout").onclick=()=>operation(async()=>{await C.logout();lock()});
function el(tag,cls,val){const e=document.createElement(tag);if(cls)e.className=cls;if(val!==undefined)e.textContent=val;return e}
function empty(c,message){c.replaceChildren(el("p","empty",message))}
function entry(r){const b=el("button","entry");b.type="button";const l=el("div","entrymain"),label=el("strong","",r.type);l.append(label,el("small","",fmt(r.date)+(r.start?" · "+r.start+(r.end?"–"+r.end:""):"")+(r.city?" · "+r.city:"")));if(r.client||r.address)l.append(el("small","",[r.client,r.address].filter(Boolean).join(" · ")));if(r.ref||r.nd)l.append(el("small","",[r.ref,r.nd?"ND "+r.nd:""].filter(Boolean).join(" · ")));if(r.bpu)l.append(el("small","","BPU "+r.bpu.replaceAll("_"," / ")+(r.cents!==null?" · "+money(r.cents):"")+(r.qty>1?" × "+r.qty:"")));else if(r.qty>1)l.append(el("small","",r.qty+" prestations"));const st=el("span","state "+(M.billable(r)?"ok":r.status==="annulee"?"cancelled":""),M.statuses[r.status]);l.append(st);const a=el("div","amount",M.billable(r)?money(r.cents*r.qty):"—");a.append(el("small","",r.nd?"ND renseigné":"ND manquant"));b.append(l,a);b.onclick=()=>openJob(r);return b}
function renderTrend(){const root=$("caTrend"),[year,mon]=month.split("-").map(Number),days=new Date(year,mon,0,12).getDate(),values=Array.from({length:days},(_,i)=>{const date=month+"-"+String(i+1).padStart(2,"0");return {date,revenue:M.totals(rows,date,daily).revenue,count:M.totals(rows,date,daily).count}}),peak=Math.max(0,...values.map(r=>r.revenue));root.style.gridTemplateColumns="repeat("+days+",minmax(24px,1fr))";text("caTrendMax",peak?"Maximum : "+money(peak):"Aucun CA");root.replaceChildren(...values.map((r,i)=>{const b=el("button","ca-trend-day"),bar=el("span","ca-trend-bar"),track=el("span","ca-trend-track"),day=el("small","",String(i+1));b.type="button";b.title=fmt(r.date)+" : "+money(r.revenue);b.setAttribute("aria-label",b.title+", "+r.count+" intervention(s). Ouvrir le calendrier.");bar.style.height=(peak?r.revenue/peak*100:0)+"%";track.append(bar);b.append(track,day);b.onfocus=()=>text("caTrendDetail",fmt(r.date)+" · "+money(r.revenue)+" · "+r.count+" intervention(s)");b.onclick=()=>{calendarDay=r.date;renderCalendar();show("calendar")};return b}));text("caTrendDetail","Sélectionne un jour pour voir ses interventions.")}
function render(){renderTrend();const t=M.totals(rows,month,daily);text("monthPotential",M.potential(rows,month)?money(M.potential(rows,month))+" à confirmer":"");text("revenue",money(t.revenue));text("count",t.count+" intervention"+(t.count!==1?"s":"")+" facturable"+(t.count!==1?"s":""));text("pending",t.pending);text("km",number(t.km)+" km");text("fuel",money(t.fuel));text("tolls",money(t.tolls));text("net",money(t.net));text("period",new Date(month+"-01T12:00:00").toLocaleDateString("fr-FR",{month:"long",year:"numeric"}));
 const selectedMonth=$("historyMonth").value;const all=rows.filter(r=>!selectedMonth||r.date.startsWith(selectedMonth)).sort((a,b)=>(b.date+"T"+b.start).localeCompare(a.date+"T"+a.start));const f=$("filter").value;const filtered=all.filter(r=>f==="all"||(f==="pending"?r.status!=="annulee"&&!M.billable(r):r.status===f));text("period",filtered.length+" dossier(s) · "+(selectedMonth?new Date(selectedMonth+"-01T12:00:00").toLocaleDateString("fr-FR",{month:"long",year:"numeric"}):"Toutes les dates"));if(!filtered.length)empty($("jobList"),"Aucune intervention.");else $("jobList").replaceChildren(...filtered.map(entry));text("archiveCount","("+archived.length+")");if(!archived.length)empty($("archiveList"),"Aucune intervention supprimée.");else $("archiveList").replaceChildren(...archived.map(r=>{const box=el("div","entry"),label=el("strong","",r.type+" · "+fmt(r.date)),detail=el("small","",r.client||r.ref||r.city),button=el("button","secondary","Récupérer");button.type="button";button.onclick=()=>operation(async()=>{await C.archive(r.id,true);await loadJobs();toast("Intervention récupérée")});box.append(label,detail,button);return box}));renderCalendar();renderRates()}
function show(page){if(!user||!["dashboard","calendar","history","importer","settings"].includes(page))return;document.querySelectorAll(".page").forEach(s=>s.classList.toggle("hidden",s.id!==page));document.querySelectorAll(".nav button").forEach(b=>{b.classList.toggle("active",b.dataset.page===page);b.setAttribute("aria-current",b.dataset.page===page?"page":"false")});document.querySelector("main").scrollTo(0,0)}
document.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>show(b.dataset.page));$("month").value=month;$("month").onchange=()=>{if(/^\d{4}-\d{2}$/.test($("month").value)){month=$("month").value;calendarDay=defaultDay(month);render()}};$("filter").onchange=render;$("historyMonth").onchange=render;$("clearHistoryMonth").onclick=()=>{$("historyMonth").value="";render()};
function defaultDay(m){const dates=[...new Set([...rows.map(r=>r.date),...daily.map(r=>r.work_date)])].filter(d=>d.startsWith(m)).sort();return dates.at(-1)||(today().startsWith(m)?today():m+"-01")}
function dayTravel(){return daily.find(r=>r.work_date===calendarDay)}
function readTravel(){return M.travel({work_date:calendarDay,distance_m:Math.round(M.num($("dailyKm").value,10000,"Distance")*1000),consumption_l100:M.num($("dailyCons").value,100,"Consommation"),fuel_price_cents:Math.round(M.num($("dailyPrice").value,20,"Gazole")*100),departure:$("departure").value,method:routeMethod,route_signature:routeSignature})}
function travelPreview(){try{const r=readTravel();text("travelPreview",number(M.travelLiters(r))+" L · "+money(M.travelFuel(r)))}catch{text("travelPreview","—")}}
function renderCalendar(){travelDirty=false;
 if(!calendarDay.startsWith(month))calendarDay=defaultDay(month);$("calendarMonth").value=month;
 const grid=$("calendarGrid"),[year,mon]=month.split("-").map(Number),first=new Date(year,mon-1,1,12),days=new Date(year,mon,0,12).getDate(),offset=(first.getDay()+6)%7;grid.replaceChildren();
 for(let i=0;i<offset;i++)grid.append(el("div"));
 for(let i=1;i<=days;i++){const date=month+"-"+String(i).padStart(2,"0"),b=el("button"),t=M.totals(rows,date,daily),p=M.potential(rows,date);b.type="button";b.dataset.date=date;b.disabled=busy;b.setAttribute("aria-pressed",String(date===calendarDay));b.setAttribute("aria-label",fmt(date)+", CA "+money(t.revenue)+(p?", à confirmer "+money(p):""));b.append(el("span","",i));if(t.revenue||t.count)b.append(el("b","",number(t.revenue/100)+" €"));if(p)b.append(el("b","potential",number(p/100)+" €"));if(t.km||daily.some(r=>r.work_date===date))b.append(el("small","",number(t.km)+" km"));if(!t.count&&!p&&rows.some(r=>r.date===date))b.append(el("small","","•"));b.onclick=()=>{calendarDay=date;renderCalendar()};grid.append(b)}
 const t=M.totals(rows,calendarDay,daily),p=M.potential(rows,calendarDay),r=dayTravel(),rate=M.ratesAt(rates,calendarDay),jobs=M.routeJobs(rows,calendarDay);
 text("calendarDayTitle",fmt(calendarDay));text("dayRevenue",money(t.revenue));text("dayPotential",money(p));text("dayCount",jobs.reduce((sum,r)=>sum+r.qty,0));text("dayDistance",r||t.km?number(t.km)+" km":"Non calculée");text("dayFuel",r||t.km?money(t.fuel):"—");
 const stale=r?.method==="route"&&r.route_signature!==M.routeSignature(rows,calendarDay,r.departure);
 text("dayTravelStatus",r?(r.method==="route"?"Trajet routier estimé (IGN).":"Distance saisie manuellement.")+(stale?" Les étapes ont changé : recalcule le trajet.":"")+(jobs.some(j=>j.status==="pending")?" Des interventions restent à confirmer.":""):t.km?"Frais saisis par intervention.":"");
 if(jobs.length)$("dayJobs").replaceChildren(...jobs.map(entry));else empty($("dayJobs"),"Aucune intervention.");
 $("departure").value=r?.departure??M.DEPARTURE;$("dailyKm").value=r?r.distance_m/1000:t.km||"";$("dailyCons").value=r?.consumption_l100??rate.consumption_l100;$("dailyPrice").value=((r?.fuel_price_cents??rate.fuel_price_cents)/100).toFixed(2);routeMethod=r?.method??"manual";routeSignature=r?.route_signature??"";text("routeStatus","");travelPreview()
}
$("calendarMonth").onchange=()=>{if(/^\d{4}-\d{2}$/.test($("calendarMonth").value)){month=$("calendarMonth").value;$("month").value=month;calendarDay=defaultDay(month);render()}};
for(const id of ["dailyKm","departure","dailyCons","dailyPrice","captureFuel"])$(id).oninput=()=>{if(id!=="captureFuel")travelDirty=true;if(id==="dailyKm"||id==="departure"){routeMethod="manual";routeSignature="";text("routeStatus","")}travelPreview()};
$("calculateRoute").onclick=()=>operation(async()=>{if(!confirm("Calculer le trajet avec l’IGN ? Seules les adresses et communes sont transmises, sans noms de clients ni ND."))return;const date=calendarDay,departure=$("departure").value.trim();if(!departure)throw Error("Indique l’adresse de départ.");const signature=M.routeSignature(rows,date,departure),version=epoch;try{const km=await window.FayanRoute.calculate(M.routeJobs(rows,date),departure,fetch,msg=>text("routeStatus",msg));if(epoch!==version||!user||calendarDay!==date)throw Error("Le jour ou la session a changé.");$("dailyKm").value=km/1000;routeMethod="route";routeSignature=signature;travelDirty=true;text("routeStatus","Trajet estimé : "+number(km/1000)+" km. Enregistre pour conserver le résultat.");travelPreview()}catch(e){text("routeStatus",e.message||"Calcul indisponible.");throw e}});
$("travelForm").onsubmit=e=>{e.preventDefault();operation(async()=>{const r=readTravel();await C.putTravel(r);await loadJobs();toast("Frais du jour enregistrés dans Supabase")})};
function setRateFields(date){const r=M.ratesAt(rates,date);$("rateCons").value=r.consumption_l100;$("rateFuel").value=(r.fuel_price_cents/100).toFixed(2)}
function renderRates(){rateDirty=false;const now=today(),active=M.ratesAt(rates,now);text("activeRate","Actuellement : "+number(active.consumption_l100)+" L/100 km · "+money(active.fuel_price_cents)+"/L");$("rateDate").value=now;setRateFields(now);text("ratesCount","("+rates.length+")");const list=$("rateHistoryList");if(!rates.length){empty(list,"Valeurs initiales : 7 L/100 km · 2,20 €/L.");return}list.replaceChildren(...[...rates].sort(M.rateOrder).map(r=>{const box=el("div","rate-item"),title=el("strong","","À partir du "+fmt(r.effective_date)),v=el("b","",number(r.consumption_l100)+" L/100 · "+money(r.fuel_price_cents)+"/L");box.append(title,v);if(r.id===active.id)box.append(el("small","rate-active","En vigueur"));if(r.created_at)box.append(el("small","","Enregistré le "+new Date(r.created_at).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"})));return box}))}
$("rateDate").onchange=()=>{rateDirty=true;if($("rateDate").value)setRateFields($("rateDate").value)};for(const id of ["rateCons","rateFuel"])$(id).oninput=()=>{rateDirty=true};
$("rateForm").onsubmit=e=>{e.preventDefault();operation(async()=>{const r=M.rate({effective_date:$("rateDate").value,consumption_l100:$("rateCons").value,fuel_price_cents:Math.round(M.num($("rateFuel").value,20,"Gazole")*100)});await C.addRate(r);await loadJobs();$("ratesHistory").open=true;toast("Réglages enregistrés et historique conservé")})};
const fieldIds=["date","endDate","start","end","type","client","address","city","ref","nd","detail","bpu","status","qty"];
function tariff(code){return M.bpuCents(code,bpuOverrides)}
function rateText(code){const cents=tariff(code);return cents===null?"À confirmer":money(cents)}
function populateBpu(select,selected=""){select.replaceChildren();const neutral=el("option","","Tarif manuel / code à confirmer");neutral.value="";select.append(neutral);for(const [code,item] of Object.entries(M.BPU)){const option=el("option","",code.replaceAll("_"," / ")+" · "+item.label+" · "+rateText(code));option.value=code;select.append(option)}select.value=selected}
function renderBpu(){populateBpu($("bpu"),$("bpu").value);const root=$("bpuRates");root.replaceChildren();for(const [code,item] of Object.entries(M.BPU).filter(([code])=>M.canonicalBpu(code)===code)){const line=el("div","line"),label=el("label","",code+" · "+item.label),input=el("input"),save=el("button","secondary","Enregistrer");input.type="number";input.min="0";input.max="1000000";input.step="0.01";input.value=tariff(code)===null?"":(tariff(code)/100).toFixed(2);input.setAttribute("aria-label","Tarif "+code+" (€)");label.append(input);save.type="button";save.onclick=()=>operation(async()=>{const cents=input.value===""?null:Math.round(M.num(input.value,1000000,"Tarif")*100);await C.putBpu(code,cents);await loadJobs();toast("Tarif "+code+" enregistré pour les prochaines interventions")});line.append(label,save);root.append(line)}}
populateBpu($("bpu"));
function bpuHint(){const bpu=$("bpu").value;const suggestion=M.suggestBpu({type:$("type").value,ref:$("ref").value,detail:$("detail").value});text("bpuHint",bpu?"Tarif BPU : "+rateText(bpu)+" (modifiable).":suggestion?"Suggestion : "+suggestion+" · "+rateText(suggestion)+". Confirme le code.":"Code à identifier. Tarif manuel si nécessaire.")}
$("bpu").onchange=()=>{const rate=tariff($("bpu").value);$("price").value=rate===null?"":(rate/100).toFixed(2);bpuHint();preview()};
for(const id of ["type","ref","detail"])$(id).addEventListener("input",bpuHint);
function openJob(r){jobId=r?.id??null;text("jobTitle",r?"Modifier l’intervention":"Nouvelle intervention");const date=today().startsWith(month)?today():month+"-01";const init={date,endDate:date,start:"",end:"",type:"",client:"",address:"",city:"",ref:"",nd:"",detail:"",bpu:"",status:"realisee",qty:1,...r};for(const id of fieldIds)$(id).value=init[id]??"";$("price").value=r?.cents==null?"":(r.cents/100).toFixed(2);$("jobKm").value=r?.km??0;$("jobTolls").value=r? (r.tolls/100).toFixed(2):"0";const rate=M.ratesAt(rates,init.date);$("jobCons").value=r?.cons??rate.consumption_l100;$("jobFuel").value=r?.fuelPrice??rate.fuel_price_cents/100;$("deleteJob").classList.toggle("hidden",!r);$("clientDetails").open=false;$("travelDetails").open=false;$("jobError").hidden=true;bpuHint();preview();$("jobDialog").showModal();$("jobDialog").scrollTop=0}
$("newJob").onclick=()=>openJob(null);$("closeDialog").onclick=()=>$("jobDialog").close();$("date").onchange=()=>{if(!jobId){$("endDate").value=$("date").value;const rate=M.ratesAt(rates,$("date").value);$("jobCons").value=rate.consumption_l100;$("jobFuel").value=rate.fuel_price_cents/100}};
function preview(){const p=$("price").value,q=Number($("qty").value),s=$("status").value;text("jobPreview",p!==""&&["realisee","facturee"].includes(s)?money(Math.round(Number(p)*100)*q):"Non comptabilisé")}
for(const id of ["price","qty","status"])$(id).oninput=preview;
const optional=(id,max,label)=>$(id).value===""?null:M.num($(id).value,max,label);
$("jobForm").onsubmit=e=>{e.preventDefault();operation(async()=>{const obj={id:jobId??M.newId(),source:rows.find(r=>r.id===jobId)?.source};for(const id of fieldIds)obj[id]=$(id).value;const price=optional("price",1000000,"Tarif");Object.assign(obj,{cents:price===null?null:Math.round(price*100),km:Number($("jobKm").value||0),tolls:Math.round(Number($("jobTolls").value||0)*100),cons:optional("jobCons",100,"Consommation"),fuelPrice:optional("jobFuel",20,"Gazole")});const r=M.row(obj);await C.put(r,Boolean(jobId));month=r.date.slice(0,7);calendarDay=r.date;$("month").value=month;await loadJobs();$("jobDialog").close();toast("Intervention enregistrée dans Supabase")})};
$("deleteJob").onclick=()=>{if(jobId&&confirm("Supprimer cette intervention ? Tu pourras la récupérer dans Historique."))operation(async()=>{await C.archive(jobId,false);await loadJobs();$("jobDialog").close();toast("Intervention supprimée, récupérable dans Historique")})};
$("fallbackDate").value=today();
function updateDraftProgress(){const count=drafts.filter(r=>r.reviewed).length,reading=Boolean(scanBatch),dates=[...new Set(drafts.map(r=>r.date).filter(Boolean))];const button=$("saveDrafts");button.disabled=busy||reading||count===0;button.textContent=count===0?"Vérifie les dossiers avant d’enregistrer":"Enregistrer "+count+" dossier"+(count===1?" vérifié":"s vérifiés");for(const id of ["imageInput","analyse","ocrText","fallbackDate"])$(id).disabled=busy||reading;
 const date=dates.length===1?dates[0]:null;if(date&&date!==captureFuelDate){const existing=daily.find(r=>r.work_date===date);$("captureFuel").value=((existing?.fuel_price_cents??M.ratesAt(rates,date).fuel_price_cents)/100).toFixed(2)}captureFuelDate=date;
 $("captureFuel").disabled=busy||reading||dates.length!==1;$("captureFuel").parentElement.hidden=dates.length!==1;text("captureTravelHelp",dates.length>1?"Plusieurs jours : le prix de chaque date reste celui de ses réglages ou frais déjà enregistrés. Calcule les trajets jour par jour.":"Tu pourras calculer et enregistrer le trajet juste après les dossiers.");
 if(drafts.length)text("parseStatus",count+" / "+drafts.length+" dossier"+(drafts.length===1?" vérifié":"s vérifiés")+".")
}
function displayDrafts(){
 updateDraftProgress();
 const p=$("drafts");p.replaceChildren();$("saveDrafts").classList.toggle("hidden",!drafts.length);$("captureTravel").classList.toggle("hidden",!drafts.length);const openIndex=drafts.findIndex(r=>!r.reviewed);
 drafts.forEach((r,i)=>{
  const box=el("details","panel draft"),summary=el("summary"),title=el("span","draft-title"),meta=el("span","draft-meta");
  box.open=i===openIndex;summary.append(title,meta);box.append(summary);
  const c=el("input");c.type="checkbox";c.checked=Boolean(r.reviewed);
  function refresh(){title.textContent=(r.reviewed?"✓ ":"")+"Dossier "+(i+1)+" · "+(r.date?fmt(r.date):"date à vérifier")+(r.start?" · "+r.start:"");meta.textContent=[r.client||r.type,r.city,r.bpu?(r.bpu+" · "+(r.cents===null?"À confirmer":money(r.cents))):"",M.statuses[r.status]].filter(Boolean).join(" · ")}
  function changed(){r.reviewed=false;c.checked=false;refresh();updateDraftProgress()}
  refresh();
  for(const [k,name,t] of [["date","Date","date"],["endDate","Date de fin","date"],["start","Début","time"],["end","Fin","time"],["type","Libellé Orange","text"],["client","Client","text"],["address","Adresse","text"],["city","Commune","text"],["ref","Référence dossier","text"],["nd","ND (facultatif)","text"],["detail","Précisions / articles BPU","text"]]){const label=el("label","",name),input=el("input");input.type=t;input.value=r[k]??"";input.addEventListener("input",()=>{r[k]=input.value;changed()});label.append(input);box.append(label)}
  const bpuLabel=el("label","","Code BPU"),bpuSelect=el("select");populateBpu(bpuSelect,r.bpu??"");bpuLabel.append(bpuSelect);box.append(bpuLabel);
  const priceLabel=el("label","","Montant du dossier (€)"),priceInput=el("input");priceInput.type="number";priceInput.min="0";priceInput.max="1000000";priceInput.step="0.01";priceInput.value=r.cents==null?"":(r.cents/100).toFixed(2);priceLabel.append(priceInput);box.append(priceLabel);
  bpuSelect.onchange=()=>{if((r.detail??"").includes("Articles BPU : ")&&!confirm("Changer le code BPU remplacera le montant cumulé des articles. Continuer ?")){bpuSelect.value=r.bpu??"";return}r.bpu=bpuSelect.value;r.cents=tariff(r.bpu);if((r.detail??"").includes("Articles BPU : ")){r.detail=r.detail.split("Articles BPU : ")[0].replace(/\s*·\s*$/,"").trim();r.reviewed=false;displayDrafts();displayAttachments()}else{priceInput.value=r.cents===null?"":(r.cents/100).toFixed(2);changed()}};
  priceInput.oninput=()=>{r.cents=priceInput.value===""?null:Math.round(Number(priceInput.value)*100);changed()};
  const statusLabel=el("label","","Statut"),statusSelect=el("select");statusSelect.dataset.field="status";
  for(const [code,label] of Object.entries(M.statuses)){const option=el("option","",label);option.value=code;statusSelect.append(option)}
  statusSelect.value=r.status;statusSelect.onchange=()=>{r.status=statusSelect.value;changed()};statusLabel.append(statusSelect);box.append(statusLabel);

  const check=el("label","check");c.onchange=()=>{if(c.checked){try{M.row(r)}catch(e){c.checked=false;toast(e.message);return}}r.reviewed=c.checked;refresh();updateDraftProgress();if(r.reviewed){box.open=false;const nextIndex=drafts.findIndex((item,index)=>index>i&&!item.reviewed);const remainingIndex=nextIndex>=0?nextIndex:drafts.findIndex(item=>!item.reviewed);const next=p.children[remainingIndex];if(next){next.open=true;next.querySelector("summary").focus({preventScroll:true});next.scrollIntoView({block:"start"})}else{$("saveDrafts").focus({preventScroll:true});$("captureTravel").scrollIntoView({block:"start"})}}};check.append(c,document.createTextNode("Informations vérifiées"));box.append(check);
  const remove=el("button","link","Retirer ce dossier");remove.type="button";remove.onclick=()=>{drafts.splice(i,1);if(!drafts.length)text("parseStatus","Aucun dossier à enregistrer.");displayDrafts();displayAttachments()};box.append(remove);
  box.addEventListener("toggle",()=>{if(box.open)for(const other of p.children)if(other!==box)other.open=false});
  p.append(box)
 })
}
function withTariffs(items){return items.map(r=>{const bpu=r.bpu||M.suggestBpu(r);return {...r,bpu,cents:bpu?tariff(bpu):null}})}
function attachDetail(r,d){const out=M.mergeDetails(r,d);if(!r.bpu&&out.bpu&&r.cents===null)out.cents=tariff(out.bpu);if(JSON.stringify(M.row(out))!==JSON.stringify(M.row(r)))out.reviewed=false;return out}
function attachArticles(r,items){
 if(r.qty!==1)throw Error("Les articles doivent être rattachés à une seule intervention.");
 const values=M.articleValues(items,tariff),prefix="Articles BPU : ",other=(r.detail??"").split(prefix)[0].trim();
 return {...r,bpu:values.bpu,cents:values.cents,detail:(other?other.slice(0,Math.max(0,498-prefix.length-values.label.length))+" · ":"")+prefix+values.label,reviewed:false};
}
function autoAttachDetails(){
 let attached=0;attachments=attachments.filter(a=>{if(a.kind!=="details")return true;const matches=drafts.filter(r=>M.detailMatches(r,a.data));
  if(matches.length!==1)return true;const i=drafts.indexOf(matches[0]);try{drafts[i]=attachDetail(drafts[i],a.data);attached++;return false}catch{return true}
 });return attached
}
function importCapture(raw,name,fallback){
 const capture=M.parseCapture(raw,fallback);
 if(capture.kind==="planning"){const result=M.uniqueImports(withTariffs(capture.rows),drafts);drafts.push(...result.kept);return {found:result.kept.length,skipped:result.skipped}}
 if(capture.kind==="details"){if(!capture.data.client&&!capture.data.ref&&!capture.data.nd)throw Error("Détails lus, mais pas de nom ni de référence exploitable.");attachments.push({...capture,name,id:M.newId()});return {found:0,skipped:0}}
 if(capture.kind==="articles"){if(!capture.items.length)throw Error("Aucun code du BPU connu reconnu dans les articles.");attachments.push({...capture,name,id:M.newId()});return {found:0,skipped:0}}
 throw Error("Type de capture non reconnu. Corrige le texte ou saisis le dossier manuellement.");
}
function displayAttachments(){
 const root=$("attachments");root.hidden=!attachments.length;if(!attachments.length){root.replaceChildren?.();return}
 root.replaceChildren();
 const heading=el("h2","","Captures à rattacher ("+attachments.length+")");root.append(heading);
 root.append(el("p","subtle","Les articles n’indiquent pas le client. Choisis leur dossier exact ; aucun dossier n’est créé à partir d’une liste d’articles."));
 for(const a of attachments){
  const box=el("div","panel"),title=el("strong","",a.kind==="details"?"Détails · "+(a.data.client||a.data.ref||"Client à identifier"):"Articles · "+a.items.map(x=>x.code).join(" + "));box.append(title,el("p","subtle",a.name));
  if(a.kind==="details")box.append(el("p","subtle",[a.data.type,a.data.address,a.data.city,a.data.ref,a.data.nd].filter(Boolean).join(" · ")));
  else for(const item of a.items){const l=el("label","",item.code+" · quantité"),input=el("input");input.type="number";input.min="1";input.max="1000";input.step="1";input.value=item.qty??"";input.oninput=()=>{item.qty=input.value===""?null:Number(input.value)};l.append(input);box.append(l)}
  const label=el("label","","Rattacher au dossier"),select=el("select"),none=el("option","","Choisir le client et la date");none.value="";select.append(none);
  const candidates=[...drafts.map(r=>({r,key:"draft:"+r.id})),...rows.filter(r=>r.source!=="handwritten"&&r.qty===1&&!drafts.some(d=>d.id===r.id)).map(r=>({r,key:"saved:"+r.id}))].sort((a,b)=>b.r.date.localeCompare(a.r.date)||a.r.start.localeCompare(b.r.start));
  for(const {r,key} of candidates){const option=el("option","",[fmt(r.date),r.start,r.client||r.ref||r.type,key.startsWith("saved:")?"(enregistré)":"(brouillon)"].filter(Boolean).join(" · "));option.value=key;select.append(option)}
  label.append(select);box.append(label);
  const attach=el("button","primary","Rattacher à ce dossier");attach.type="button";attach.disabled=busy||Boolean(scanBatch);attach.onclick=()=>{if(busy||scanBatch)return;try{
   const candidate=candidates.find(c=>c.key===select.value);if(!candidate)throw Error("Choisis un dossier.");
   const isSaved=candidate.key.startsWith("saved:"),r=(isSaved?rows:drafts).find(x=>x.id===candidate.r.id);if(!r)throw Error("Ce dossier n’est plus disponible. Choisis un autre dossier.");
   if(a.kind==="details"&&!M.detailMatches(r,a.data))throw Error("Le nom ou la référence ne correspond pas. Vérifie le dossier et corrige le texte si nécessaire.");
   if(a.kind==="articles"&&!confirm("Associer ces articles à "+(r.client||r.ref||r.type)+" — "+fmt(r.date)+" ? Ils remplaceront le montant BPU du dossier, sans créer une autre intervention."))return;
   const next=a.kind==="details"?attachDetail(r,a.data):attachArticles(r,a.items);next.reviewed=false;
   if(isSaved){next._base=JSON.stringify(M.row(r));drafts.push(next)}else drafts[drafts.indexOf(r)]=next;
   attachments=attachments.filter(x=>x.id!==a.id);displayDrafts();displayAttachments();toast("Capture rattachée. Vérifie le dossier.")
  }catch(e){toast(e.message)}};
  box.append(attach);
  if(a.kind==="details"){
   const dateLabel=el("label","","Pas de dossier correspondant ? Indique la vraie date du rendez-vous."),date=el("input");date.type="date";dateLabel.append(date);box.append(dateLabel);
   const create=el("button","secondary","Créer un brouillon daté");create.type="button";create.disabled=busy||Boolean(scanBatch);create.onclick=()=>{if(busy||scanBatch)return;try{const dt=M.iso(date.value);
    const duplicate=[...rows,...archived,...drafts].filter(r=>r.date===dt&&M.detailMatches(r,a.data));if(duplicate.length)throw Error("Un dossier correspondant existe déjà à cette date. Rattache les détails à celui-ci.");
    drafts.push(...withTariffs([M.blankJob({...a.data,date:dt,endDate:dt})]));attachments=attachments.filter(x=>x.id!==a.id);displayDrafts();displayAttachments()
   }catch(e){toast(e.message)}};box.append(create)
  }
  const discard=el("button","link","Ignorer cette capture");discard.type="button";discard.disabled=busy||Boolean(scanBatch);discard.onclick=()=>{if(busy||scanBatch)return;attachments=attachments.filter(x=>x.id!==a.id);displayAttachments()};box.append(discard);root.append(box)
 }
}
function showDraftReview(){displayDrafts();displayAttachments();if(attachments.length){$("attachments").scrollIntoView({block:"start"});return}if(drafts.length){$("manualImport").open=false;const first=$("drafts").querySelector("details[open]");first?.querySelector("summary").focus({preventScroll:true});first?.scrollIntoView({block:"start"})}}
$("analyse").onclick=()=>{if(busy||scanBatch||!user)return;try{
 if((drafts.length||attachments.length)&&!confirm("Ré-analyser le texte ? Les corrections et rattachements non enregistrés seront remplacés."))return;
 const parts=$("ocrText").value.split(/\n\s*--- CAPTURE ---\s*\n/);drafts=[];attachments=[];let skipped=0;const issues=[];
 parts.forEach((raw,i)=>{if(!raw.trim())return;try{skipped+=importCapture(raw,"Capture "+(i+1),$("fallbackDate").value).skipped}catch(e){issues.push("Capture "+(i+1)+" : "+e.message)}});
 autoAttachDetails();captureFuelDate=null;showDraftReview();if(issues.length){text("scanDetails",issues.join(" • "));$("scanDetails").hidden=false}if(!drafts.length&&!attachments.length)text("parseStatus","Aucun dossier ni article reconnu.");if(skipped)toast(skipped+" doublon(s) dans les captures ignoré(s).")
 }catch(e){text("parseStatus",e.message)}};
async function stableImportId(r){const key=M.importKey(r);if(!key||!globalThis.crypto?.subtle)return r.id;const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(key));return "import-"+Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,"0")).join("")}
$("saveDrafts").onclick=()=>{if(scanBatch)return;operation(async()=>{
 const selected=drafts.filter(r=>r.reviewed).map(d=>({r:M.row(d),base:d._base})),captureCents=captureFuelDate?Math.round(M.num($("captureFuel").value,20,"Gazole")*100):null;if(!selected.length)throw Error("Coche au moins un dossier vérifié.");
 if(attachments.length&&!confirm(attachments.length+" capture(s) restent à rattacher. Enregistrer seulement les dossiers vérifiés ?"))return;
 await loadJobs();const existing=[...rows,...archived],next=[],updates=[],handled=new Set(),declined=new Set();let skipped=0;
 for(const {r,base} of selected){
  if(base){const active=rows.find(x=>x.id===r.id);if(!active||JSON.stringify(M.row(active))!==base){declined.add(r.id);toast("Dossier modifié ou archivé depuis son rattachement. Actualise et rattache à nouveau.");continue}updates.push(r);handled.add(r.id);continue}
  const candidates=[...existing,...next];const duplicate=candidates.find(x=>M.importMatch(r,x)==="duplicate");
  if(duplicate){
   const active=rows.find(x=>x.id===duplicate.id),enriched=active?M.mergeDetails(active,r):null;
   if(enriched&&active.cents===null&&r.cents!==null&&(!active.bpu||active.bpu===r.bpu))enriched.cents=r.cents;
   if(enriched&&JSON.stringify(M.row(enriched))!==JSON.stringify(M.row(active))&&confirm("Ce dossier existe déjà : "+(active.client||active.ref)+" · "+fmt(active.date)+". Compléter les champs manquants sans créer de doublon ?")){updates.push(M.row(enriched));handled.add(r.id);continue}
   skipped++;handled.add(r.id);continue
  }
  const possible=candidates.find(x=>M.importMatch(r,x)==="possible");
  if(possible&&!confirm("Doublon possible le "+fmt(r.date)+" : "+[r.start,r.client||r.ref||r.address].filter(Boolean).join(" · ")+" ressemble à "+[possible.start,possible.client||possible.ref||possible.address].filter(Boolean).join(" · ")+". Ajouter uniquement si c’est bien une intervention différente ?")){declined.add(r.id);continue}
  const id=possible?r.id:await stableImportId(r);next.push({...r,id});handled.add(r.id)
 }
 const overlaps=[...new Set(next.filter(r=>rows.some(j=>j.date===r.date&&j.status!=="annulee"&&j.source==="handwritten")).map(r=>r.date))];if(overlaps.length&&!confirm("Des interventions groupées existent déjà pour "+overlaps.map(fmt).join(", ")+". Vérifie les doublons. Ajouter quand même les nouveaux dossiers ?"))return;
 if((next.length||updates.length)&&!confirm("Enregistrer "+next.length+" nouveau(x) dossier(s) et compléter "+updates.length+" dossier(s) existant(s) ?"+(skipped?" "+skipped+" doublon(s) ignoré(s).":"")))return;
 if(next.length||updates.length){for(const r of updates)await C.put(r,true);await C.createMany(next);await loadJobs();if([...next,...updates].some(r=>![...rows,...archived].some(x=>x.id===r.id)))throw Error("Certains dossiers ne sont pas confirmés. Actualise puis réessaie.")}
 drafts=drafts.filter(r=>!handled.has(r.id));for(const r of drafts)if(declined.has(r.id))r.reviewed=false;
 if(!drafts.length&&!attachments.length){$("ocrText").value="";captureFuelDate=null;text("parseStatus","Tous les dossiers vérifiés ont été traités.")}
 displayDrafts();displayAttachments();const summary=(next.length+updates.length)+" dossier(s) traité(s), "+skipped+" doublon(s) ignoré(s)"+(declined.size?", "+declined.size+" à vérifier.":".");toast(summary);
 if(!next.length&&!updates.length||declined.size||attachments.length)return;
 $("historyMonth").value="";const dates=[...new Set([...next,...updates].map(r=>r.date))].sort();calendarDay=dates.at(-1);month=calendarDay.slice(0,7);$("month").value=month;render();show("calendar");
 if(captureCents!==null&&dates.length===1){$("dailyPrice").value=(captureCents/100).toFixed(2);travelDirty=true;travelPreview();text("routeStatus","Prix du gazole de la capture repris. Calcule ou saisis le trajet, puis enregistre.")}
 else text("routeStatus","Dossiers importés sur plusieurs dates. Calcule et enregistre le trajet pour chaque jour.");
 $("travelForm").scrollIntoView({block:"start"})
})};

const frame=$("ocrFrame");
function clearCurrentScan(){clearTimeout(scanTimer);scanId=null;scanFile=null;scanReady=false;frame.removeAttribute("src")}
function stopScan(msg){clearCurrentScan();scanBatch=null;text("scanStatus",msg);updateDraftProgress()}
function scanLabel(){return "Capture "+(scanBatch.completed+1)+" / "+scanBatch.files.length+" : "+scanFile.name+" — "}
function finishBatch(){
 const batch=scanBatch,attached=autoAttachDetails();stopScan(batch.success+" / "+batch.files.length+" capture(s) lue(s) · "+batch.found+" dossier(s) ajouté(s) · "+batch.skipped+" doublon(s) ignoré(s)."+(attached?" "+attached+" détail(s) rattaché(s).":"")+(attachments.length?" "+attachments.length+" capture(s) à rattacher.":""));
 const issues=[...batch.invalid,...batch.errors];$("scanDetails").hidden=!issues.length;text("scanDetails",issues.join(" • "));
 showDraftReview();if(issues.length||!drafts.length&&!attachments.length)$("manualImport").open=true;
}
function nextScan(){
 if(!scanBatch||!user)return;if(scanBatch.completed>=scanBatch.files.length){finishBatch();return}
 scanFile=scanBatch.files[scanBatch.completed];scanId=M.newId();scanReady=false;text("scanStatus",scanLabel()+"chargement du moteur…");
 frame.src="fayan/ocr-frame.html?v=4";scanTimer=setTimeout(()=>finishScan("Lecture trop longue. Réessaie cette capture."),180000)
}
function finishScan(error,raw){
 if(!scanBatch||!scanId)return;const batch=scanBatch,name=scanFile.name;
 if(error)batch.errors.push(name+" : "+error);
 else{
  batch.success++;raw=String(raw).slice(0,100000);if(raw.trim())$("ocrText").value+=($("ocrText").value.trim()?M.IMPORT_SEPARATOR:"")+raw;
  try{const result=importCapture(raw,name,batch.fallback);batch.found+=result.found;batch.skipped+=result.skipped
  }catch(e){batch.errors.push(name+" : "+e.message)}
 }
 batch.completed++;clearCurrentScan();displayDrafts();setTimeout(()=>{if(scanBatch===batch)nextScan()},0)
}
window.addEventListener("message",e=>{if(e.source!==frame.contentWindow||!scanId||!scanBatch)return;const d=e.data;
 if(d?.kind==="ready"){if(!scanReady){scanReady=true;frame.contentWindow.postMessage({kind:"scan",id:scanId,file:scanFile},"*")}return}
 if(d?.id!==scanId)return;if(d.kind==="progress")text("scanStatus",scanLabel()+String(d.value).slice(0,160));else if(d.kind==="result")finishScan(null,d.value);else if(d.kind==="error")finishScan("Reconnaissance indisponible : "+String(d.value).slice(0,140))
});
$("imageInput").onchange=e=>{
 const files=Array.from(e.target.files??[]);e.target.value="";if(!files.length||!user)return;if(scanBatch||busy){toast("Lecture déjà en cours.");return}
 const valid=files.filter(f=>(["image/png","image/jpeg","image/webp"].includes(f.type)||(!f.type&&/\.(?:jpe?g|png|webp)$/i.test(f.name)))&&f.size<=10000000),invalid=files.filter(f=>!valid.includes(f)).map(f=>f.name+" : format non accepté ou plus de 10 Mo.");
 if(!valid.length){text("scanStatus","Aucune image compatible.");$("scanDetails").hidden=false;text("scanDetails",invalid.join(" • "));return}
 if(!confirm("Lire "+valid.length+" capture(s) sur cet appareil ? Le moteur de reconnaissance téléchargera les fichiers nécessaires depuis Internet."))return;
 scanBatch={files:valid,invalid,errors:[],completed:0,success:0,found:0,skipped:0,fallback:$("fallbackDate").value};$("scanDetails").hidden=true;text("scanDetails","");updateDraftProgress();nextScan()
};
(async()=>{setBusy(true);try{C.onLogout(()=>lock());const current=await C.session();if(current)await unlock(current);else lock()}catch(e){lock("Connexion impossible : "+e.message)}finally{setBusy(false)}})();
