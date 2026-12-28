const test=require("node:test"),assert=require("node:assert/strict"),M=require("./model.js");
test("import d'un planning fictif avec deux créneaux",()=>{const text="Lot 1 RCC UIEST\n21/12/2026 08:00\n21/12/2026 10:00\nClient Exemple\n12, Rue Exemple\nStrasbourg\nABC PT 12345\nIQSFTH\nLot 1 RCC UIEST\n21/12/2026 11:00\n21/12/2026 12:00\nDeuxième Exemple\n2, Rue Test\nStrasbourg\nDEF PT 9999";const r=M.parseText(text,"2026-12-21");assert.equal(r.length,2);assert.equal(r[0].date,"2026-12-21");assert.equal(r[0].start,"08:00");assert.equal(r[0].end,"10:00");assert.equal(r[0].client,"Client Exemple");assert.ok(r.every(x=>x.status==="realisee"));assert.equal(r[0].cents,null);assert.equal(M.totals(r.map(M.row),"2026-12").revenue,0)});
test("montant et frais de déplacement exacts",()=>{const r=M.row({id:"r1",date:"2026-12-21",type:"RACC",qty:2,cents:5025,km:100,tolls:500,cons:10,fuelPrice:2,status:"facturee"});assert.deepEqual(M.totals([r],"2026-12"),{revenue:10050,count:2,pending:0,km:100,fuel:2000,tolls:500,net:7550})});
test("une prestation planifiée ou annulée ne crée pas de CA",()=>{let x={date:"2026-12-21",type:"RACC",qty:1,cents:10000};assert.equal(M.totals([M.row(x),M.row({...x,status:"annulee"})],"2026-12").revenue,0);assert.equal(M.totals([M.row({...x,status:"realisee"})],"2026-12").revenue,10000)});
test("validation date et tarif",()=>{assert.throws(()=>M.row({date:"2026-02-31",type:"RACC"}));assert.throws(()=>M.row({date:"2026-12-21",type:"RACC",qty:1,cents:-1}));assert.throws(()=>M.row({date:"2026-12-21",type:"RACC",km:10}))});
test("BPU RCC du 03/12/2026, codes distincts et anciens montants conservés",()=>{assert.equal(M.BPU.LSA1.cents,14227);assert.equal(M.BPU.LSOU1.cents,10725);assert.equal(M.BPU.LSIM1.cents,5472);assert.equal(M.BPU.SAVA1.cents,3612);assert.equal(M.BPU.SAVA2.cents,3228);assert.equal(M.BPU.SANR.cents,3283);assert.equal(M.BPU.PLP1.cents,4241);assert.equal(M.BPU.F03_LSJT.cents,null);assert.equal(M.suggestBpu({ref:"ABC PT 123 PMSFTH"}),"PMS");assert.equal(M.suggestBpu({ref:"IQLFTH"}),"");assert.equal(M.suggestBpu({type:"PLP1 PSER1"}),"PLP_PSER");assert.equal(M.suggestBpu({type:"SAVA2FTH"}),"SAVA2");assert.equal(M.bpuCents("PMS",{SAVA1:4000}),4000);assert.equal(M.bpuCents("PMS",{SAVA1:null}),null);const r=M.row({date:"2026-12-21",type:"Pavillon",bpu:"LSA1",cents:12600,status:"realisee"});assert.equal(M.totals([r],"2026-12").revenue,12600);assert.equal(M.row({...r,cents:13000}).cents,13000)});

test("ND facultatif : une intervention réalisée ou facturée compte au CA",()=>{const p={date:"2026-12-21",type:"PMS",bpu:"PMS",cents:4700,nd:""};for(const status of ["realisee","facturee"]){const r=M.row({...p,status});assert.equal(r.nd,"");assert.ok(M.billable(r));assert.equal(M.totals([r],"2026-12").revenue,4700)}assert.equal(M.totals([M.row({...p,status:"pending"})],"2026-12").revenue,0)});
test("trajet du jour, gazole à 2,20 €, 7 L/100 km et absence de double comptage",()=>{const r=M.row({date:"2026-12-21",type:"PMS",status:"realisee",cents:4700,km:12,cons:7,fuelPrice:2.2,tolls:200});const d=M.travel({work_date:r.date,distance_m:100000,method:"route"});assert.equal(M.travelFuel(d),1540);assert.equal(M.travelLiters(d),7);assert.deepEqual(M.totals([r],r.date,[d]),{revenue:4700,count:1,pending:0,km:100,fuel:1540,tolls:200,net:2960});assert.equal(M.totals([r],"2026-11",[d]).km,0);assert.equal(M.potential([M.row({...r,status:"pending"})],r.date),4700)});
test("ordre des étapes, dossiers à compléter inclus et annulations exclues",()=>{const p={date:"2026-12-21",type:"PMS",city:"Strasbourg",address:"Rue Test"};const a=M.row({...p,id:"a",start:"08:00"}),b=M.row({...p,id:"b",start:"10:00"}),c=M.row({...p,id:"c",start:"09:00",status:"annulee"});assert.deepEqual(M.routeJobs([b,a,c],p.date).map(x=>x.id),["a","b"]);assert.equal(M.routeSignature([b,a],p.date,M.DEPARTURE),M.routeSignature([a,b],p.date,M.DEPARTURE));assert.notEqual(M.routeSignature([a,b],p.date,M.DEPARTURE),M.routeSignature([a],p.date,M.DEPARTURE))});
test("IGN : trajet avec étapes et retour, aucune donnée client",async()=>{const R=require("./route.js"),requests=[];const mock=async address=>{const u=new URL(address);requests.push(u);if(u.pathname.includes("geocodage"))return {ok:true,json:async()=>({features:[{geometry:{coordinates:[7+requests.length/100,48]},properties:{score:.99,type:"street"}}]})};return {ok:true,json:async()=>({distance:12345,distanceUnit:"meter"})}};assert.equal(await R.calculate([{address:"Rue Test",city:"Ville",client:"Nom secret",nd:"0123456789"}],"Rue Départ",mock),12345);assert.equal(requests[2].searchParams.get("start"),requests[2].searchParams.get("end"));assert.ok(requests[2].searchParams.get("intermediates"));assert.ok(requests.every(x=>!x.href.includes("secret")&&!x.href.includes("0123456789")))});
test("historique du carburant : date d'effet, dernière modification et valeurs antérieures",()=>{const initial={id:"a",created_at:"2026-12-21T00:00:00Z",...M.rate({effective_date:"2026-12-21",consumption_l100:7,fuel_price_cents:220})},later={id:"b",created_at:"2026-12-23T09:00:00Z",...M.rate({effective_date:"2026-12-23",consumption_l100:8,fuel_price_cents:225})},correction={id:"c",created_at:"2026-12-23T10:00:00Z",...M.rate({effective_date:"2026-12-23",consumption_l100:7.8,fuel_price_cents:230})},h=[correction,initial,later];assert.equal(M.ratesAt(h,"2026-12-22").fuel_price_cents,220);assert.equal(M.ratesAt(h,"2026-12-23").fuel_price_cents,230);assert.equal(M.ratesAt(h,"2026-12-23").consumption_l100,7.8);assert.equal(M.ratesAt(h,"2026-01-01").fuel_price_cents,220);assert.equal(M.travelFuel(M.travel({work_date:"2026-12-21",distance_m:100000,method:"manual",consumption_l100:7,fuel_price_cents:220})),1540)});

test("SAV générique, SAVA1, SAVA2 et SANR distincts",()=>{for(const type of ["PMS","PMSFTH","SAV","SAVA","SAVAFTH"]){assert.equal(M.suggestBpu({type}),"PMS")}assert.equal(M.suggestBpu({type:"SAVA1"}),"SAVA1");assert.equal(M.suggestBpu({type:"SAVA2"}),"SAVA2");for(const type of ["SANR","SANRFTH","SAV sans RDV","SAV sans rendez-vous"]){assert.equal(M.suggestBpu({type}),"SANR")}assert.equal(M.bpuCents("PMS"),3612);assert.equal(M.BPU.SANR.cents,3283);const r=M.row({date:"2026-12-23",type:"SAV",bpu:"SAVA1",cents:2700,status:"realisee"});assert.equal(M.totals([r],"2026-12").revenue,2700)});
test("anciens dossiers groupés conservés",()=>{const r=M.row({source:"handwritten",date:"2026-12-23",type:"Relevé · IQL",qty:3,cents:5100,bpu:"LSIM1",status:"realisee"});assert.equal(r.source,"handwritten");assert.equal(M.totals([r],"2026-12").revenue,15300);assert.equal(M.totals([r],"2026-12").count,3);assert.equal(M.parseHandwritten,undefined)});

test("les 24 prix RCC sont conformes au bordereau et les nouveaux codes sont détectés",()=>{const expected={"LSIM1":5472,"LSIM2":4925,"LSIMP":1227,"LSOU1":10725,"LSOU2":9631,"LSOUP":2620,"LSA1":14227,"LSA2":12804,"LSAFP":2641,"CPLP1":3940,"CPLP2":3546,"PLPF1":4241,"PLPF2":3817,"RPLP1":2845,"JRPM1":1751,"SAVA1":3612,"SAVA2":3228,"SANR":3283,"SANR2":2955,"PSER1":4323,"PSER2":3885,"ETCFO":3694,"ISES1":3612,"ZERO":0};for(const [code,cents] of Object.entries(expected))assert.equal(M.bpuCents(code),cents,code);for(const code of ["LSIMP","LSOUP","LSAFP","JRPM1","SANR2"])assert.equal(M.suggestBpu({ref:code+"FTH"}),code);assert.equal(M.suggestBpu({type:"SANR2 SAV"}),"SANR2");assert.equal(M.bpuCents("PLP_PSER"),8564);assert.equal(M.bpuCents("F03_LSJT",{F03_LSJT:400}),400);for(const code of ["PLPM1","PLPM2","PLPE1","PLPS","ETUTC","ISES2","SVSS1","RCRR"]){assert.equal(M.bpuCents(code),null);assert.equal(M.row({date:"2026-12-01",type:"Ancien dossier",bpu:code,cents:1000}).cents,1000)}assert.equal(M.suggestBpu({type:"IQL"}),"LSIM1");assert.equal(M.suggestBpu({type:"IQF"}),"LSIM1")});

test("import multi-captures : séparation OCR, variantes et doublons",()=>{
 const a="Lot 1 RCC UIEST\n28/12/2026 08:00\n28/12/2026 10:00\nClient Exemple\n12, Rue École\nStrasbourg\nABC PT 12345\nPMSFTH";
 const b=a.replace("Rue École","RUE ECOLE").replace("Client Exemple","CLIENT  EXEMPLE");
 const c=a.replaceAll("08:00","10:00").replaceAll("10:00","12:00").replace("ABC PT 12345","DEF PT 99999");
 const parsed=M.parseImportText(a+M.IMPORT_SEPARATOR+b+M.IMPORT_SEPARATOR+c,"2026-12-28");
 assert.equal(parsed.length,3);assert.equal(M.importMatch(parsed[0],parsed[1]),"duplicate");assert.equal(M.importMatch(parsed[0],parsed[2]),"");
 assert.deepEqual(M.uniqueImports(parsed).kept.map(x=>x.ref),[parsed[0].ref,parsed[2].ref]);assert.equal(M.uniqueImports(parsed,[parsed[0]]).skipped,2);
});
test("même client : une visite distincte n'est pas ignorée automatiquement",()=>{
 const a=M.row({date:"2026-12-28",start:"08:00",type:"Lot 1 RCC UIEST",client:"Client Exemple",address:"12 Rue Exemple",city:"Strasbourg",ref:"PT 12345",bpu:"PMS"});
 assert.equal(M.importMatch(a,{...a,start:"11:00"}),"possible");
 assert.equal(M.importMatch(a,{...a,date:"2026-12-29"}),"");
 assert.equal(M.importMatch(a,{...a,ref:"PT 98765",bpu:"LSIM1"}),"possible");
 assert.equal(M.importMatch(a,{...a,source:"handwritten"}),"");
 assert.equal(M.importKey(a),M.importKey({...a,client:"CLIENT  EXEMPLE",address:"12, rue exemple"}));
 assert.equal(M.importKey({...a,client:"",address:"",ref:"",nd:""}),null);
});

test("Praxedo : dates à deux chiffres, détails sans date et article sans client",()=>{
 const raw="jeudi 24 décembre Restant : 0/2\nLot 1 RCC UIEST 08:15\nRendez-vous : 24/12/26 08:15 10:15\nAvant : 24/12/26 10:15\nClient Exemple\nRÉALISÉE\nLot 1 RCC UIEST\nRendez-vous : 24/12/26 10:30\nAvant : 24/12/26 11:30\nAutre Exemple\nRÉALISÉE";
 const p=M.parseCapture(raw,"2026-12-28");assert.equal(p.kind,"planning");assert.deepEqual(p.rows.map(r=>[r.date,r.start,r.end,r.client]),[["2026-12-24","08:15","10:15","Client Exemple"],["2026-12-24","10:30","11:30","Autre Exemple"]]);
 const d=M.parseCapture("Détails\nPROD_FTTH_PRO_PLP_SUP_EST\nRefint: IQSFTH12345678\nND: 0300000000\nBloc-note: ARRET CUIVRE 31/01/2027\nAdresse\n70, Rue de la RApublique BR ©\n67800 Ville Exemple\nClient\nClient Client Exemple >\nND 0300000000","2026-12-28");
 assert.equal(d.kind,"details");assert.equal(d.data.client,"Client Exemple");assert.equal(d.data.address,"70, Rue de la République");assert.equal(d.data.city,"67800 Ville Exemple");assert.equal(d.data.ref,"IQSFTH12345678");assert.equal(d.data.nd,"0300000000");assert.equal(d.data.date,undefined);assert.equal(d.data.bpu,"PLP1");
 assert.equal(M.detailMatches(p.rows[0],d.data),true);assert.equal(M.detailMatches(p.rows[1],d.data),false);
 const enriched=M.mergeDetails(p.rows[0],d.data);assert.equal(enriched.date,"2026-12-24");assert.equal(enriched.start,"08:15");assert.equal(enriched.type,"PROD_FTTH_PRO_PLP_SUP_EST");assert.equal(M.importMatch(enriched,p.rows[0]),"duplicate");
 const articles=M.parseCapture("Mes articles\nTotal 0,00 €\nArticles de l'intervention\nLSIM1 contrat RCC\nLSIM1\n1\nLSIMP\nLSIMP\n1\nD3 - CABLE BRANCHEMENT\n_0603309\n45\nD3 - FTTH PTO\n_0623301\n1");
 assert.equal(articles.kind,"articles");assert.deepEqual(articles.items,[{code:"LSIM1",qty:1},{code:"LSIMP",qty:1}]);assert.deepEqual(M.articleValues(articles.items,M.bpuCents),{bpu:"LSIM1",cents:6699,label:"LSIM1 × 1 + LSIMP × 1"});
 const unknownQty=M.parseCapture("Mes articles\nSAVA1 contrat RCC\nSAVA1").items;assert.equal(unknownQty[0].qty,null);assert.throws(()=>M.articleValues(unknownQty,M.bpuCents));
 assert.equal(M.parseCapture("Mes articles\nCPLP1 contrat RCC\nCPLP1\n1").items[0].qty,1);
 const withPrices=M.row({...enriched,bpu:"LSIM1",cents:6699,detail:"Articles BPU : LSIM1 × 1 + LSIMP × 1"});assert.equal(M.totals([withPrices],"2026-12").count,1);assert.equal(M.totals([withPrices],"2026-12").revenue,6699);
});

test("anti-doublons Praxedo : accents mal encodés, sans fusionner les visites distinctes",()=>{
 const a="Lot 1 RCC UIEST\n28/12/2026 08:00\n28/12/2026 10:00\nClient Exemple\n12, Rue École\nStrasbourg\nABC PT 12345\nPMSFTH";
 const broken=new TextDecoder("windows-1252").decode(new TextEncoder().encode(a));
 const [first]=M.parseText(broken,""),[plain]=M.parseText(a.replace("Rue École","RUE ECOLE"),"");
 assert.equal(first.address,"12, Rue École");
 assert.equal(M.importMatch(first,plain),"duplicate");
 assert.equal(M.importMatch({...first,address:"12, Rue Ã‰cole"},plain),"duplicate");
 const separate={...plain,start:"11:00",end:"12:00",ref:"DEF PT 99999",client:"Autre Exemple"};
 assert.equal(M.uniqueImports([first,plain,separate]).kept.length,2);
 assert.notEqual(M.importMatch(first,{...plain,ref:"DEF PT 99999"}),"duplicate");
 assert.notEqual(M.importMatch(first,{...plain,address:"14 Rue ECOLE"}),"duplicate");
});

test("dix créneaux, trois détails et cinq articles inspirés des vues Praxedo anonymisées",()=>{
 const make=(day,slots)=>slots.map(([start,end,client])=>`Lot 1 RCC UIEST\nRendez-vous : ${day} ${start}\nAvant : ${day} ${end}\n${client}\nRÉALISÉE`).join("\n");
 const p1=make("23/12/26",[["08:15","10:15","Client A"],["09:45","10:15","Client B"],["10:45","11:45","Client C"],["11:45","12:15","Client D"],["13:00","15:00","Client E"],["13:15","13:45","Client F"]]);
 const p2=make("24/12/26",[["08:15","10:15","Client G"],["10:15","11:15","Client H"],["10:30","11:30","Client I"],["13:00","14:00","Client J"]]);
 const planning=[...M.parseCapture(p1).rows,...M.parseCapture(p2).rows];
 assert.equal(planning.length,10);
 assert.equal(M.uniqueImports([...planning,...M.parseCapture(p1.toUpperCase()).rows]).kept.length,10);
 const details=[["Client E","IQLFTH12345678","PROD_FTTH_IMM_EST_PCF"],["Client F","PMSFTH12345678","SAV FTTH RETS avec RDV"],["Client I","IQSFTH12345678","PROD_FTTH_PRO_PLP_SUP_EST"]].map(([client,ref,type])=>M.parseCapture(`Détails\n${type}\nRefint: ${ref}\nND: 0300000000\nAdresse\n70, Rue de la RÃpublique\n67800 Ville Exemple\nClient\nClient ${client} >`).data);
 for(const d of details){const matches=planning.filter(r=>M.detailMatches(r,d));assert.equal(matches.length,1);const merged=M.mergeDetails(matches[0],d);assert.equal(merged.address,"70, Rue de la République");assert.equal(merged.start,matches[0].start);}
 const articles=[["SAVA1"],["SAVA1"],["LSIM1","LSIMP"],["CPLP1"],["CPLP1","LSIMP"]].map(codes=>M.parseCapture("Mes articles\nTotal 0,00 €\nArticles de l'intervention\n"+codes.map(c=>c+" contrat RCC\n"+c+"\n1").join("\nD3 - FTTH PTO 1FO\n_0623301\n1\n")));
 assert.ok(articles.every(a=>a.kind==="articles"&&!a.rows));
 assert.deepEqual(articles.map(a=>M.articleValues(a.items,M.bpuCents).cents),[3612,3612,6699,3940,5167]);
});
