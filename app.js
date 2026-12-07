const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const normalize = s => s.normalize("NFKC").toLowerCase().trim().replace(/[.,!?]+$/,"").replace(/\s+/g," ");
const starter = [
 ["Speedrun","A playthrough aimed at finishing a game as quickly as possible.","play"],
 ["Combo","A sequence of moves linked together for a bonus or extra damage.","play"],
 ["Respawn","To reappear in the game world after losing a life.","play"],
 ["Checkpoint","A saved point in a level where play can resume after a mistake.","level"],
 ["Boss","A particularly challenging opponent that often guards the end of a stage.","level"],
 ["Easter egg","A hidden joke, message or surprise deliberately placed by the developers.","level"],
 ["Power-up","An item that grants an ability or temporarily boosts a character.","items"],
 ["Extra life","A reward that adds another attempt before the game is over.","items"],
 ["Leaderboard","A ranking that lets players compare their best scores or times.","score"],
 ["High score","The best point total recorded for a game or a player.","score"],
 ["Hitbox","The region the game checks to decide whether an attack connects.","mechanics"],
 ["Cooldown","The waiting period before a move or item can be used again.","mechanics"]
];
const publicSet={id:"arcade-v1",title:"Arcade vocabulary",cards:starter.map(([term,def,group])=>({term,def,group,level:0,attempts:0}))};
let db;
try { db=JSON.parse(localStorage.getItem("recall-studio-v1")); } catch {}
if(!db)db={selected:publicSet.id,sets:[publicSet]};
else if(!db.sets.some(s=>s.id===publicSet.id) && !(db.deletedIds||[]).includes(publicSet.id)){
 db.sets.push(publicSet);
 if(db.selected==="engineering" && !db.sets.find(s=>s.id==="engineering")?.cards.some(c=>c.attempts))db.selected=publicSet.id;
 try{localStorage.setItem("recall-studio-v1",JSON.stringify(db));}catch{}
}
const labels=["Unseen","Needs practice","Learning","Mastered","Repeat errors"];
function masteryTier(card){
 const repeats=card.missStreak>=2 && (card.attempts<6 || card.thirdConsecutiveMiss===true);
 return card.level===1 && repeats ? 4 : card.level;
}
const formats=["Multiple choice","Written","Flashcard"];
let mode, run;
const save=()=>{try{localStorage.setItem("recall-studio-v1",JSON.stringify(db));}catch{$("#notice").textContent="Browser storage is unavailable. Progress will last for this visit."; }};
const deck=()=>db.sets.find(s=>s.id===db.selected) || db.sets[0];
const shuffle = a => { const b=a.slice(); for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b; };
function resultIcon(ok=true){
 const path=ok?"m4 10 4 4 8-8":"m5 5 10 10m0-10L5 15";
 return '<svg class="result-icon" aria-hidden="true" viewBox="0 0 20 20"><path d="'+path+'"/></svg>';
}
function markIcon(kind,active){
 if(kind==="set")return '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"><path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z" fill="'+(active?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
 return active?"★":"☆";
}
function starControl(kind,index,item){
 const label=kind==="set"?"Bookmark set":"Star card";
 return '<button type="button" class="star-toggle" data-kind="'+kind+'" data-index="'+index+'" aria-label="'+label+'" title="'+label+'" aria-pressed="'+Boolean(item.starred)+'">'+markIcon(kind,item.starred)+'</button>';
}
function bindStars(){
 document.querySelectorAll(".star-toggle").forEach(button=>button.onclick=()=>{
  const isSet=button.dataset.kind==="set";
  const item=isSet?deck():deck().cards[Number(button.dataset.index)];
  toggleStar(item);
  button.setAttribute("aria-pressed",String(item.starred));
  button.innerHTML=markIcon(button.dataset.kind,item.starred);
  if(isSet && $("#picker-items"))$("#picker-items").innerHTML=setOptions(deck());
 });
}
function setPath(id){return "#set/"+encodeURIComponent(id);}
function openSet(id){
 if(!db.sets.some(s=>s.id===id))return;
 if(location.hash!==setPath(id))history.pushState(null,"",setPath(id));
 db.selected=id;save();home();window.scrollTo(0,0);
}
function sortedSets(){return [...db.sets].sort((a,b)=>Number(!!b.starred)-Number(!!a.starred));}
function setOptions(current){
 return sortedSets().map(set=>'<a href="'+setPath(set.id)+'" class="picker-item" data-open="'+esc(set.id)+'" '+(set.id===current.id?'aria-current="true"':'')+'><span class="mini-cover" aria-hidden="true">▤</span><span><strong>'+esc(set.title)+'</strong><small>'+set.cards.length+' cards'+(set.starred?' · Bookmarked':'')+'</small></span>'+(set.id===current.id?'<b>'+resultIcon()+'</b>':'')+'</a>').join("");
}
function bindSetLinks(container){
 container.onclick=e=>{
  const link=e.target.closest("a[data-open]");
  if(link && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey){e.preventDefault();openSet(link.dataset.open);}
 };
}
function library(){
 run=null;
 const sets=sortedSets(), total=sets.reduce((sum,set)=>sum+set.cards.length,0);
 const featured=deck(), fresh=sets.length===1 && featured?.id===publicSet.id && !featured.cards.some(c=>c.attempts);
 $("#app").innerHTML='<section id="library-home"><div class="library-banner"><div class="library-intro"><h1>Your study library</h1><p>'+sets.length+' study '+(sets.length===1?'set':'sets')+' · '+total+' cards</p><div class="actions">'+(featured?'<button class="primary" id="resume-set">'+(fresh?'Try 3 arcade cards':'Open last set')+'</button>':'')+'<button id="library-create">Create a set</button></div></div><div class="folio" aria-hidden="true"><i></i><i></i><i><b>✦</b></i></div></div><div class="library-heading"><h2>My sets</h2><div class="library-filters"><input id="set-search" type="search" aria-label="Find a study set" placeholder="Find a set…"><button id="star-filter" aria-pressed="false">'+markIcon("set",false)+' Bookmarked</button></div></div><div class="shelf" id="shelf"></div></section>';
 const shelf=$("#shelf");
 function showSets(){
  const query=normalize($("#set-search").value);
  const starred=$("#star-filter").getAttribute("aria-pressed")==="true";
  const visible=sortedSets().filter(s=>(!starred || s.starred) && normalize(s.title).includes(query));
  shelf.innerHTML=visible.map(set=>{
   const mastered=set.cards.filter(c=>c.level===3).length;
   const tint=Array.from(set.id).reduce((n,c)=>n+c.charCodeAt(0),0)%4;
   return '<article class="shelf-card tint-'+tint+'"><div class="shelf-top"><span class="book-icon" aria-hidden="true">▤</span><button class="shelf-star" data-star="'+esc(set.id)+'" aria-label="Bookmark '+esc(set.title)+'" aria-pressed="'+!!set.starred+'">'+markIcon("set",set.starred)+'</button></div><a data-open="'+esc(set.id)+'" href="'+setPath(set.id)+'">'+esc(set.title)+'</a><p>'+set.cards.length+' cards</p><div class="shelf-meter"><i style="width:'+100*mastered/set.cards.length+'%"></i></div><div class="shelf-footer"><small>'+mastered+' mastered</small><button type="button" data-remove="'+esc(set.id)+'" aria-label="Remove '+esc(set.title)+' from My sets">Remove</button></div></article>';
  }).join("") || '<p class="muted">'+(!db.sets.length?'Create your first set to start studying.':starred?'No bookmarked sets match.':'No sets match your search.')+'</p>';
  shelf.querySelectorAll("[data-remove]").forEach(button=>button.onclick=()=>confirmDeletion(button.dataset.remove,library));
  shelf.querySelectorAll("[data-star]").forEach(button=>button.onclick=()=>{
   const set=db.sets.find(s=>s.id===button.dataset.star);toggleStar(set);showSets();
   const replacement=[...shelf.querySelectorAll("[data-star]")].find(b=>b.dataset.star===set.id);
   (replacement||$("#star-filter")).focus();
  });
 }
 $("#library-create").onclick=()=>$("#new").click();
 if(featured)$("#resume-set").onclick=()=>{openSet(featured.id);if(fresh)$("#try-round").click();};
 $("#set-search").oninput=showSets;
 $("#star-filter").onclick=e=>{const b=e.currentTarget;b.setAttribute("aria-pressed",String(b.getAttribute("aria-pressed")!=="true"));showSets();};
 bindSetLinks(shelf);showSets();
}
function toggleStar(item){
 item.starred=!item.starred;
 item.starredAt=Math.max(Date.now(),(item.starredAt||0)+1);
 save();scheduleSync();
}
function renderRoute(){
 if(location.hash.startsWith("#set/")){
  const set=db.sets.find(s=>setPath(s.id)===location.hash);
  if(set){db.selected=set.id;save();home();return;}
  history.replaceState(null,"",location.pathname+location.search);
 }
 library();
}
window.addEventListener("popstate",renderRoute);
document.addEventListener("click",e=>{
 const picker=$("#picker");
 if(picker?.open && !picker.contains(e.target))picker.open=false;
});
document.addEventListener("keydown",e=>{
 const picker=$("#picker");
 if(e.key==="Escape" && picker?.open){picker.open=false;picker.querySelector("summary").focus();}
});
function setMasteryText(set){
 const mastered=set.cards.filter(card=>card.level===3).length;
 return set.cards.length+" cards · "+Math.round(100*mastered/(set.cards.length||1))+"% mastered";
}
function masterySummary(d){
 const counts=labels.map((_,i)=>d.cards.filter(c=>masteryTier(c)===i).length);
 return '<h2>Your mastery</h2><p class="mastery-total"><strong>'+counts[3]+'</strong> of '+d.cards.length+' cards mastered</p><div class="meter mastery-bar" aria-hidden="true">'+counts.map((count,i)=>count?'<span class="s'+i+'" style="flex:'+count+'"></span>':'').reverse().join("")+'</div>'+labels.map((l,i)=>i===4 && !counts[i] ? "" : '<div class="stat"><span><i class="dot s'+i+'"></i>'+l+'</span><span class="stat-values"><span>'+Math.round(1000*counts[i]/(d.cards.length||1))/10+'%</span><b>'+counts[i]+'</b></span></div>').reverse().join("");
}
function studyModeButtons(){
 const modes=[
  ["Learn","Practice cards that need more work.",'<path d="m3 8 9-4 9 4-9 4zM3 12l9 4 9-4M3 16l9 4 9-4"/>'],
  ["Test","Take a quiz and review your score.",'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="m8 11 2 2 5-5m-7 9h7"/>']
 ];
 return modes.map(([name,description,icon])=>
  '<button type="button" class="mode" data-mode="'+name+'"><span class="mode-heading"><span class="mode-icon"><svg aria-hidden="true" viewBox="0 0 24 24">'+icon+'</svg></span>'+
  '<strong>'+name+'</strong><svg class="mode-arrow" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h14m-5-5 5 5-5 5"/></svg></span>'+
  '<span class="mode-description">'+description+'</span></button>').join("");
}
function home(){
 run=null;
 const d=deck();
 if(!d){
  $("#app").innerHTML='<section class="session" id="empty-library"><h1>No study sets</h1><p>Create a set to start studying.</p><button class="primary" id="empty-create">Create set</button></section>';
  $("#empty-create").onclick=()=>$("#new").click();
  return;
 }

 $("#app").innerHTML='<nav class="set-nav" aria-label="Study set navigation"><a href="./" data-library>Library</a><span aria-hidden="true">/</span><span>Study set</span><details id="picker"><summary>Switch set <svg class="picker-chevron" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="m3.5 6 4.5 4 4.5-4" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg></summary><div class="picker-panel"><div class="picker-title">Your library</div><div id="picker-items">'+setOptions(d)+'</div></div></details></nav><section class="hero">'+starControl("set",0,d)+'<div class="copy"><div class="eyebrow">Study set</div><h1>'+esc(d.title)+'</h1><p id="set-mastery">'+setMasteryText(d)+'</p></div><div class="art" aria-hidden="true"><i class="paper"></i><i class="paper second"></i><i class="paper front"><i class="star"></i></i></div></section><div class="layout"><div class="study-column"><section><h2>Study modes</h2><div class="modes">'+studyModeButtons()+'</div></section><section class="set-flashcards" id="set-flashcards" aria-label="Flashcards"></section></div><aside class="study-sidebar"><section class="panel">'+masterySummary(d)+'</section><section class="panel review-panel"><h2 id="review-title"></h2><p class="picker-help">Select a term to show its flashcard.</p><div id="review-links" role="group" aria-labelledby="review-title"></div></section></aside></div><section class="cards"><div class="row"><h2>Cards in this set</h2><button id="delete-set">Delete set</button></div><label class="card-search">Find a card<input type="search" id="card-search" placeholder="Search terms and definitions"></label><p id="search-status" role="status"></p>'+d.cards.map((c,i)=>'<div class="card"><strong>'+esc(c.term)+'</strong><span>'+esc(c.def)+'</span><div class="card-meta">'+masteryBadge(c)+''+starControl("card",i,c)+'</div></div>').join("")+'</section>';
 bindStars();
 mountFlashcards(d);
 const firstVisit=d.id===publicSet.id && !db.sets.some(s=>s.id!==publicSet.id && s.id!=="engineering") && !d.cards.some(card=>card.attempts);
 if(firstVisit){
  $(".hero .eyebrow").textContent="Welcome to Examlet";
  $(".hero h1").textContent="Try your first study round";
  $(".hero .copy").insertAdjacentHTML("beforeend","<p>Explore three arcade vocabulary cards, or start with your own material.</p>");
  $(".hero .copy").insertAdjacentHTML("beforeend",'<div class="actions hero-actions"><button id="try-round" class="primary">Try 3 cards</button><button id="first-create">Create my set</button></div>');
  $("#try-round").onclick=()=>{mode="Learn";startRound(prioritize(deck().cards.map((_,i)=>i)).slice(0,3),preferences.Learn,3);};
  $("#first-create").onclick=()=>$("#new").click();
 }
 $("#card-search").oninput=e=>{
  const query=normalize(e.target.value);
  let matches=0;
  document.querySelectorAll(".cards .card").forEach((row,i)=>{
   const card=d.cards[i];
   row.hidden=query!=="" && !normalize(card.term+" "+card.def).includes(query);
   if(!row.hidden)matches++;
  });
  $("#search-status").textContent=query?matches+" of "+d.cards.length+" cards":"";
 };
 $("#delete-set").onclick=()=>confirmDeletion(d.id);
 bindSetLinks($("#picker-items"));
 document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>configure(b.dataset.mode));
}
function confirmDeletion(id,onCancel=home){
 const set=db.sets.find(item=>item.id===id);
 if(!set){home();return;}
 const attempts=set.cards.reduce((sum,card)=>sum+(card.attempts||0),0);
 $("#app").innerHTML='<section class="session" id="delete-page"><h1>Are you sure?</h1><p>Delete <strong>'+esc(set.title)+'</strong> and its study progress?</p><p>'+set.cards.length+' cards · '+attempts+' recorded answers</p><p>Sync will also remove this set from your connected devices. This cannot be undone in Examlet.</p><div class="actions"><button id="keep-set">Keep set</button><button class="danger" id="confirm-delete">Delete set</button></div></section>';
 $("#keep-set").onclick=onCancel;
 $("#keep-set").focus();
 $("#confirm-delete").onclick=()=>{
  db.deletedIds=[...new Set([...(db.deletedIds||[]),id])];
  db.sets=db.sets.filter(item=>item.id!==id);
  if(db.selected===id)db.selected=db.sets[0]?.id??null;
  save();scheduleSync();history.replaceState(null,"",location.pathname+location.search);library();
 };
 window.scrollTo(0,0);
}
document.querySelectorAll(".close").forEach(b=>b.onclick=()=>b.closest("dialog").close());
$("#new").onclick=()=>{if(run && !confirm("Leave this session? Completed answers are saved."))return; $("#editor").showModal();};
$("#setform").onsubmit=async e=>{
 e.preventDefault();
 if(!$("#pairs").value.trim() && $("#cardfile").files[0] && !await previewFile())return;
 const cards=$("#pairs").value.trim().split(/\r?\n/).map(line=>{const match=line.match(/^([^\t|]+)[\t|](.+)$/);return match && {term:match[1].trim(),def:match[2].trim(),level:0,attempts:0};});
 const title=$("#title").value.trim();
 if(!title || cards.length<2 || cards.some(c=>!c?.term || !c?.def) || ["term","def"].some(k=>new Set(cards.map(c=>normalize(c[k]))).size!==cards.length)){alert("Give the set a name and enter at least two cards. Each term and definition must be unique.");return;}
 const id=crypto.randomUUID(); db.sets.push({id,title,cards}); db.selected=id;save();scheduleSync();$("#import-status").textContent="";$("#editor").close();e.target.reset();openSet(id);
};
const formatInputs = [...document.querySelectorAll("#format-list input")];
const preferences = { Learn: [...formats], Test: [...formats] };
try {
 const stored = JSON.parse(localStorage.getItem("recall-learn-formats"));
 if(Array.isArray(stored)) preferences.Learn = formats.filter(f=>f==="Multiple choice" || stored.includes(f));
} catch {}
function eligibleLearnCards(cards,indices){
 if(indices.some(i=>cards[i].level===0))return indices.filter(i=>cards[i].level!==3);
 return indices;
}
function sessionPool(){
 const cards=deck().cards;
 const indices=cards.flatMap((card,i)=>(!$("#starred-only").checked || card.starred) && (mode!=="Learn" || !$("#weak-only").checked || card.level===1) ? [i] : []);
 return mode==="Learn" && !$("#starred-only").checked?eligibleLearnCards(cards,indices):indices;
}
function updateScope(){
 const count=sessionPool().length;
 if(mode==="Test"){
  $("#count").max=Math.max(1,count);
  $("#count").value=Math.min(Number($("#count").value)||1,Math.max(1,count));
 }
 $("#scope-summary").textContent=count
  ? count+" "+(count===1?"card":"cards")+" available."+(mode==="Learn"?($("#starred-only").checked?" All starred cards are included, even mastered ones.":" Mastered cards sit out while unseen cards remain."):"")
  : "No cards match. Change the filters or star a card in your set.";
 $("#start-session").disabled=!count && !(run?.mode==="Learn" && selectedScope()===run.scope);
}
$("#weak-only").onchange=()=>{
 if($("#weak-only").checked)$("#starred-only").checked=false;
 updateScope();
};
$("#starred-only").onchange=()=>{
 if($("#starred-only").checked)$("#weak-only").checked=false;
 updateScope();
};
const dispatchKey="examlet-learn-dispatch";
const dispatchPolicy={weights:[3,8,2,0.45,16],backlogInterval:3,writtenGap:8,retryGap:3};
const dispatchFields={backlogInterval:$("#backlog-interval"),writtenGap:$("#written-spacing")};
try{
 const saved=JSON.parse(localStorage.getItem(dispatchKey));
 for(const [key,field] of Object.entries(dispatchFields)){
  if([...field.options].some(option=>Number(option.value)===saved?.[key]))dispatchPolicy[key]=saved[key];
 }
}catch{}
function saveDispatchSettings(){
 const settings={};
 for(const [key,field] of Object.entries(dispatchFields)){
  settings[key]=dispatchPolicy[key]=Number(field.value);
 }
 try{localStorage.setItem(dispatchKey,JSON.stringify(settings));}catch{}
}
function configure(m){
 mode=m;
 const learn=m==="Learn";
 $("#dispatch-settings").hidden=!learn;
 $("#dispatch-settings").open=false;
 for(const [key,field] of Object.entries(dispatchFields))field.value=String(dispatchPolicy[key]);
 const editing=learn && run?.mode==="Learn";
 $("#modetitle").textContent=editing?"Learn settings":m+" session";
 $("#start-session").textContent=editing?"Apply changes":"Start session";
 $("#learn-scope").hidden=!learn;
 $("#count-label").style.display=learn?"none":"";
 $("#count").disabled=learn;
 $("#count").max=deck().cards.length;
 $("#count").value=Math.min(10,deck().cards.length);
 $("#weak-only").checked=editing && run.scope==="weak";
 $("#starred-only").checked=editing && run.scope==="starred";
 for(const input of formatInputs){
  input.checked=(editing?run.formats:preferences[m]).includes(input.value);
  input.disabled=learn && input.value==="Multiple choice";
 }
 $("#start-session").disabled=false;
 updateScope();
 $("#settings").showModal();
}
function prioritize(pool){
 const weights=dispatchPolicy.weights, cards=deck().cards;
 const weighted=pool.map(i=>({i,key:-Math.log(1-Math.random())/weights[masteryTier(cards[i])]}))
  .sort((a,b)=>a.key-b.key).map(item=>item.i);
 if(mode!=="Learn")return weighted;
 const learning=weighted.filter(i=>cards[i].level===2)
  .sort((a,b)=>(cards[a].reviewedAt||0)-(cards[b].reviewedAt||0));
 if(!learning.length)return weighted;
 const other=weighted.filter(i=>cards[i].level!==2);
 let nextLearning=0,nextOther=0;
 return weighted.map((_,slot)=>{
  if(nextLearning<learning.length && (slot%dispatchPolicy.backlogInterval===0 || nextOther===other.length))return learning[nextLearning++];
  return other[nextOther++];
 });
}
function nextLearnQuestion(){
 const answered=run.results.length;
 const hasNew=run.firstIndex<run.order.length;
 // A due written follow-up takes its turn before retries or first appearances.
 let nextReview=run.reviews.findIndex(review=>review.stage==="recall" && review.after<=answered);
 if(nextReview<0)nextReview=run.reviews.findIndex(review=>review.after<=answered);
 if(nextReview<0 && !hasNew && run.reviews.length){
  // Only pending reviews remain. Use the earliest one instead of adding filler.
  nextReview=run.reviews.reduce((best,review,i)=>review.after<run.reviews[best].after?i:best,0);
 }
 if(nextReview>=0)return run.reviews.splice(nextReview,1)[0];
 const idx=run.order[run.firstIndex++];
 const card=deck().cards[idx];
 if((card.level===2 || (card.level===3 && card.flashcardCredit)) && run.formats.includes("Written"))return {idx,format:"Written",stage:"recall"};
 return {idx,format:"Multiple choice",stage:"first"};
}
function scheduleLearnReview(ok){
 if(run.allowed && !run.allowed.has(run.idx))return;
 let format,stage;
 if(ok && run.format==="Multiple choice" && run.formats.includes("Written")){
  format="Written";stage="recall";
 }else if(!ok && run.question.stage!=="retry" && !run.retried.has(run.idx)){
  format=run.formats.includes("Flashcard")?"Flashcard":"Multiple choice";
  stage="retry";
  run.retried.add(run.idx);
 }else{return;}
 run.reviews.push({idx:run.idx,format,stage,after:run.results.length+1+(stage==="recall"?dispatchPolicy.writtenGap:dispatchPolicy.retryGap)});
 run.limit++;
}
$("#setup").onsubmit=e=>{
 e.preventDefault();
 const selected=formatInputs.filter(input=>input.checked).map(input=>input.value);
 if(!selected.length){alert("Choose at least one question format.");return;}
 const learn=mode==="Learn";
 const pool=sessionPool();
 if(!pool.length && !(run?.mode==="Learn" && selectedScope()===run.scope)){updateScope();return;}
 const oldGap=dispatchPolicy.writtenGap,oldInterval=dispatchPolicy.backlogInterval;
 if(learn)saveDispatchSettings();
 preferences[mode]=selected;
 if(learn)try{localStorage.setItem("recall-learn-formats",JSON.stringify(selected));}catch{}
 if(learn && run?.mode==="Learn"){
  applyLearnChanges(pool,selected,oldGap,oldInterval);
  return;
 }
 const order=prioritize(pool);
 const limit=learn?order.length:Number($("#count").value);
 startRound(order,selected,limit);
};
function selectedScope(){
 return $("#weak-only").checked?"weak":$("#starred-only").checked?"starred":"all";
}
function applyLearnChanges(pool,formats,oldGap,oldInterval){
 const scope=selectedScope();
 const scopeChanged=scope!==run.scope;
 const asked=run.order.slice(0,run.firstIndex);
 let remaining=run.order.slice(run.firstIndex);
 if(scopeChanged){
  run.allowed=new Set(pool);
  const seen=new Set(asked);
  remaining=pool.filter(idx=>!seen.has(idx));
  run.scope=scope;
 }
 if(scopeChanged || oldInterval!==dispatchPolicy.backlogInterval)remaining=prioritize(remaining);
 run.order=asked.concat(remaining);
 const enableWritten=formats.includes("Written") && !run.formats.includes("Written");
 run.formats=formats;
 run.reviews=run.reviews.filter(review=>(!run.allowed || run.allowed.has(review.idx)) &&
  (review.stage!=="recall" || formats.includes("Written")));
 for(const review of run.reviews){
  if(review.stage==="recall")review.after+=dispatchPolicy.writtenGap-oldGap;
  else review.format=formats.includes("Flashcard")?"Flashcard":"Multiple choice";
 }
 if(enableWritten){
  const visited=new Set(run.graded?[]:[run.idx]);
  for(let i=run.results.length-1;i>=0;i--){
   const {idx,ok,format}=run.results[i];
   if(visited.has(idx))continue;
   visited.add(idx);
   if(ok && format==="Multiple choice" && deck().cards[idx].level===2 && (!run.allowed || run.allowed.has(idx))){
    run.reviews.push({idx,format:"Written",stage:"recall",after:i+1+dispatchPolicy.writtenGap});
   }
  }
 }
 run.limit=run.results.length+(run.graded?0:1)+remaining.length+run.reviews.length;
 const shown=run.results.length+(run.graded?0:1);
 $(".session-progress .eyebrow").textContent="Learn · "+shown+" of "+run.limit;
 $(".session .meter i").style.width=100*(shown-1)/run.limit+"%";
 if(run.graded)$("#next").textContent=run.results.length===run.limit?"View results":"Next question";
 $("#settings").close();
}
function startRound(order,selected,limit){
 run={mode,scope:selectedScope(),formats:shuffle(selected),order,firstIndex:0,reviews:[],retried:new Set(),limit,results:[],graded:false};
 $("#settings").close();next();
}
function choices(card){
 const words=s=>new Set(normalize(s).split(/\W+/).filter(w=>w.length>3 && !["that","with","design"].includes(w)));
 const a=words(card.def+" "+card.term);
 const ranked=deck().cards.filter(c=>c!==card).map(c=>({term:c.term,score:(card.group && c.group===card.group?3:0)+[...words(c.def+" "+c.term)].filter(w=>a.has(w)).length+Math.random()})).sort((a,b)=>b.score-a.score);
 return shuffle([card.term,...ranked.slice(0,3).map(c=>c.term)]);
}
function next(){
 if(run.results.length>=run.limit){finish();return;}
 const n=run.results.length;
 run.question=run.mode==="Learn"?nextLearnQuestion():{idx:run.order[n],format:run.formats[n%run.formats.length]};
 run.idx=run.question.idx;run.format=run.question.format;run.graded=false;
 renderQuestion();
}
function masteryBadge(card){
 const tier=masteryTier(card);
 return '<small class="mastery-badge" data-level="'+tier+'">'+labels[tier]+'</small>';
}
function renderQuestion(){
 const n=run.results.length;
 const formatControl=run.mode==="Learn"?
  '<label class="question-type">Question type <select id="current-format">'+formats.map(f=>'<option'+(f===run.format?' selected':'')+'>'+f+'</option>').join("")+'</select></label>':
  '<p class="muted">'+run.format+'</p>';
 const c=deck().cards[run.idx];
 $("#app").innerHTML='<section class="session"><div class="row"><div class="session-progress"><span class="eyebrow">'+run.mode+' · '+(n+1)+' of '+run.limit+'</span>'+(run.mode==="Learn"?masteryBadge(c):"")+'</div><div class="session-tools">'+(run.mode==="Learn"?'<button type="button" id="learn-settings">Settings</button>':starControl("set",0,deck()))+starControl("card",run.idx,c)+'<button id="exit">Exit</button></div></div><div class="meter"><i style="width:'+100*n/run.limit+'%"></i></div>'+formatControl+'<h1 id="question-prompt" data-format="'+run.format+'" tabindex="-1">'+esc(c.def)+'</h1><div id="answer"></div><div id="response" aria-live="polite"></div></section>';
 bindStars();
 if(run.mode==="Learn")$("#learn-settings").onclick=()=>configure("Learn");
 if(run.mode==="Learn")$("#current-format").onchange=e=>{run.format=e.target.value;renderQuestion();};
 $("#exit").onclick=()=>{if(confirm("End this session and view your results?"))finish();};
 const box=$("#answer");
 if(run.format==="Multiple choice"){
  box.className="choices";
  choices(c).forEach((term,index)=>{
   const button=document.createElement("button");
   const key=String(index+1);
   button.innerHTML='<kbd>'+key+'</kbd><span>'+esc(term)+'</span>';
   button.setAttribute("aria-keyshortcuts",key);
   button.onclick=()=>grade(normalize(term)===normalize(c.term),term);
   box.append(button);
  });
 }
 if(run.format==="Written"){box.innerHTML='<form><label>Your term<input aria-describedby="question-prompt" autocomplete="off" placeholder="Type a term, or leave blank to pass"></label><button class="primary">Submit answer</button></form>';box.firstChild.onsubmit=e=>{e.preventDefault();const v=box.querySelector("input").value;grade(Boolean(v.trim()) && normalize(v)===normalize(c.term),v.trim());};}
 if(run.format==="Flashcard"){box.innerHTML='<p class="muted">Recall the term before revealing it.</p><button class="flip">Reveal term</button>';box.querySelector("button").onclick=()=>{box.innerHTML='<h2>'+esc(c.term)+'</h2><p>Did you recall the term?</p><div class="actions"><button id="miss">Still learning</button><button class="primary" id="know">Got it</button></div>';$("#miss").onclick=()=>grade(false,"Still learning");$("#know").onclick=()=>grade(true,"Got it");};}
 const focusTarget=run.format==="Written"?box.querySelector("input"):$(".session h1");
 focusTarget.focus();
}
function handleStudyKey(event){
 if(!run || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)return;
 if($("dialog[open]") || event.target.isContentEditable || event.target.closest("input,textarea,select"))return;
 let action;
 if(!run.graded && run.format==="Multiple choice" && /^[1-4]$/.test(event.key)){
  action=document.querySelectorAll("#answer.choices button")[Number(event.key)-1];
 }else if(run.graded && (event.key===" " || event.key==="ArrowRight")){
  const focusedControl=event.target.closest("button,a");
  if(event.key===" " && focusedControl && focusedControl.id!=="next")return;
  action=$("#next");
 }
 if(!action || action.disabled)return;
 event.preventDefault();
 if(!event.repeat)action.click();
}
document.addEventListener("keydown",handleStudyKey);
function feedbackHeading(ok){
 return '<strong><span aria-hidden="true">'+resultIcon(ok)+'</span> '+(ok?'Correct':'Incorrect')+'</strong>';
}
function celebrate(target){
 if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 const burst=document.createElement("span");
 burst.className="confetti";
 burst.setAttribute("aria-hidden","true");
 const colors=["#138961","#8954c6","#edac23","#dc5189","#328daf"];
 for(let i=0;i<24;i++){
  const piece=document.createElement("i");
  piece.style.setProperty("--travel",(Math.random()*180-90)+"px");
  piece.style.setProperty("--spin",(Math.random()*540-270)+"deg");
  piece.style.left=(8+Math.random()*84)+"%";
  piece.style.animationDelay=Math.random()*120+"ms";
  piece.style.background=colors[i%colors.length];
  burst.append(piece);
 }
 target.append(burst);
 setTimeout(()=>burst.remove(),1200);
}
function recordRecallOutcome(card,correct){
 card.thirdConsecutiveMiss=!correct && card.missStreak>=2;
 card.missStreak=correct?0:Math.min(2,(card.missStreak||0)+1);
}
function grade(ok,answer){
 if(run.graded)return;
 run.graded=true;
 const card=deck().cards[run.idx];
 let correctLevel=card.level>=2?3:2;
 if(run.mode==="Learn" && run.formats.includes("Written")){
  correctLevel=run.format==="Written" || card.level===3 ? 3 : 2;
 }
 recordAttempt(card);
 if(run.mode==="Learn")card.flashcardCredit=false;
 if(ok || run.format!=="Flashcard")recordRecallOutcome(card,ok);
 card.level=ok?correctLevel:1;
 const result={idx:run.idx,format:run.format,ok,answer,correctLevel,reviewedAt:card.reviewedAt};
 if(run.mode==="Learn"){
  $("#current-format").disabled=true;
  const before=run.reviews.length;
  scheduleLearnReview(ok);
  if(run.reviews.length>before)result.followUp=run.reviews.at(-1);
 }
 run.results.push(result);save();scheduleSync();
 if(run.mode==="Test"){next();return;}
 showLearnFeedback(result);
}
function markWrittenCorrect(result){
 if(result.ok || result.format!=="Written")return;
 result.ok=true;
 const card=deck().cards[result.idx];
 if(card.reviewedAt===result.reviewedAt){
  card.level=result.correctLevel;
  recordRecallOutcome(card,true);
  card.reviewedAt=Math.max(Date.now(),card.reviewedAt+1);
  result.reviewedAt=card.reviewedAt;
  save();scheduleSync();
 }
}
function markUnsure(result){
 if(result.unsure || !result.ok || result.format!=="Written")return;
 result.unsure=true;
 const card=deck().cards[result.idx];
 if(card.reviewedAt===result.reviewedAt){
  card.level=1;
  card.reviewedAt=Math.max(Date.now(),card.reviewedAt+1);
  save();scheduleSync();
 }
 if(run?.mode==="Learn" && run.formats.includes("Written") && (!run.allowed || run.allowed.has(result.idx))){
  run.reviews.push({idx:result.idx,format:"Written",stage:"recall",after:run.results.length+dispatchPolicy.writtenGap});
  run.limit++;
 }
}
function showLearnFeedback(result){
 const badge=$(".session-progress .mastery-badge");
 const tier=masteryTier(deck().cards[result.idx]);
 badge.dataset.level=tier;
 badge.textContent=labels[tier];
 const {ok,format,answer,idx}=result;
 const override=!ok && format==="Written" && Boolean(answer.trim());
 const needsCorrection=!ok && !result.copied;
 $("#answer").innerHTML="";
 $("#response").innerHTML='<div class="feedback '+(ok?'right':'wrong')+'">'+feedbackHeading(ok)+'<p>'+(ok?'':'Correct answer: ')+esc(deck().cards[idx].term)+'</p>'+
  (ok && format==="Written"?(result.unsure?'<p>Written review queued.</p>':'<button id="unsure" title="Practice this written question again">Unsure · practice again</button>'):'')+
  (format==="Written" && !ok?'<p>Your answer: '+(answer?esc(answer):'No answer')+'</p>':'')+
  (override?'<button id="override-grade">Mark my answer correct</button>':'')+
  (needsCorrection?'<form id="copy-form"><label>Type the correct term to continue<input id="copy-input" autocomplete="off" autocapitalize="off" spellcheck="false"></label><button>Check term</button><span id="copy-status" role="status"></span></form>':result.copied && !ok?'<p class="copy-done">'+resultIcon()+' Correction practiced</p>':'')+
  '</div><button class="primary" id="next" aria-keyshortcuts="Space ArrowRight">'+(run.results.length===run.limit?'View results':'Next question')+'</button> <small class="muted">Space or →</small>';
 if(ok && format==="Written" && !result.unsure)$("#unsure").onclick=()=>{
  markUnsure(result);
  showLearnFeedback(result);
 };
 if(override)$("#override-grade").onclick=()=>{
  markWrittenCorrect(result);
  const retry=run.reviews.indexOf(result.followUp);
  if(retry>=0){run.reviews.splice(retry,1);run.limit--;run.retried.delete(idx);}
  showLearnFeedback(result);
 };
 $("#next").onclick=next;
 $("#next").disabled=needsCorrection;
 if(needsCorrection){
  const field=$("#copy-input");field.focus();
  $("#copy-form").onsubmit=event=>{
   event.preventDefault();
   if(!field.value.trim() || normalize(field.value)!==normalize(deck().cards[idx].term)){
    $("#copy-status").textContent=" Check the term shown above and try again.";field.focus();return;
   }
   result.copied=true;showLearnFeedback(result);
  };
 }else $("#next").focus();
 if(ok && !result.unsure)celebrate($("#response .feedback"));
}
function finish(r=run, refresh=false){
 const correct=r.results.filter(x=>x.ok).length;
 $("#app").innerHTML='<section class="session"><div class="eyebrow">'+r.mode+' results</div><h1>'+correct+' of '+r.results.length+' correct</h1><p class="muted">'+(r.results.length?'Your mastery has been updated. Missed cards receive more practice in future sessions.':'No questions answered.')+'</p>'+r.results.map((x,i)=>{const c=deck().cards[x.idx];return '<div class="feedback '+(x.ok?'right':'wrong')+'">'+feedbackHeading(x.ok)+' · '+esc(c.term)+'<p>'+esc(c.def)+'</p><small>'+x.format+' · Your answer: '+(x.answer?esc(x.answer):'No answer')+'</small>'+(x.unsure?'<p>Marked unsure</p>':r.mode==="Test" && x.ok && x.format==="Written"?'<p><button data-unsure="'+i+'">Unsure · mark for practice</button></p>':'')+(r.mode==="Test" && !x.ok && x.format==="Written" && Boolean(x.answer.trim())?'<p><button data-override="'+i+'">Mark my answer correct</button></p>':'')+'</div>';}).join("")+'<button class="primary" id="back">Back to study set</button></section>';run=null;$("#back").onclick=home;if(!refresh)window.scrollTo(0,0);
 document.querySelectorAll("[data-unsure]").forEach(button=>button.onclick=()=>{
  markUnsure(r.results[Number(button.dataset.unsure)]);
  finish(r,true);
 });
 document.querySelectorAll("[data-override]").forEach(button=>button.onclick=()=>{
  markWrittenCorrect(r.results[Number(button.dataset.override)]);
  finish(r,true);
 });
 if(!refresh && r.mode==="Test" && correct>0)celebrate($(".session h1"));
}
document.addEventListener("click",event=>{
 const link=event.target.closest("a[data-library]");
 if(!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
 event.preventDefault();
 if(run && !confirm("Leave this session? Completed answers are saved."))return;
 if(location.hash)history.pushState(null,"",location.pathname+location.search);
 library();window.scrollTo(0,0);
});
renderRoute();
async function previewFile(){
 const file=$("#cardfile").files[0];
 if(!file)return false;
 const message=$("#import-status");
 try{
  const bytes=await file.arrayBuffer();
  if($("#cardfile").files[0]!==file)return false;
  const prefix=new Uint8Array(bytes,0,Math.min(2,bytes.byteLength));
  const encoding=prefix[0]===255 && prefix[1]===254?"utf-16le":prefix[0]===254 && prefix[1]===255?"utf-16be":"utf-8";
  const content=new TextDecoder(encoding).decode(bytes).trim();
  $("#pairs").value=content;
  if(!$("#title").value.trim())$("#title").value=file.name.replace(/\.[^.]*$/,"").replace(/[_-]+/g," ").slice(0,80);
  message.textContent=content?content.split(/\r?\n/).length+" rows loaded. Review the cards and save your set.":"This file is empty.";
  return Boolean(content);
 }catch{message.textContent="The file could not be read. Choose it again or paste your cards.";return false;}
}
$("#cardfile").onchange=previewFile;
