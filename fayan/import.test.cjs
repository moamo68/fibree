const {chromium}=require("playwright"),assert=require("node:assert/strict"),{createServer}=require("node:http"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8"};
const server=createServer((req,res)=>{try{const u=new URL(req.url,"http://127.0.0.1"),p=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));if(!p.startsWith(root+path.sep))throw Error("path");res.setHeader("Content-Type",types[path.extname(p)]||"text/plain");res.end(fs.readFileSync(p))}catch(e){res.statusCode=404;res.end("Not found")}});
const entry=(day,time,end,client,street,ref)=>["Lot 1 RCC UIEST",day+" "+time,day+" "+end,client,street,"Strasbourg",ref,"PMSFTH"].join("\n");
const a=entry("28/12/2026","08:00","10:00","Client Exemple","12, Rue École","ABC PT 12345"),b=entry("28/12/2026","11:00","12:00","Autre Exemple","18 Rue Test","DEF PT 99999"),c=entry("29/12/2026","09:00","10:00","Troisième Exemple","20 Rue Test","GHI PT 88888");
const fixture={"a.png":a,"b.jpg":a.replace("Rue École","RUE Ã‰COLE")+"\n"+b,"c.webp":c,"error.png":null,"again.png":a,"plan.png":"Lot 1 RCC UIEST\nRendez-vous : 30/12/26 08:15\nAvant : 30/12/26 10:15\nClient Fictif\nRÉALISÉE","detail.png":"Détails\nPROD_FTTH_IMM_EST_PCF\nRefint: IQLFTH12345678\nND: 0300000000\nAdresse\n1, Rue Exemple\n67000 Strasbourg\nClient Client Fictif >","article.png":"Mes articles\nLSIM1 contrat RCC\nLSIM1\n1\nLSIMP\nLSIMP\n1","article2.png":"Mes articles\nCPLP1 contrat RCC\nCPLP1\n1"};
const cloud=`window.testStore=new Map();window.FayanCloud={
 session:async()=>({id:"test"}),onLogout:()=>{},list:async()=>Array.from(testStore.values()),listTravel:async()=>[],listRates:async()=>[],listBpu:async()=>[],createMany:async rows=>{for(const r of rows)if(!testStore.has(r.id))testStore.set(r.id,{job_id:r.id,payload:r,archived_at:null})},put:async r=>{testStore.set(r.id,{job_id:r.id,payload:r,archived_at:null})},logout:async()=>{}
};`;
const frame=`<!doctype html><meta charset="utf-8"><script>const fixtures=${JSON.stringify(fixture)};addEventListener("message",e=>{if(e.source!==parent||e.data?.kind!=="scan")return;const {id,file}=e.data;const raw=fixtures[file.name];parent.postMessage({id,kind:raw==null?"error":"result",value:raw??"image illisible"},"*")});parent.postMessage({kind:"ready"},"*")</script>`;
const files=(...names)=>names.map(name=>({name,mimeType:name.endsWith(".jpg")?"image/jpeg":name.endsWith(".webp")?"image/webp":name.endsWith(".pdf")?"application/pdf":"image/png",buffer:Buffer.from("fake-test-image-"+name)}));
(async()=>{await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;try{
 browser=await chromium.launch({headless:true,args:["--no-sandbox"],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 for(const width of [320,412,768]){
 const p=await browser.newPage({viewport:{width,height:820}}),errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
 await p.route("https://cdn.jsdelivr.net/**",r=>r.abort());await p.route("**/fayan/cloud.js?*",r=>r.fulfill({contentType:"text/javascript",body:cloud}));await p.route("**/fayan/ocr-frame.html?*",r=>r.fulfill({contentType:"text/html; charset=utf-8",body:frame}));
 await p.goto("http://127.0.0.1:"+server.address().port+"/");await p.locator("#dashboard").waitFor({state:"visible"});await p.locator('[data-page="importer"]').click();
 assert.equal(await p.locator("#imageInput").evaluate(e=>e.multiple),true);
 await p.locator("#imageInput").setInputFiles(files("a.png","error.png","b.jpg","bad.pdf"));
 await p.waitForFunction(()=>document.querySelector("#scanStatus").textContent.includes("2 / 3 capture(s) lue(s)"));
 assert.equal(await p.locator(".draft").count(),2,await p.locator("#drafts").innerText());assert.match(await p.locator("#scanStatus").textContent(),/1 doublon/);assert.match(await p.locator("#scanDetails").textContent(),/error.png/);assert.match(await p.locator("#scanDetails").textContent(),/bad.pdf/);
 assert.equal(await p.locator("#saveDrafts").isDisabled(),true);
 await p.locator(".draft").first().locator('input[type="checkbox"]').check();
 await p.locator("#imageInput").setInputFiles(files("c.webp"));
 await p.waitForFunction(()=>document.querySelector("#scanStatus").textContent.includes("1 / 1 capture(s) lue(s)"));
 assert.equal(await p.locator(".draft").count(),3);assert.equal(await p.locator(".draft").first().locator('input[type="checkbox"]').isChecked(),true);assert.equal(await p.locator("#captureFuel").isVisible(),false);
 await p.locator(".draft").nth(1).locator('input[type="checkbox"]').check();
 await p.locator(".draft").nth(2).locator('input[type="checkbox"]').check();
 await p.locator("#saveDrafts").click();await p.locator("#calendar").waitFor({state:"visible"});assert.equal(await p.evaluate(()=>testStore.size),3);
 assert.equal(await p.evaluate(()=>Array.from(testStore.values()).filter(r=>r.payload.date==="2026-12-28").length),2);
 assert.ok(await p.evaluate(()=>Array.from(testStore.keys()).every(id=>id.startsWith("import-"))));
 await p.evaluate(()=>{const first=testStore.values().next().value;first.archived_at="2026-12-30"});
 await p.locator('[data-page="importer"]').click();await p.locator("#imageInput").setInputFiles(files("again.png"));
 await p.waitForFunction(()=>document.querySelector("#scanStatus").textContent.includes("1 / 1 capture(s) lue(s)"));await p.locator(".draft").first().locator('input[type="checkbox"]').check();await p.locator("#saveDrafts").click();await p.waitForFunction(()=>!document.querySelector("#drafts").children.length);
 assert.equal(await p.evaluate(()=>testStore.size),3);assert.match(await p.locator("#toast").textContent(),/1 doublon/);
 await p.locator("#imageInput").setInputFiles(files("article.png","detail.png","plan.png"));await p.waitForFunction(()=>document.querySelector("#scanStatus").textContent.includes("3 / 3 capture(s) lue(s)"));
 assert.equal(await p.locator(".draft").count(),1);assert.equal(await p.locator("#attachments .panel").count(),1);
 const select=p.locator("#attachments select");await select.selectOption(await select.locator('option[value^="draft:"]').first().getAttribute("value"));
 await p.getByRole("button",{name:"Rattacher à ce dossier"}).click();await p.locator(".draft input[type=checkbox]").check();await p.locator("#saveDrafts").click();await p.locator("#calendar").waitFor({state:"visible"});
 assert.equal(await p.evaluate(()=>testStore.size),4);assert.equal(await p.evaluate(()=>Array.from(testStore.values()).find(r=>r.payload.date==="2026-12-30").payload.cents),6699);
 await p.locator('[data-page="importer"]').click();await p.locator("#imageInput").setInputFiles(files("article2.png"));await p.waitForFunction(()=>document.querySelector("#scanStatus").textContent.includes("1 / 1 capture(s) lue(s)"));assert.equal(await p.locator(".draft").count(),0);
 const target=p.locator("#attachments select");await target.selectOption(await target.locator('option').filter({hasText:"Client Fictif"}).getAttribute("value"));
 await p.getByRole("button",{name:"Rattacher à ce dossier"}).click();await p.locator(".draft input[type=checkbox]").check();await p.locator("#saveDrafts").click();await p.locator("#calendar").waitFor({state:"visible"});
 assert.equal(await p.evaluate(()=>testStore.size),4);assert.equal(await p.evaluate(()=>Array.from(testStore.values()).find(r=>r.payload.date==="2026-12-30").payload.cents),3940);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector("main").scrollWidth<=document.querySelector("main").clientWidth+1));assert.deepEqual(errors,[]);
 console.log(width+"px : import multiple, chevauchement, erreur isolée, doublon archivé, conservation des brouillons et des dates OK");await p.close();
 }
 }catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.close()}})();
