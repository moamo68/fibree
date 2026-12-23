(function(root){"use strict";
const BPU=Object.freeze({
  LSA1:{label:"Pavillon aérien",cents:12600},
  LSOU1:{label:"Pavillon souterrain",cents:10000},
  LSIM1:{label:"Immeuble",cents:5100},
  PMS:{label:"PMS",cents:4700},
  PLP1:{label:"PLP",cents:3600},
  PSER1:{label:"PSER",cents:1400},
  PLP_PSER:{label:"PLP + PSER",cents:5000},
  SAVA1:{label:"SAV simple",cents:2700},
  SANR:{label:"SANR (FOMATEL)",cents:4500},
  F03_LSJT:{label:"F03 / LSJT",cents:400}
});
function suggestBpu(r){const s=[r.type,r.ref,r.detail].filter(Boolean).join(" ").toUpperCase();
 if(/\bPMS(?:FTH)?\b/.test(s))return "PMS";
 if(/\b(?:LSA1|LSAF1)\b/.test(s))return "LSA1";
 if(/\bLSOU1\b/.test(s))return "LSOU1";
 if(/\b(?:LSIM1|IQL|IQF)\b/.test(s))return "LSIM1";
 const plp=/\b(?:PLP1?|PLPF1?)\b/.test(s),pser=/\bPSER1?\b/.test(s);
 if(plp&&pser)return "PLP_PSER";if(plp)return "PLP1";if(pser)return "PSER1";
 if(/\bSANR\b/.test(s))return "SANR";
 if(/\b(?:SAV|SAVA1)\b/.test(s))return "SAVA1";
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
const HAND_CODES=Object.freeze({IQL:"LSIM1",IQF:"LSIM1",LSIM1:"LSIM1",LSA1:"LSA1",LSOU1:"LSOU1",PMS:"PMS",PLP:"PLP1",PLP1:"PLP1",PSER:"PSER1",PSER1:"PSER1","PLP + PSER":"PLP_PSER",SAV:"SAVA1",SAVA:"SAVA1",SAVA1:"SAVA1",SANR:"SANR",F03:"F03_LSJT",LSJT:"F03_LSJT"});
function handCode(raw){const code=String(raw).toUpperCase().trim().replace(/\s*\+\s*/g," + ");return Object.hasOwn(HAND_CODES,code)?HAND_CODES[code]:""}
function handDraft(date,code,qty){code=String(code).toUpperCase().trim().replace(/\s*\+\s*/g," + ");const bpu=handCode(code);return {id:newId(),date,endDate:date,start:"",end:"",type:"Relevé manuscrit · "+code,client:"",address:"",city:"",ref:"",nd:"",detail:"Quantité groupée, relevé manuscrit",status:"realisee",qty,cents:bpu?BPU[bpu].cents:null,bpu,km:0,tolls:0,cons:null,fuelPrice:null,source:"handwritten"}}
function handQuantity(raw){const v=raw.trim();if(!v)return 1;if(/^1{2,}$/.test(v))return "";if(/^\d{1,3}$/.test(v)&&Number(v)>0)return Number(v);const strokes=v.replace(/\s/g,"");if(/^[IiLl|/\\]+$/.test(strokes))return strokes.length;return ""}
function parseHandwritten(raw,month){if(typeof raw!=="string"||raw.length>100000)throw Error("Texte trop long");if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error("Choisis le mois du relevé.");
 const results=[],warnings=[],days=["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"];let date="";
 const codes=Object.keys(HAND_CODES).sort((a,b)=>b.length-a.length).map(x=>x.replace(/\s*\+\s*/g,"\\s*\\+\\s*")).join("|");
 const codeRx=new RegExp("^("+codes+")(?=$|\\s|[:=/])/?\\s*[:=]?\\s*(.*)$","i");
 for(const line0 of raw.replace(/\r/g,"").split("\n")){let line=line0.trim();if(!line)continue;
  if(/^---+/.test(line)){date="";continue}
  const head=line.match(/^(dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)\s*[,.:–-]?\s*(\d{1,2})(?:[/.](\d{1,2})(?:[/.](\d{4}))?)?\b\s*[:–-]?\s*(.*)$/i);
  const isoHead=line.match(/^(\d{4}-\d{2}-\d{2})\s*[:–-]?\s*(.*)$/);
  const shortHead=line.match(/^(\d{1,2})[/.](\d{1,2})(?:[/.](\d{4}))?\s*[:–-]?\s*(.*)$/);
  if(head||isoHead||shortHead){try{if(head){date=iso((head[4]||month.slice(0,4))+"-"+(head[3]?head[3].padStart(2,"0"):month.slice(5))+"-"+head[2].padStart(2,"0"));if(days[new Date(date+"T12:00:00Z").getUTCDay()]!==head[1].toLowerCase())warnings.push("Jour de semaine à vérifier : "+line0);line=head[5]}else if(isoHead){date=iso(isoHead[1]);line=isoHead[2]}else{date=iso((shortHead[3]||month.slice(0,4))+"-"+shortHead[2].padStart(2,"0")+"-"+shortHead[1].padStart(2,"0"));line=shortHead[4]}}catch{warnings.push("Date à vérifier : "+line0);date="";continue}if(!line.trim())continue}
  const parts=line.split(new RegExp("\\s+/\\s+(?=(?:"+codes+")(?=$|\\s|[:=]))","i"));
  for(const part of parts){const m=part.trim().match(codeRx);if(!m){warnings.push("Ligne à lire sur la photo : "+part.trim());continue}if(!date){warnings.push("Date manquante : "+part.trim());continue}const code=m[1].toUpperCase().replace(/\s*\+\s*/g," + "),qty=handQuantity(m[2]);if(qty==="")warnings.push("Quantité à vérifier : "+fmtHand(date)+" · "+part);results.push(handDraft(date,code,qty))}
 }
 return {rows:results,warnings};
}
function fmtHand(date){return date.slice(8)+"/"+date.slice(5,7)}
function fingerprint(r){if(r.source==="handwritten")return [r.date,"handwritten",r.type].map(v=>String(v).toLowerCase().trim()).join("|");return [r.date,r.start,r.type,r.client,r.address,r.ref].map(s=>String(s??"").trim().toLowerCase()).join("|")}
const api={BPU,suggestBpu,statuses,iso,num,row,billable,totals,travel,rate,rateOrder,ratesAt,travelFuel,travelLiters,routeJobs,routeSignature,potential,DEPARTURE,CONSUMPTION,FUEL_CENTS,parseText,parseHandwritten,handDraft,handCode,HAND_CODES,fingerprint,newId};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.Fayan=api;
})(typeof globalThis!=="undefined"?globalThis:this);