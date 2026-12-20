const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const script=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8').split('<script>')[1].split('</script>')[0];
const KEY='bleibfit-nutrition-v1',BACKUP='bleibfit-nutrition-snapshots-v1';
function boot(raw,options={}){
 const store=new Map();if(raw!==null)store.set(KEY,raw);
 if(options.backups)store.set(BACKUP,options.backups);
 const elements=new Map(), listeners=[], messages=[], notices=[], writes=[], consoleErrors=[];
 let failWrite=false;
 const make=(id)=>({
  id,value:({chartRange:'7',chartMetric:'kcal',meal:'Frühstück',planMeal:'Frühstück',copyMeal:'',foodImportMode:'both',goalMode:'kcal'}[id]||''),dataset:{},children:[],classList:{add(){},remove(){},toggle(){},contains(){return false}},
  style:{},hidden:false,disabled:false,checked:false,textContent:'',innerHTML:'',attrs:{},files:[],
  setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]},append(e){this.children.push(e)},prepend(e){this.children.unshift(e)},querySelectorAll(){return this.children},querySelector(sel){return this.children[0]||make(sel)},click(){if(this.onclick)return this.onclick()},addEventListener(){},replaceWith(){},insertAdjacentHTML(){},focus(){},scrollIntoView(){},pause(){},reset(){},close(){},showModal(){}
 });
 const elem=id=>{if(!elements.has(id))elements.set(id,make(id));return elements.get(id)};
 const doc={getElementById:elem,querySelectorAll(){return []},querySelector:elem,createElement:()=>make('created'),addEventListener:(type,fn)=>listeners.push([type,fn]),body:make('body'),head:make('head')};
 const ctx=vm.createContext({document:doc,window:{},navigator:{},crypto:require('node:crypto').webcrypto,console,URL,Blob,AbortController,setTimeout,clearTimeout,alert:x=>messages.push(x),confirm:x=>{notices.push(x);return true},prompt:()=>null,fetch:async()=>{throw Error('offline')},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>{if(failWrite&&k===KEY)throw Error('QuotaExceededError');store.set(k,String(v));writes.push(k)},removeItem:k=>store.delete(k)}});
 // DOM mocks test initialization, UI event handlers and all rendering code. They do not measure layout or WebView features.
 const run=js=>vm.runInContext(js,ctx);
 run(script);
 return {ctx,run,elem,store,messages,notices,writes,listeners,setFail:v=>failWrite=v};
}
const old={
 foods:[{id:'a',name:'Hafer',kcal:370,protein:13,carbs:60,fat:7},{id:'b',name:'Milch',kcal:50,protein:3.4,carbs:5,fat:1.5},{id:'code',name:'Barcode-Test',barcode:'0123456789012',kcal:100,protein:5,carbs:20,fat:0,source:'openfoodfacts'}],
 recipes:[{id:'r',name:'Porridge',servings:1,items:[{foodId:'a',grams:100},{foodId:'b',grams:200}]}],
 logs:[{id:'l',date:'2026-12-20',meal:'Frühstück',foodId:'a',grams:100}],
 plans:[{id:'p1',date:'2026-12-20',meal:'Frühstück',foodId:'a',grams:100},{id:'p2',date:'2026-12-20',meal:'Frühstück',foodId:'a',grams:100}],
 goals:{kcal:2200,protein:160},foodCategoryVersion:2
};
(async()=>{
let app=boot(JSON.stringify(old)), {run,store,elem,messages}=app; 
assert.equal(run('db.logs[0].nutrition.kcal'),370);
assert.equal(run('db.logs[0].planId'),'p1');
assert.equal(run('matchPlanLogs("2026-12-20").size'),1);
assert.equal(run('db.nutriSchemaVersion'),2);
assert.equal(JSON.parse(store.get(KEY)).foods.length,3);
console.log('PASS migration, legacy one-to-one matching, storage key preserved');
run('db.foods[0].kcal=100;save()');assert.equal(run('totals(db.logs).kcal'),370);assert.equal(run('totals(db.plans).kcal'),740);assert.equal(run('totals(db.recipes[0].items).kcal'),200);
run('db.logs[0].grams=200;save()');assert.equal(run('totals(db.logs).kcal'),740);
console.log('PASS frozen diary and plan nutrition; recipe uses current values');
run('$("planDay").value="2026-12-20";$("applyPlanDay").onclick()');
assert.equal(run('db.logs.length'),2);assert.equal(run('db.logs[1].planId'),'p2');
assert.equal(run('db.logs[1].nutrition.kcal'),370);
run('$("applyPlanDay").onclick();transferPlanItems("2026-12-20",["p2"])');
assert.equal(run('db.logs.length'),2);
assert.match(elem('planList').innerHTML,/data-plan-log="p2" disabled/);
console.log('PASS duplicate protection single and whole-day transfers; green checked button disabled');
run('setPlanMode("recipe");planPicked="r";$("planGrams").value=2;$("planDay").value="2026-12-20";$("planMeal").value="Mittagessen";$("addPlan").onclick()');
assert.equal(run('db.plans[2].grams'),600);
assert.ok(Math.abs(run('totals([db.plans[2]]).kcal')-400)<1e-8);
assert.equal(run('importMatch({name:"Porridge",brand:""})'),null);
run('db.foods.push({id:"ordinary",name:"Porridge",kcal:42,protein:1,carbs:3,fat:2});save()');
assert.equal(run('importMatch({name:"Porridge",brand:""}).id'),'ordinary');
console.log('PASS recipe portions and hidden recipe snapshots excluded from CSV matching');
const before=store.get(KEY);
let invalid=JSON.parse(before);invalid.logs[0].foodId='unbekannt';
await run('$("restore").onchange')({target:{files:[{text:async()=>JSON.stringify(invalid)}],value:'x'}});
assert.equal(store.get(KEY),before);
assert.match(messages.at(-1),/Backup nicht importiert/);
let invalid2=JSON.parse(before);invalid2.foods[0].kcal=null;
assert.throws(()=>app.run('validateBackup('+JSON.stringify(invalid2)+')'),/Ungültiges Lebensmittel/);
console.log('PASS invalid backup rejected, original remains intact');
app.setFail(true);
assert.equal(run('db.foods[0].kcal=999;save()'),false);
assert.equal(store.get(KEY),before);assert.equal(run('db.foods[0].kcal'),100);
assert.match(elem('notice').textContent,/Nicht gespeichert/);
app.setFail(false);
console.log('PASS simulated full storage rolls back the failed write');
run('$("barcode").value="123456789012"');
await run('$("lookup").onclick()');
assert.match(elem('lookupResult').innerHTML,/Bereits lokal gespeichert/);
assert.equal(run('db.foods.length'),5);
console.log('PASS equivalent UPC/EAN found offline, no duplicate');
const copied=JSON.parse(store.get(KEY));const reboot=boot(JSON.stringify(copied));assert.equal(reboot.run('db.logs.length'),2);assert.equal(reboot.run('totals(db.logs).kcal'),1110);assert.equal(reboot.run('db.plans[2].nutrition.kcal'),400/600*100);
console.log('PASS backup roundtrip and reload');
const corrupted='{"foods":[{"id":"f","name":"broken"}]}';const recovery=boot(corrupted);
assert.equal(recovery.run('storageRecovery'),true);assert.equal(recovery.store.get(KEY),corrupted);
assert.equal(recovery.run('db.foods.push({id:"n",name:"N",kcal:1,protein:0,carbs:0,fat:0});save()'),false);assert.equal(recovery.store.get(KEY),corrupted);
await recovery.run('$("restore").onchange')({target:{files:[{text:async()=>JSON.stringify(old)}],value:'x'}});
assert.equal(recovery.run('storageRecovery'),false);assert.equal(recovery.run('db.foods.length'),3);
console.log('PASS corrupt storage protected and valid backup restores recovery mode');
const concurrent=boot(JSON.stringify(old));const changed=concurrent.store.get(KEY)+' ';concurrent.store.set(KEY,changed);
assert.equal(concurrent.run('db.foods[0].kcal=42;save()'),false);assert.equal(concurrent.store.get(KEY),changed);
console.log('PASS concurrent window cannot overwrite newer storage');
const online=boot(JSON.stringify(old));
online.ctx.fetch=async()=>({ok:true,json:async()=>({product:{code:'1234567890123',product_name_de:'Online Test',brands:'Testmarke',nutriments:{'energy-kcal_100g':100,proteins_100g:5,carbohydrates_100g:20,fat_100g:0}}})});
online.run('$("barcode").value="1234567890123"');await online.run('$("lookup").onclick()');
const insert=online.run('$("confirmFood").onclick');insert();insert();
assert.equal(online.run("db.foods.filter(f=>f.barcode==='1234567890123').length"),1);
assert.match(online.elem('lookupResult').innerHTML,/Bereits lokal gespeichert/);
console.log('PASS online barcode import persists barcode and prevents repeated confirmation');
const csv=boot(JSON.stringify(old));
csv.run('setPlanMode("recipe");planPicked="r";$("planGrams").value=2;$("planDay").value="2026-12-20";$("planMeal").value="Mittagessen";$("addPlan").onclick()');
const planBefore=csv.run('totals([db.plans[2]]).kcal');
await csv.run('$("foodImportFile").onchange')({target:{files:[{name:'test.csv',text:async()=> 'Lebensmittel;kcal;Protein;Kohlenhydrate;Fett\nPorridge;100;5;20;0\nHafer;100;5;20;0'}]}});
csv.run('$("foodImportMode").value="both";$("foodImportConfirm").onclick()');
assert.equal(csv.run('db.foods.filter(f=>f.name==="Porridge"&&!f.archived).length'),1);
assert.equal(csv.run('totals([db.plans[2]]).kcal'),planBefore);
assert.equal(csv.run('totals(db.logs).kcal'),370);
assert.equal(csv.run('db.foods[0].kcal'),100);
console.log('PASS CSV update preserves plan and log values, creates a separate food for same-name recipe');

// Daily diary/planning scenario: entirely synthetic data; no real user data is accessed.
const dailySource={
 foods:[{id:'oats',name:'Haferflocken',kcal:370,protein:13,carbs:60,fat:7},{id:'milk',name:'Milch',kcal:50,protein:3.4,carbs:5,fat:1.5},{id:'apple',name:'Apfel',kcal:52,protein:0.3,carbs:12,fat:0.2,favorite:true},{id:'rice',name:'Reis gekocht',kcal:130,protein:2.5,carbs:28,fat:0.3},{id:'chicken',name:'Hähnchenbrust',kcal:165,protein:31,carbs:0,fat:3.6},{id:'bread',name:'Brot',kcal:240,protein:8,carbs:46,fat:2},{id:'cheese',name:'Käse',kcal:300,protein:23,carbs:1,fat:23}],
 recipes:[{id:'breakfast',name:'Haferbrei',servings:1,items:[{foodId:'oats',grams:60},{foodId:'milk',grams:200}]},{id:'lunch',name:'Reis mit Hähnchen',servings:2,items:[{foodId:'rice',grams:400},{foodId:'chicken',grams:300}]}],
 logs:[],plans:[],goals:{kcal:2200,protein:160},foodCategoryVersion:2
};
const daily=boot(JSON.stringify(dailySource)),dr=daily.run;
dr('$("day").value="2026-12-20";$("planDay").value="2026-12-20";$("meal").value="Frühstück";refreshQuickFoods()');assert.equal(daily.elem('addLog').disabled,true);
dr('setQuickMode("recipe");$("quickLogSearch").value="Hafer";$("quickLogSearch").oninput();quickPicked="breakfast";refreshQuickFoods();$("grams").value="1.5";$("addLog").onclick()');
assert.equal(dr('db.logs.length'),1);assert.equal(dr('db.logs[0].meal'),'Frühstück');assert.equal(dr('entryAmount(db.logs[0])'),1.5);assert.equal(dr('Math.round(totals(db.logs).kcal)'),483);assert.equal(daily.elem('addLog').disabled,true);assert.match(daily.elem('logs').innerHTML,/1,5 Portionen/);
dr('setQuickMode("food");$("meal").value="Snack 1";$("quickFavorites").onclick();quickPicked="apple";refreshQuickFoods();$("grams").value="150";$("addLog").onclick()');assert.equal(dr('db.logs.length'),2);assert.equal(dr('db.logs[1].grams'),150);
dr('setPlanMode("recipe");$("planMeal").value="Mittagessen";planPicked="lunch";$("planGrams").value="1";$("addPlan").onclick()');
assert.equal(dr('db.plans.length'),1);assert.equal(dr('db.plans[0].portionWeight'),350);assert.equal(dr('Math.round(totals(db.plans).kcal)'),508);
dr('$("applyPlanDay").onclick();$("applyPlanDay").onclick()');assert.equal(dr('db.logs.length'),3);assert.equal(dr('db.logs[2].portionWeight'),350);assert.equal(dr('db.logs[2].recipeItems.length'),2);
const editHandler=daily.listeners.find(([type,fn])=>type==='change'&&String(fn).includes('el.dataset.logGrams'))[1];
editHandler({target:{dataset:{logGrams:dr('db.logs[2].id')},value:'1.25'}});
assert.equal(dr('db.logs[2].grams'),437.5);assert.equal(dr('entryAmount(db.logs[2])'),1.25);
dr('setQuickMode("food");$("meal").value="Snack 2";$("quickLogSearch").value="Brot";$("quickLogSearch").oninput();quickPicked="bread";refreshQuickFoods();$("grams").value="50";$("addLog").onclick()');
dr('openRecipeUse("breakfast");$("recipeUseDate").value="2026-12-20";$("recipeUseMeal").value="Abendessen";$("recipeUsePortions").value="0.5";refreshRecipeUse();$("recipeUseForm").onsubmit({preventDefault(){}})');
assert.equal(dr('db.logs.length'),5);assert.equal(dr('entryAmount(db.logs[4])'),0.5);assert.equal(dr('new Set(db.logs.map(l=>l.meal)).size'),5);
assert.equal(dr('Math.round(totals(db.logs).kcal)'),1476);
const beforeCopy=dr('db.plans.length');
dr('$("planCopyTarget").value="2026-12-21";$("planCopyMeal").value="Mittagessen";copyPlanPositions();copyPlanPositions()');assert.equal(dr('db.plans.length'),beforeCopy+1);assert.equal(dr('db.plans[1].date'),'2026-12-21');assert.equal(dr('db.plans[1].recipeItems.length'),2);assert.equal(dr('db.logs.length'),5);
dr('openRecipeUse("breakfast");$("recipeUseTarget").value="plans";$("recipeUseDate").value="2026-12-21";$("recipeUseMeal").value="Frühstück";$("recipeUsePortions").value="1";$("recipeUseForm").onsubmit({preventDefault(){}})');
assert.equal(dr('db.plans.length'),3);assert.equal(dr('db.plans[2].meal'),'Frühstück');assert.equal(dr('db.plans[2].date'),'2026-12-21');
dr('$("planDay").value="2026-12-21";$("planCopyTarget").value="2026-12-22";$("planCopyMeal").value="";copyPlanPositions();copyPlanPositions()');
assert.equal(dr('db.plans.filter(p=>p.date==="2026-12-22").length'),2);
console.log('PASS daily 5-meal capture, date/meal/portion dialog, recipe portion editing, single-meal and full-plan copy with duplicate prevention');
const reload=boot(daily.store.get(KEY));const drr=reload.run;assert.equal(drr('db.logs.length'),5);assert.equal(drr('Math.round(totals(db.logs).kcal)'),1476);assert.equal(drr('entryAmount(db.logs[2])'),1.25);assert.equal(drr('db.plans.length'),5);
console.log('PASS daily data persisted across reload');
const matching=boot(JSON.stringify(dailySource)), mr=matching.run;
mr('$("day").value="2026-12-20";$("planDay").value="2026-12-20";$("planMeal").value="Frühstück";setPlanMode("recipe");planPicked="breakfast";$("planGrams").value=1;$("addPlan").onclick();setQuickMode("recipe");$("meal").value="Frühstück";quickPicked="breakfast";refreshQuickFoods();$("grams").value=1;$("addLog").onclick();$("applyPlanDay").onclick()');
assert.equal(mr('db.logs.length'),1);assert.equal(mr('db.logs[0].planId'),mr('db.plans[0].id'));
console.log('PASS directly recorded recipe recognized as already planned');
matching.run('$("backupLater").onclick()');assert.ok(matching.store.get('bleibfit-nutri-backup-postponed'));matching.run('$("export").onclick()');assert.ok(matching.store.get('bleibfit-nutri-last-json-export'));assert.match(matching.elem('lastExportStatus').textContent,/Letzter JSON-Export gestartet/);
console.log('PASS backup reminder and local export timestamp');

const large={...dailySource,recipes:[],foods:Array.from({length:75},(_,i)=>({id:'food-'+i,name:'Test Lebensmittel '+String(i+1).padStart(2,'0'),kcal:100,protein:5,carbs:20,fat:0,category:'Sonstiges'}))};
const selection=boot(JSON.stringify(large)),sr=selection.run;
assert.equal(sr('ingredientMatches.length'),75);
assert.equal((selection.elem('ingredientResults').innerHTML.match(/data-pick-ingredient=/g)||[]).length,30);
const more=selection.listeners.find(([type,fn])=>type==='click'&&String(fn).includes("closest('#ingredientMore')"))[1];
selection.elem('ingredientResults').scrollTop=160;
more({target:{closest:()=>({})}});
assert.equal((selection.elem('ingredientResults').innerHTML.match(/data-pick-ingredient=/g)||[]).length,60);
assert.equal(selection.elem('ingredientResults').scrollTop,160);
more({target:{closest:()=>({})}});
assert.equal((selection.elem('ingredientResults').innerHTML.match(/data-pick-ingredient=/g)||[]).length,75);
assert.doesNotMatch(selection.elem('ingredientResults').innerHTML,/ingredientMore/);
sr('$("ingredientSearch").value="Test Lebensmittel 75";filterIngredients()');
assert.equal((selection.elem('ingredientResults').innerHTML.match(/data-pick-ingredient=/g)||[]).length,1);
sr('$("ingredient").value="food-74";$("ingredientGrams").value=50;$("addIngredient").onclick()');
assert.equal(sr('draft[0].foodId'),'food-74');assert.equal(sr('draft[0].grams'),50);
sr('resetRecipeEditor()');assert.equal(selection.elem('draftNutrition').textContent,'');
console.log('PASS expanded ingredient list: progressive browsing, searching, selection and compact empty state');
const fiberApp=boot(JSON.stringify(old)),fr=fiberApp.run;
assert.equal(fr('db.foods[0].fiber'),undefined);
assert.equal(fr('foodPlausibility({kcal:534,protein:18.3,carbs:1.6,fat:42.2,fiber:27.3})'),'ok');
assert.equal(fr('foodPlausibility({kcal:534,protein:18.3,carbs:1.6,fat:42.2})'),'ok');
assert.equal(fr('foodPlausibility({kcal:534,protein:18.3,carbs:1.6,fat:42.2,fiber:0})'),'warning');
assert.equal(fr('foodPlausibility({kcal:900,protein:18.3,carbs:1.6,fat:42.2})'),'warning');
assert.equal(fr('foodPlausibility({kcal:534,protein:18.3,carbs:1.6,fat:42.2,fiber:50})'),'invalid');
assert.equal(fr('foodPlausibility({kcal:534,protein:18.3,carbs:1.6,fat:42.2,fiber:-1})'),'invalid');
assert.equal(fr('withFoodEnergy({kcal:"",protein:18.3,carbs:1.6,fat:42.2,fiber:27.3}).kcal'),514);
assert.equal(fr('withFoodEnergy({kcal:534,protein:18.3,carbs:1.6,fat:42.2,fiber:27.3}).kcal'),534);
assert.equal(fr('withFoodEnergy({kcal:"",protein:18.3,carbs:1.6,fat:42.2,fiber:""}).kcal'),'');
assert.equal(fr('parseProduct({product_name:"Leinsamen",nutriments:{"energy-kcal_100g":534,proteins_100g:18.3,carbohydrates_100g:1.6,fat_100g:42.2,fiber_100g:27.3}}).fiber'),27.3);
assert.equal(fr('parseProduct({product_name:"Leinsamen",nutriments:{proteins_100g:18.3,carbohydrates_100g:1.6,fat_100g:42.2,fiber_100g:27.3}}).kcal'),514);
assert.equal(fr('parseProduct({product_name:"Test",nutriments:{"energy-kcal_100g":100,proteins_100g:5,carbohydrates_100g:20,fat_100g:0}}).fiber'),undefined);
await fr('$("foodImportFile").onchange')({target:{files:[{name:'fiber.csv',text:async()=> 'Lebensmittel;kcal;Protein;Kohlenhydrate;Fett;Ballaststoffe\nLeinsamen;534;18,3;1,6;42,2;27,3\nFaser-Test;;0;0;0;10'}]}});
fr('$("foodImportConfirm").onclick()');
assert.equal(fr('db.foods.find(f=>f.name==="Leinsamen").fiber'),27.3);
assert.equal(fr('db.foods.find(f=>f.name==="Leinsamen").kcal'),534);
assert.equal(fr('db.foods.find(f=>f.name==="Faser-Test").kcal'),20);
await fr('$("foodImportFile").onchange')({target:{files:[{name:'old.csv',text:async()=> 'Lebensmittel;kcal;Protein;Kohlenhydrate;Fett\nLeinsamen;534;18,3;1,6;42,2'}]}});
fr('$("foodImportConfirm").onclick()');
assert.equal(fr('db.foods.find(f=>f.name==="Leinsamen").fiber'),27.3);
assert.equal(boot(fiberApp.store.get(KEY)).run('db.foods.find(f=>f.name==="Leinsamen").fiber'),27.3);
assert.equal(fr('db.logs[0].nutrition.kcal'),370);
console.log('PASS optional fiber, supplied/calculated energy, plausible unknown fiber, OFF and CSV import, legacy preservation and reload');
console.log('All tests passed.');


})().catch(err=>{console.error(err);process.exit(1)});
