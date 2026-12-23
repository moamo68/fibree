(function(root){"use strict";
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function get(path,params,fetcher){const url=new URL("https://data.geopf.fr/"+path);url.search=new URLSearchParams(params);const response=await fetcher(url.toString(),{signal:AbortSignal.timeout(25000),cache:"no-store",referrerPolicy:"no-referrer"});if(!response.ok)throw Error("Service IGN indisponible ("+response.status+"). Saisis les kilomètres manuellement.");return response.json()}
async function calculate(jobs,departure,fetcher=fetch,progress=()=>{}){
 if(!jobs.length)throw Error("Aucune intervention pour calculer le trajet.");
 const addresses=[departure,...jobs.map((j,i)=>{if(!j.address?.trim()||!j.city?.trim())throw Error("Adresse manquante pour l’intervention "+(i+1)+". Complète-la ou saisis les kilomètres.");return j.address+", "+j.city})];
 const points=[],cache=new Map();
 for(let i=0;i<addresses.length;i++){const address=addresses[i];progress("Recherche de l’adresse "+(i+1)+"/"+addresses.length+"…");if(cache.has(address)){points.push(cache.get(address));continue}const data=await get("geocodage/search",{q:address,index:"address",limit:"1"},fetcher);const f=data.features?.[0],p=f?.properties,coords=f?.geometry?.coordinates;const number=address.match(/^\s*(\d+)/)?.[1];if(!p||p.score<.65||!["street","housenumber"].includes(p.type)||(number&&String(p.housenumber??"").match(/^\d+/)?.[0]!==number)||!Array.isArray(coords)||coords.length!==2||!coords.every(Number.isFinite))throw Error("Adresse "+(i+1)+" non reconnue avec assez de précision. Vérifie-la ou saisis les kilomètres.");const point=coords.join(",");cache.set(address,point);points.push(point);await pause(250)}
 progress("Calcul de l’aller-retour…");
 // Cap each request to 8 destinations; keep the chronological order.
 const stops=[...points,points[0]];let distance=0;
 for(let i=0;i<stops.length-1;i+=8){const section=stops.slice(i,i+9);if(section.every(p=>p===section[0]))continue;const data=await get("navigation/itineraire",{resource:"bdtopo-osrm",start:section[0],end:section.at(-1),...(section.length>2?{intermediates:section.slice(1,-1).join("|")} : {}),profile:"car",optimization:"fastest",getSteps:"false",getBbox:"false",distanceUnit:"meter"},fetcher);if(data.distanceUnit!=="meter"||!Number.isFinite(data.distance)||data.distance<0)throw Error("Distance IGN invalide.");distance+=data.distance;await pause(250)}
 return Math.round(distance);
}
const api={calculate};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.FayanRoute=api;
})(typeof globalThis!=="undefined"?globalThis:this);
