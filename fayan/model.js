(function(root){"use strict";
const BPU=Object.freeze({
  LSA1:{label:"Pavillon aérien 1",cents:14625},
  LSA2:{label:"Pavillon aérien 2",cents:13163},
  LSOU1:{label:"Pavillon souterrain 1",cents:11025},
  LSOU2:{label:"Pavillon souterrain 2",cents:9900},
  LSIM1:{label:"Immeuble 1",cents:5625},
  LSIM2:{label:"Immeuble 2",cents:5063},
  SAVA1:{label:"SAV 1",cents:3713},
  SAVA2:{label:"SAV 2",cents:3319},
  SANR:{label:"SAV sans rendez-vous",cents:3375},
  PLPF1:{label:"PLP façade 1",cents:4359},
  PLPF2:{label:"PLP façade 2",cents:3923},
  CPLP1:{label:"CPLP 1",cents:4050},
  CPLP2:{label:"CPLP 2",cents:3645},
  PLPM1:{label:"PLPM 1",cents:3234},
  PLPM2:{label:"PLPM 2",cents:2911},
  PLPE1:{label:"PLPE 1",cents:5653},
  PLPS:{label:"PLPS",cents:1547},
  PSER1:{label:"PSER 1",cents:4444},
  PSER2:{label:"PSER 2",cents:3994},
  RPLP1:{label:"RPLP 1",cents:2925},
  ETUTC:{label:"ETUTC",cents:5231},
  ETCFO:{label:"ETCFO",cents:3797},
  ISES1:{label:"ISES 1",cents:3713},
  ISES2:{label:"ISES 2",cents:3341},
  SVSS1:{label:"SVSS 1",cents:4444},
  RCRR:{label:"RCRR",cents:1125},
  ZERO:{label:"ZERO",cents:0},
  PLP_PSER:{label:"PLPF1 + PSER1",cents:8804},
  F03_LSJT:{label:"F03 / LSJT (à confirmer)",cents:null},
  PMS:{label:"SAV / PMS (SAVA1 par défaut)",cents:3713},
  PLP1:{label:"PLP (PLPF1 par défaut)",cents:4359}
});
const BPU_ALIASES=Object.freeze({PMS:"SAVA1",PLP1:"PLPF1"});
function canonicalBpu(code){return BPU_ALIASES[code]??code}
function bpuCents(code,overrides={}){const key=canonicalBpu(code);return Object.hasOwn(overrides,key)?overrides[key]:BPU[key]?.cents??null}
function suggestBpu(r){const s=[r.type,r.ref,r.detail].filter(Boolean).join(" ").toUpperCase();
 if(/\bSANR(?:FTH)?\b|\bSAV\s+SANS\s+(?:RDV|RENDEZ[ -]VOUS)\b/.test(s))return "SANR";
 if(/\bSAVA2(?:FTH)?\b/.test(s))return "SAVA2";
 if(/\bSAVA1(?:FTH)?\b/.test(s))return "SAVA1";
 if(/\b(?:PMS(?:FTH)?|SAV|SAVA(?:FTH)?)\b/.test(s))return "PMS";
 if(/\b(?:PLP1?|PLPF1)\b/.test(s)&&/\bPSER1?\b/.test(s))return "PLP_PSER";
 for(const code of Object.keys(BPU).filter(k=>!["PMS","PLP1","PLP_PSER","F03_LSJT","SAVA1","SAVA2","SANR"].includes(k))){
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
function frenchDate(s){const m=s.match(/(\d{2})[\/.\-](\d{2})[\/.\-](\d{4})/);if(!m)return "";try{return iso(m[3]+"-"+m[2]+"-"+m[1])}catch{return ""}}
function parseText(raw,fallback){if(typeof raw!=="string"||raw.length>100000)throw Error("Texte trop long");const norm=raw.replace(/\r/g,"").replace(/\u00a0/g," ");const pattern=/\bLot\s*[1Il]\s*R[Cc][Cce]\s*UIEST\b/gi;const matches=[...norm.matchAll(pattern)];const chunks=matches.length?matches.map((m,i)=>({label:m[0],text:norm.slice(m.index+m[0].length,i+1<matches.length?matches[i+1].index:norm.length)})):[];return chunks.map(({label,text})=>{const dates=[...text.matchAll(/(\d{2}[\/.\-]\d{2}[\/.\-]\d{4})\s+(\d{1,2})\s*[:hH]\s*(\d{2})/g)];const dt=dates[0]?frenchDate(dates[0][1]):fallback,ed=dates[1]?frenchDate(dates[1][1]):dt;const format=m=>m?m[2].padStart(2,"0")+":"+m[3]:"";let body=dates.length?text.slice(dates[dates.length>1?1:0].index+dates[dates.length>1?1:0][0].length):text;let arr=body.split("\n").map(v=>v.trim().replace(/^[\W_]+(?=[\p{L}\d])/u,"")).filter(v=>v&&!/^\d{1,2}\s*:\s*\d{2}$/.test(v)&&!/^[-–›<>]+$/.test(v));const addressIndex=arr.findIndex(v=>/^\d{1,4}\s*[, ]/.test(v)&&/\p{L}/u.test(v));const refIndex=arr.findIndex(v=>/\bPT\s*\d/i.test(v));const city=addressIndex>=0?(arr[addressIndex+1]??""):"";const addr=addressIndex>=0?arr[addressIndex]:"";const client=addressIndex>0?arr.slice(0,addressIndex).join(" "):arr[0]??"";const ref=refIndex>=0?arr.slice(refIndex,refIndex+2).join(" "):"";const nd=body.match(/\bND\s*[:=-]?\s*(0[1-9](?:[ .-]?\d{2}){4})\b/i)?.[1]??"";return{id:newId(),date:dt||fallback||"",endDate:ed||dt||fallback||"",start:format(dates[0]),end:format(dates[1]),type:label,client:client.slice(0,150),address:addr.slice(0,250),city:city.slice(0,100),ref:ref.slice(0,250),nd,status:"realisee",qty:1,cents:null,km:0,tolls:0,cons:null,fuelPrice:null,detail:""}})}
function fingerprint(r){if(r.source==="handwritten")return [r.date,"handwritten",r.type].map(v=>String(v).toLowerCase().trim()).join("|");return [r.date,r.start,r.type,r.client,r.address,r.ref].map(s=>String(s??"").trim().toLowerCase()).join("|")}
const api={BPU,canonicalBpu,bpuCents,suggestBpu,statuses,iso,num,row,billable,totals,travel,rate,rateOrder,ratesAt,travelFuel,travelLiters,routeJobs,routeSignature,potential,DEPARTURE,CONSUMPTION,FUEL_CENTS,parseText,fingerprint,newId};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.Fayan=api;
})(typeof globalThis!=="undefined"?globalThis:this);