(function(root){"use strict";
const BPU=Object.freeze({
  LSIM1:{label:"Raccordement immeuble – niveau 1",cents:5472},
  LSIM2:{label:"Raccordement immeuble – niveau 2",cents:4925},
  LSIMP:{label:"Complément raccordement immeuble",cents:1227},
  LSOU1:{label:"Raccordement souterrain – niveau 1",cents:10725},
  LSOU2:{label:"Raccordement souterrain – niveau 2",cents:9631},
  LSOUP:{label:"Complément raccordement souterrain",cents:2620},
  LSA1:{label:"Raccordement aérien / façade – niveau 1",cents:14227},
  LSA2:{label:"Raccordement aérien / façade – niveau 2",cents:12804},
  LSAFP:{label:"Complément raccordement aérien / façade",cents:2641},
  CPLP1:{label:"Confirmation PLP – niveau 1",cents:3940},
  CPLP2:{label:"Confirmation PLP – niveau 2",cents:3546},
  PLPF1:{label:"PLP avec reprise / pose PTO – niveau 1",cents:4241},
  PLPF2:{label:"PLP avec reprise / pose PTO – niveau 2",cents:3817},
  RPLP1:{label:"Reprise PLP",cents:2845},
  JRPM1:{label:"Jarretière / brassage au PM",cents:1751},
  SAVA1:{label:"SAV – niveau 1",cents:3612},
  SAVA2:{label:"SAV – niveau 2",cents:3228},
  SANR:{label:"SAV non reproduit / intervention PM",cents:3283},
  SANR2:{label:"SAV non reproduit – niveau 2",cents:2955},
  PSER1:{label:"Prestation experte / service – niveau 1",cents:4323},
  PSER2:{label:"Prestation experte / service – niveau 2",cents:3885},
  ETCFO:{label:"Étude / construction FO (suite PRV DMS)",cents:3694},
  ISES1:{label:"Accès construit (DMS)",cents:3612},
  ZERO:{label:"Intervention non facturable (reprise)",cents:0},
  PLPM1:{label:"PLPM1 (hors nouveau BPU, tarif à confirmer)",cents:null},
  PLPM2:{label:"PLPM2 (hors nouveau BPU, tarif à confirmer)",cents:null},
  PLPE1:{label:"PLPE1 (hors nouveau BPU, tarif à confirmer)",cents:null},
  PLPS:{label:"PLPS (hors nouveau BPU, tarif à confirmer)",cents:null},
  ETUTC:{label:"ETUTC (hors nouveau BPU, tarif à confirmer)",cents:null},
  ISES2:{label:"ISES2 (hors nouveau BPU, tarif à confirmer)",cents:null},
  SVSS1:{label:"SVSS1 (hors nouveau BPU, tarif à confirmer)",cents:null},
  RCRR:{label:"RCRR (hors nouveau BPU, tarif à confirmer)",cents:null},
  PLP_PSER:{label:"PLPF1 + PSER1",cents:8564},
  F03_LSJT:{label:"F03 / LSJT (à confirmer)",cents:null},
  PMS:{label:"SAV / PMS (SAVA1 par défaut)",cents:3612},
  PLP1:{label:"PLP (PLPF1 par défaut)",cents:4241}
});
const BPU_ALIASES=Object.freeze({PMS:"SAVA1",PLP1:"PLPF1"});
function canonicalBpu(code){return BPU_ALIASES[code]??code}
function bpuCents(code,overrides={}){const key=canonicalBpu(code);return Object.hasOwn(overrides,key)?overrides[key]:BPU[key]?.cents??null}
function suggestBpu(r){const s=[r.type,r.ref,r.detail].filter(Boolean).join(" ").toUpperCase();
 if(/\bSANR2(?:FTH)?\b/.test(s))return "SANR2";
 if(/\bSANR(?:FTH)?\b|\bSAV\s+SANS\s+(?:RDV|RENDEZ[ -]VOUS)\b/.test(s))return "SANR";
 if(/\bSAVA2(?:FTH)?\b/.test(s))return "SAVA2";
 if(/\bSAVA1(?:FTH)?\b/.test(s))return "SAVA1";
 if(/\b(?:PMS(?:FTH)?|SAV|SAVA(?:FTH)?)\b/.test(s))return "PMS";
 if(/\b(?:PLP1?|PLPF1)\b/.test(s)&&/\bPSER1?\b/.test(s))return "PLP_PSER";
 for(const code of Object.keys(BPU).filter(k=>!["PMS","PLP1","PLP_PSER","F03_LSJT","SAVA1","SAVA2","SANR","SANR2"].includes(k))){
  if(new RegExp("\\b"+code+"(?:FTH)?\\b").test(s))return code;
 }
 if(/\bLSAF1\b/.test(s))return "LSA1";
 if(/\b(?:IQL|IQF)\b/.test(s))return "LSIM1";
 if(/\bPLP1?\b/.test(s))return "PLP1";
 if(/\bPSER\b/.test(s))return "PSER1";
 if(/\b(?:F03|LSJT)\b/.test(s))return "F03_LSJT";
 return "";
}
const statuses={pending:"À compléter",realisee:"Réalisée",facturee:"Facturée",annulee:"Annulée"};
function iso(s){if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))throw Error("Date invalide");const d=new Date(s+"T00:00:00Z");if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s)throw Error("Date invalide");return s}
function num(v,max,label,integer=false){if(v===null||v===""||!Number.isFinite(Number(v))||Number(v)<0||Number(v)>max||(integer&&!Number.isInteger(Number(v))))throw Error(label+" invalide");return Number(v)}
function str(v,max,label,required=false){if(typeof v!=="string"||v.length>max||(required&&!v.trim()))throw Error(label+" invalide");return v.trim()}
function time(v){const s=str(v??"",5,"Heure");if(s&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error("Heure invalide");return s}
function newId(){return Date.now()+"-"+Math.random().toString(36).slice(2)}
function row(r){if(!r||typeof r!=="object")throw Error("Dossier invalide");const date=iso(r.date),endDate=r.endDate?iso(r.endDate):date;if(endDate<date)throw Error("Date de fin antérieure");const status=r.status??"pending";if(!Object.hasOwn(statuses,status))throw Error("Statut invalide");const qty=num(r.source==="handwritten"?r.qty:r.qty??1,1000,"Quantité",true);if(qty<1)throw Error("Quantité minimale : 1");const cents=r.cents===null||r.cents===undefined?null:num(r.cents,100000000,"Tarif",true),km=num(r.km??0,10000,"Kilométrage"),tolls=num(r.tolls??0,10000000,"Péages",true),cons=r.cons===null||r.cons===undefined?null:num(r.cons,100,"Consommation"),fuelPrice=r.fuelPrice===null||r.fuelPrice===undefined?null:num(r.fuelPrice,20,"Gazole");if(km>0&&(cons===null||fuelPrice===null))throw Error("Indique la consommation et le prix du gazole pour ce trajet");const bpu=r.bpu??"";if(typeof bpu!=="string"||(bpu&&!Object.hasOwn(BPU,bpu)))throw Error("Code BPU invalide");return{...(r.source==="handwritten"?{source:"handwritten"}:{}),bpu,id:str(r.id??newId(),100,"Identifiant",true),date,endDate,start:time(r.start),end:time(r.end),type:str(r.type,200,"Libellé",true),client:str(r.client??"",150,"Client"),address:str(r.address??"",250,"Adresse"),city:str(r.city??"",100,"Commune"),ref:str(r.ref??"",250,"Référence"),nd:str(r.nd??"",30,"ND"),detail:str(r.detail??"",500,"Précision"),status,qty,cents,km,tolls,cons,fuelPrice}}
function billable(r){return (r.status==="realisee"||r.status==="facturee")&&r.cents!==null}
function costs(r){return Math.round(r.km*(r.cons??0)*(r.fuelPrice??0))}
const DEPARTURE="Route d'Altenheim, Strasbourg", CONSUMPTION=7, FUEL_CENTS=220;
function travel(r){const method=r.method??"manual";if(!["manual","route"].includes(method))throw Error("Mode de calcul invalide");return {work_date:iso(r.work_date),distance_m:num(r.distance_m,10000000,"Distance",true),consumption_l100:Math.round(num(r.consumption_l100??CONSUMPTION,100,"Consommation")*100)/100,fuel_price_cents:num(r.fuel_price_cents??FUEL_CENTS,2000,"Gazole",true),departure:str(r.departure??DEPARTURE,300,"Départ",true),method,route_signature:str(r.route_signature??"",32,"Trajet")}}
function rate(r){return {effective_date:iso(r.effective_date),consumption_l100:Math.round(num(r.consumption_l100,100,"Consommation")*100)/100,fuel_price_cents:num(r.fuel_price_cents,2000,"Gazole",true)}}
function rateOrder(a,b){return b.effective_date.localeCompare(a.effective_date)||Date.parse(b.created_at||0)-Date.parse(a.created_at||0)||String(b.id??"").localeCompare(String(a.id??""))}
function ratesAt(history,date){return history.filter(r=>r.effective_date<=date).sort(rateOrder)[0]??{effective_date:"",consumption_l100:CONSUMPTION,fuel_price_cents:FUEL_CENTS}}
function travelFuel(r){return Math.round(r.distance_m/1000*r.consumption_l100/100*r.fuel_price_cents)}
function travelLiters(r){return r.distance_m/1000*r.consumption_l100/100}
function routeJobs(rows,date){return rows.filter(r=>r.date===date&&r.status!=="annulee").sort((a,b)=>(a.start||"99:99").localeCompare(b.start||"99:99")||a.id.localeCompare(b.id))}
function routeSignature(rows,date,departure){const s=JSON.stringify([departure,...routeJobs(rows,date).map(r=>[r.start,r.address,r.city])]);let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16)}
function potential(rows,date){return rows.filter(r=>r.date.startsWith(date)&&r.status==="pending"&&r.cents!==null).reduce((a,r)=>a+r.cents*r.qty,0)}
function totals(rows,month,daily=[]){const items=rows.filter(r=>r.date.startsWith(month));const days=new Map(daily.filter(r=>r.work_date.startsWith(month)).map(r=>[r.work_date,r]));let revenue=0,count=0,pending=0,km=0,fuel=0,tolls=0;for(const r of items){if(billable(r)){revenue+=r.cents*r.qty;count+=r.qty}if(r.status!=="annulee"&&!billable(r))pending++;if(r.status!=="annulee"){if(!days.has(r.date)){km+=r.km;fuel+=costs(r)}tolls+=r.tolls}}for(const r of days.values()){km+=r.distance_m/1000;fuel+=travelFuel(r)}return{revenue,count,pending,km,fuel,tolls,net:revenue-fuel-tolls}}
function frenchDate(s){const m=s.match(/(\d{2})\s*[\/.\-]\s*(\d{2})\s*[\/.\-]\s*(\d{4}|\d{2})\b/);if(!m)return "";try{return iso((m[3].length===2?"20"+m[3]:m[3])+"-"+m[2]+"-"+m[1])}catch{return ""}}
// Les libellés Praxedo peuvent contenir des accents UTF-8 lus en Windows-1252.
const mojibakePairs=Array.from("ÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸàâäçéèêëîïôöùûüÿŒœ",c=>[new TextDecoder("windows-1252").decode(new TextEncoder().encode(c)),c]);
function repairPraxedoText(v){let text=String(v??"");for(const [broken,correct] of mojibakePairs)if(broken!==correct)text=text.split(broken).join(correct);return text.replace(/\bRÃpublique\b/gi,"République")}
function cleanLine(v){return v.trim().replace(/^[\W_]+(?=[\p{L}\d])/u,"").replace(/\s*[>›»]+\s*$/u,"").trim()}
function blankJob(fields={}){return {id:newId(),date:"",endDate:"",start:"",end:"",type:"Lot 1 RCC UIEST",client:"",address:"",city:"",ref:"",nd:"",status:"realisee",qty:1,cents:null,km:0,tolls:0,cons:null,fuelPrice:null,detail:"",...fields}}
function parseText(raw,fallback){if(typeof raw!=="string"||raw.length>100000)throw Error("Texte trop long");const norm=repairPraxedoText(raw).replace(/\r/g,"").replace(/\u00a0/g," ");const pattern=/\bLot\s*[1Il]\s*R[Cc][Cce]\s*UIEST\b/gi,matches=[...norm.matchAll(pattern)];return matches.map((m,i)=>{
 const text=norm.slice(m.index+m[0].length,i+1<matches.length?matches[i+1].index:norm.length),dates=[...text.matchAll(/(\d{2}\s*[\/.\-]\s*\d{2}\s*[\/.\-]\s*(?:\d{4}|\d{2}))\s+(\d{1,2})\s*[:hH]\s*(\d{2})/g)];
 const dt=dates[0]?frenchDate(dates[0][1]):fallback,ed=dates[1]?frenchDate(dates[1][1]):dt,format=x=>x?x[2].padStart(2,"0")+":"+x[3]:"";
 const last=dates[dates.length>1?1:0],body=last?text.slice(last.index+last[0].length):text;
 const arr=body.split("\n").map(cleanLine).filter(v=>v&&!/^\d{1,2}\s*:\s*\d{2}$/.test(v)&&!/^[-–›<>]+$/.test(v)&&!/^réalis[ée]e?$/i.test(v));
 const addressIndex=arr.findIndex(v=>/^\d{1,4}\s*[, ]/.test(v)&&/\p{L}/u.test(v)),refIndex=arr.findIndex(v=>/\bPT\s*\d/i.test(v));
 const city=addressIndex>=0?(arr[addressIndex+1]??""):"",addr=addressIndex>=0?arr[addressIndex]:"",client=addressIndex>0?arr.slice(0,addressIndex).join(" "):arr[0]??"",ref=refIndex>=0?arr.slice(refIndex,refIndex+2).join(" "):"";
 const nd=body.match(/\bND\s*[:=-]?\s*(0[1-9](?:[ .-]?\d{2}){4})\b/i)?.[1]??"";
 return blankJob({date:dt||"",endDate:ed||dt||"",start:format(dates[0]),end:format(dates[1]),client:client.slice(0,150),address:addr.slice(0,250),city:city.slice(0,100),ref:ref.slice(0,250),nd})})}
function parseDetails(raw){
 raw=repairPraxedoText(raw);
 const lines=raw.split(/\r?\n/).map(cleanLine).filter(Boolean);
 const ref=raw.match(/\bRef\s*int\s*[:=]?\s*([A-Z|][A-Z0-9|.-]{4,})/i)?.[1]?.replace(/^\|/,"I")??"";
 const nd=raw.match(/\bND\s*[:=-]?\s*(0[1-9](?:[ .-]?\d{2}){4})\b/i)?.[1]?.replace(/\D/g,"")??"";
 let client=lines.map(l=>l.match(/^Client\s*[:|]?\s+(.+)$/i)?.[1]).find(v=>v&&/\p{L}{2,}/u.test(v)&&!/^["“”«»^]/u.test(v))??"";
 if(!client){const i=lines.findIndex(l=>/^Client$/i.test(l));if(i>=0&&lines[i+1]&&!/^(?:client|ND|RE PC|coordonn)/i.test(lines[i+1]))client=lines[i+1]}
 const addressIndex=lines.findIndex(l=>/^Adresse$/i.test(l));let address="",city="";
 if(addressIndex>=0){address=(lines[addressIndex+1]??"").replace(/\s+(?:BR\s+)?[©®»‹›]+.*$/u,"").replace(/\bR(?:Ã©|A)publique\b/gi,"République").trim();city=lines[addressIndex+2]??"";if(!/^\d{5}\s+\p{L}/u.test(city))city="";if(!/^\d{1,5}\b/.test(address))address=""}
 let type=lines.find(l=>/^(?:PROD[ _.-]+FTTH|SAV\s+FTTH)/i.test(l))??"";type=type.replace(/\s*[“”«»^].*$/u,"").trim();if(/^PROD/i.test(type))type=type.split(/\s+/)[0].replace(/[.-]/g,"_");
 if(!type){if(/^PMS/i.test(ref))type="SAV FTTH";else if(/^IQ[LF]/i.test(ref))type="IQL / IQF";else if(/\bPLP\b/i.test(raw))type="PLP";else type="Détails Orange"}
 const pt=lines.filter(l=>/\bPT\s*\d{3,}/i.test(l)).join(" ").slice(0,200);
 const suggestion=suggestBpu({type:type.replace(/_/g," "),ref:ref.replace(/^(IQ[LF])FTH\d+.*/i,"$1").replace(/^PMSFTH\d+.*/i,"PMS")});
 return {type:type.slice(0,200),client:client.slice(0,150),address:address.slice(0,250),city:city.slice(0,100),ref:ref.slice(0,250),nd,detail:pt?"RE PC : "+pt:"",bpu:suggestion};
}
function parseArticles(raw){
 const lines=raw.split(/\r?\n/).map(cleanLine).filter(Boolean),items=[];let current=null;
 for(const l of lines){const token=l.match(/^([A-Z][A-Z0-9_]{2,12})(?:\s+contrat\s+RCC)?\s*$/i)?.[1]?.toUpperCase();
  if(token&&Object.hasOwn(BPU,token)&&!["ZERO","PLP_PSER","F03_LSJT"].includes(token)){if(current?.code===token&&current.qty===null)continue;current={code:canonicalBpu(token),qty:null};items.push(current);continue}
  const quantity=l.match(/^[(\[]?\s*(\d{1,3})\s*[)\]]?$/);if(current&&current.qty===null&&quantity){const q=Number(quantity[1]);if(q>0)current.qty=q;current=null;continue}
  if(/^(?:D3\b|_?\d{5,}|Articles|Total|TVA)/i.test(l))current=null;
 }
 return items;
}
function parseCapture(raw,fallback){if(typeof raw!=="string"||raw.length>100000)throw Error("Texte trop long");raw=repairPraxedoText(raw);const rows=parseText(raw,fallback);if(rows.length)return {kind:"planning",rows};
 if(/\b(?:Mes\s+articles|Articles\s+de\s+l.intervention)\b/i.test(raw)){return {kind:"articles",items:parseArticles(raw)}}
 if(/\bRef\s*int\b/i.test(raw)&&/\b(?:Adresse|Client|ND)\b/i.test(raw)||/\bD[ée]tails\b/i.test(raw)&&/\bAdresse\b/i.test(raw)){return {kind:"details",data:parseDetails(raw)}}
 return {kind:"unknown"};
}
function genericType(t){return ["","lot 1 rcc uiest","details orange"].includes(normalized(t))}
function detailMatches(a,b){if(a.source==="handwritten")return false;const x=identity(a),y=identity(b);if((x.ref&&y.ref&&x.ref!==y.ref)||(x.nd&&y.nd&&x.nd!==y.nd)||(x.client&&y.client&&x.client!==y.client))return false;return same(x.ref,y.ref)||same(x.nd,y.nd)||same(x.client,y.client)}
function mergeDetails(r,d){const out={...r};for(const k of ["client","address","city","ref","nd","detail","bpu"])if(!out[k]&&d[k])out[k]=d[k];if(genericType(out.type)&&d.type&&!genericType(d.type))out.type=d.type;return out}
function articleValues(items,price){
 if(!items.length||items.some(x=>!Object.hasOwn(BPU,x.code)||!Number.isInteger(x.qty)||x.qty<1||x.qty>1000))throw Error("Vérifie chaque code et quantité BPU.");
 const values=items.map(x=>price(x.code));return {bpu:items[0].code,cents:values.some(v=>v===null||v===undefined)?null:items.reduce((sum,x,i)=>sum+x.qty*values[i],0),label:items.map(x=>x.code+" × "+x.qty).join(" + ")}
}
function fingerprint(r){if(r.source==="handwritten")return [r.date,"handwritten",r.type].map(v=>String(v).toLowerCase().trim()).join("|");return [r.date,r.start,r.type,r.client,r.address,r.ref].map(s=>String(s??"").trim().toLowerCase()).join("|")}

// Les captures peuvent se chevaucher ; ne pas assimiler deux RDV distincts chez le même client.
const IMPORT_SEPARATOR="\n\n--- CAPTURE ---\n\n";
function parseImportText(raw,fallback){return String(raw).split(/\n\s*--- CAPTURE ---\s*\n/).flatMap(part=>parseText(part,fallback))}
function normalized(v){return repairPraxedoText(v).normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim().replace(/\s+/g," ")}
const compact=v=>normalized(v).replace(/ /g,"");
function importRef(r){const ref=compact(r.ref);return /\d{3,}/.test(ref)?ref:""}
function importPT(r){return normalized(r.ref).match(/\bpt\s*(\d{3,})\b/)?.[1]??""}
function identity(r){return {ref:importRef(r),pt:importPT(r),nd:String(r.nd??"").replace(/\D/g,""),client:normalized(r.client),address:normalized(r.address),city:normalized(r.city),type:normalized(r.type),bpu:canonicalBpu(r.bpu??"")}}
function same(a,b){return !!a&&a===b}
function importMatch(a,b){
 if(a.source==="handwritten"||b.source==="handwritten"||!a.date||a.date!==b.date)return "";
 const x=identity(a),y=identity(b),sameSlot=same(a.start,b.start),differentSlot=!!a.start&&!!b.start&&a.start!==b.start;
 const sameRef=same(x.ref,y.ref),samePT=same(x.pt,y.pt),sameND=same(x.nd,y.nd),sameClient=same(x.client,y.client),sameAddress=same(x.address,y.address)&&(!x.city||!y.city||x.city===y.city);
 const conflicts=(x.pt&&y.pt&&x.pt!==y.pt)||(x.nd&&y.nd&&x.nd!==y.nd)||(x.type&&y.type&&x.type!==y.type&&!genericType(a.type)&&!genericType(b.type))||(x.ref&&y.ref&&x.ref!==y.ref&&!samePT)||(x.address&&y.address&&!sameAddress);
 if(!differentSlot&&!conflicts&&sameSlot&&(sameClient||sameRef||(samePT&&(sameClient||sameAddress||sameND))||((sameClient||sameND)&&sameAddress&&(!x.ref||!y.ref||sameRef||samePT))))return "duplicate";
 if(!a.start&&!b.start&&!conflicts&&sameRef&&sameClient&&sameAddress)return "possible";
 if(sameRef||samePT||sameND||(!differentSlot&&(sameClient||sameAddress&&sameSlot)))return "possible";
 return "";
}
function importKey(r){const i=identity(r);if(!r.start||!(i.ref||i.nd||i.client))return null;return JSON.stringify([r.date,r.start,i.client||i.ref||i.nd])}
function uniqueImports(incoming,existing=[]){const kept=[];let skipped=0;for(const r of incoming){if([...existing,...kept].some(x=>importMatch(r,x)==="duplicate"))skipped++;else kept.push(r)}return {kept,skipped}}
const api={BPU,canonicalBpu,bpuCents,suggestBpu,statuses,iso,num,row,billable,totals,travel,rate,rateOrder,ratesAt,travelFuel,travelLiters,routeJobs,routeSignature,potential,DEPARTURE,CONSUMPTION,FUEL_CENTS,parseText,parseImportText,parseCapture,parseArticles,parseDetails,blankJob,detailMatches,mergeDetails,genericType,articleValues,IMPORT_SEPARATOR,importMatch,importKey,uniqueImports,fingerprint,newId};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.Fayan=api;
})(typeof globalThis!=="undefined"?globalThis:this);