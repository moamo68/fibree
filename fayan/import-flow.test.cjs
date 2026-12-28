const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),{webcrypto}=require("node:crypto"),M=require("./model.js");
const app=fs.readFileSync(require.resolve("./app.js"),"utf8"),script=app.slice(app.indexOf("function withTariffs("),app.indexOf("(async()=>{setBusy(true);"));
const entry=(day,time,end,client,street,ref)=>["Lot 1 RCC UIEST",day+" "+time,day+" "+end,client,street,"Strasbourg",ref,"PMSFTH"].join("\n");
const a=entry("28/12/2026","08:00","10:00","Client Exemple","12, Rue École","ABC PT 12345"),b=entry("28/12/2026","11:00","12:00","Autre Exemple","18 Rue Test","DEF PT 99999"),c=entry("29/12/2026","09:00","10:00","Troisième Exemple","20 Rue Test","GHI PT 88888");
const fixture={"a.png":a,"b.jpg":a.replace("Rue École","RUE ECOLE")+"\n"+b,"c.webp":c,"error.png":null,"again.png":a};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check){for(let i=0;i<200;i++){if(check())return;await pause(5)}throw Error("Délai de test dépassé")}
test("lot OCR : chevauchement, erreur isolée, ajout aux brouillons, historique et dates",async()=>{
 const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,{value:"",hidden:false,open:false,querySelector:()=>null,scrollIntoView:()=>{}});return nodes.get(id)};
 let listener,activeGeneration=0,displayCount=0,saved=[],removed=[],toasts=[],screens=[],pending=null;
 const frame=$("ocrFrame");frame.removeAttribute=()=>{activeGeneration++};frame.contentWindow={postMessage({id,file}){const g=activeGeneration;setTimeout(()=>{if(g===activeGeneration)listener({source:frame.contentWindow,data:{id,kind:fixture[file.name]==null?"error":"result",value:fixture[file.name]??"image illisible"}})},0)}};
 Object.defineProperty(frame,"src",{set(){const g=++activeGeneration;setTimeout(()=>{if(g===activeGeneration)listener({source:frame.contentWindow,data:{kind:"ready"}})},0)}});
 $("fallbackDate").value="2026-12-28";$("captureFuel").value="2.20";
 const context=vm.createContext({M,$,crypto:webcrypto,TextEncoder,Uint8Array,setTimeout,clearTimeout,console,today:()=>"2026-12-28",user:{id:"test"},busy:false,drafts:[],rows:[],archived:[],daily:[],rates:[],scanBatch:null,scanId:null,scanFile:null,scanReady:false,scanTimer:null,captureFuelDate:null,calendarDay:"2026-12-28",month:"2026-12",travelDirty:false,
 window:{addEventListener:(type,fn)=>{listener=fn}},tariff:code=>M.bpuCents(code),fmt:x=>x,text:(id,msg)=>$(id).textContent=msg,toast:msg=>toasts.push(msg),confirm:()=>true,updateDraftProgress:()=>{},displayDrafts:()=>displayCount++,render:()=>{},show:page=>screens.push(page),travelPreview:()=>{},
 C:{createMany:async items=>{for(const r of items)if(![...saved,...removed].some(x=>x.id===r.id))saved.push(r)}},loadJobs:async()=>{context.rows=[...saved];context.archived=[...removed]},operation:fn=>{pending=fn()}
 });
 vm.runInContext(script,context);
 const select=(...names)=>$("imageInput").onchange({target:{files:names.map(name=>({name,size:100,type:name.endsWith(".jpg")?"image/jpeg":name.endsWith(".webp")?"image/webp":name.endsWith(".pdf")?"application/pdf":"image/png"})),value:"selected"}});
 select("a.png","error.png","b.jpg","bad.pdf");await until(()=>context.scanBatch===null);
 assert.equal(context.drafts.length,2);assert.match($("scanStatus").textContent,/2 \/ 3 capture\(s\) lue\(s\)/);assert.match($("scanStatus").textContent,/1 doublon/);assert.match($("scanDetails").textContent,/error.png/);assert.match($("scanDetails").textContent,/bad.pdf/);
 context.drafts[0].reviewed=true;select("c.webp");await until(()=>context.scanBatch===null);assert.equal(context.drafts.length,3);assert.equal(context.drafts[0].reviewed,true);
 context.drafts.forEach(r=>r.reviewed=true);$("saveDrafts").onclick();await pending;assert.equal(saved.length,3);assert.ok(saved.every(r=>r.id.startsWith("import-")));assert.equal(screens.at(-1),"calendar");assert.equal(context.calendarDay,"2026-12-29");assert.equal(context.travelDirty,false);
 removed.push(saved.shift());select("again.png");await until(()=>context.scanBatch===null);assert.equal(context.drafts.length,1);context.drafts[0].reviewed=true;$("saveDrafts").onclick();await pending;assert.equal(saved.length+removed.length,3);assert.match(toasts.at(-1),/1 doublon/);assert.equal(context.drafts.length,0);
 assert.ok(displayCount>=4);
});
