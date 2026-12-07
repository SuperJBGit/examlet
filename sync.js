const deviceId = crypto.randomUUID();
let connection = null, syncTimer, syncing = false, syncAgain = false;
function recordAttempt(card) {
 card.legacyAttempts ??= card.attempts || 0;
 card.byDevice ??= {};
 card.byDevice[deviceId] = (card.byDevice[deviceId] || 0) + 1;
 card.attempts++;
 card.reviewedAt = Math.max(Date.now(),(card.reviewedAt||0)+1);
}
function mergeStar(item, remote){
 const here=item.starredAt||0, there=remote.starredAt||0;
 if(there>here || (there && there===here && !remote.starred)){
  item.starred=Boolean(remote.starred);item.starredAt=there;
 }
}
function mergeSets(local, incoming) {
 const sets = new Map(local.map(set=>[set.id, structuredClone(set)]));
 for(const other of incoming){
  if(!Array.isArray(other.cards) || !other.cards.length || typeof other.title!=="string" || typeof other.id!=="string" ||
     other.cards.some(c=>typeof c.term!=="string" || typeof c.def!=="string" || !Number.isInteger(c.level) || c.level<0 || c.level>3 || (c.missStreak!==undefined && ![0,1,2].includes(c.missStreak))))throw Error("The remote study data is invalid.");
  const set = sets.get(other.id);
  if(!set){sets.set(other.id,structuredClone(other));continue;}
  mergeStar(set,other);
  const cards = new Map(set.cards.map(c=>[c.term,c]));
  for(const remote of other.cards){
   const card=cards.get(remote.term);
   if(!card){set.cards.push(structuredClone(remote));continue;}
   mergeStar(card,remote);
   const localStamp=card.reviewedAt||0, remoteStamp=remote.reviewedAt||0;
   if(remoteStamp>localStamp || (remoteStamp===localStamp && remote.attempts>card.attempts)){
    card.level=remote.level;card.flashcardCredit=remote.flashcardCredit===true;
    card.missStreak=remote.missStreak||0;
    card.thirdConsecutiveMiss=remote.thirdConsecutiveMiss===true;
   }
   card.reviewedAt=Math.max(localStamp,remoteStamp);
   card.legacyAttempts=Math.max(card.legacyAttempts??card.attempts??0,remote.legacyAttempts??remote.attempts??0);
   card.byDevice??={};
   for(const [id,n] of Object.entries(remote.byDevice||{}))card.byDevice[id]=Math.max(card.byDevice[id]||0,n);
   card.attempts=Object.values(card.byDevice).reduce((a,b)=>a+b,card.legacyAttempts);
  }
 }
 return [...sets.values()].sort((a,b)=>a.id.localeCompare(b.id));
}
function encodeSets(sets,deletedIds){
 const bytes=new TextEncoder().encode(JSON.stringify({version:deletedIds.length?2:1,sets,deletedIds}));
 return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(""));
}
function syncMessage(text){$("#sync-status").textContent=text;}
function scheduleSync(){if(connection){clearTimeout(syncTimer);syncTimer=setTimeout(syncNow,800);}}
async function syncNow(){
 if(!connection)return;
 if(syncing){syncAgain=true;return;}
 syncing=true;
 const current=connection;
 const repoUrl="https://api.github.com/repos/"+current.repo;
 const headers={Authorization:"Bearer "+current.token,Accept:"application/vnd.github+json"};
 const request=(url,options={})=>fetch(url,{headers,cache:"no-store",redirect:"error",...options});
 try{
  syncMessage("Syncing…");
  if(current.provider==="google"){await syncGoogle(current);return;}
  const info=await request(repoUrl);
  if(!info.ok)throw Error("Check the repository name and the token’s repository access.");
  if((await info.json()).private!==true)throw Error("Choose a private repository to sync.");
  const fileUrl=repoUrl+"/contents/recall-studio-data.json";
  let completed=false;
  for(let attempt=0;attempt<3 && !completed;attempt++){
   const read=await request(fileUrl);
   if(!read.ok && read.status!==404)throw Error("Could not read your study data. Try again.");
   const file=read.ok?await read.json():null;
   const raw=file ? new TextDecoder().decode(Uint8Array.from(atob(file.content),c=>c.charCodeAt(0))) : null;
   const data=raw?JSON.parse(raw):{version:1,sets:[]};
   if(![1,2].includes(data.version) || !Array.isArray(data.sets) || (data.version===2 && (!Array.isArray(data.deletedIds) || data.deletedIds.some(id=>typeof id!=="string"))))throw Error("Unsupported study-data file.");
   if(connection!==current)return;
   const deletedIds=[...new Set([...(db.deletedIds||[]),...(data.deletedIds||[])])].sort();
   const merged=mergeSets(db.sets,data.sets).filter(set=>!deletedIds.includes(set.id));
   if(JSON.stringify(data.sets)!==JSON.stringify(merged) || JSON.stringify(data.deletedIds||[])!==JSON.stringify(deletedIds)){
    const write=await request(fileUrl,{method:"PUT",body:JSON.stringify({message:"Sync Examlet study progress",content:encodeSets(merged,deletedIds),...(file?{sha:file.sha}:{})})});
    if(write.status===409 || (!file && write.status===422))continue;
    if(!write.ok)throw Error("Sync could not save. Check the token’s Contents write permission and repository rules.");
   }
   if(connection!==current)return;
   const latestDeleted=[...new Set([...(db.deletedIds||[]),...deletedIds])].sort();
   const updated=mergeSets(db.sets,merged).filter(set=>!latestDeleted.includes(set.id));
   if(JSON.stringify(updated)!==JSON.stringify(db.sets) || JSON.stringify(latestDeleted)!==JSON.stringify(db.deletedIds||[])){
    const lostSelection=!updated.some(set=>set.id===db.selected);
    db.deletedIds=latestDeleted;db.sets=updated;
    if(lostSelection)db.selected=updated[0]?.id??null;
    save();
    if(lostSelection){$("#settings").close();renderRoute();}
    else if(!run && ($("#picker") || $("#empty-library") || $("#library-home")))renderRoute();
   }
   completed=true;
  }
  if(!completed)throw Error("The repository changed during sync. Try again.");
  syncMessage("Synced at "+new Date().toLocaleTimeString());$("#sync-open").textContent="Synced";
 }catch(error){
  if(connection===current || (!connection && current.expired)){syncMessage(error.message || "Sync failed. Local progress is saved.");$("#sync-open").textContent="Sync issue";}
 }finally{
  syncing=false;
  if(syncAgain){syncAgain=false;scheduleSync();}
 }
}
$("#sync-open").onclick=()=>$("#sync-dialog").showModal();
$("#sync-form").onsubmit=event=>{
 event.preventDefault();
 if(!connection){
  const repo=$("#repo-name").value.trim();
  if(!/^[a-z\d-]+\/[\w.-]+$/i.test(repo) || repo.endsWith("/..") || repo.endsWith("/.")){syncMessage("Enter a repository as username/repository.");return;}
  connection={repo,token:$("#sync-key").value.trim()};
  $("#sync-key").value="";$("#sync-key").disabled=true;$("#repo-name").disabled=true;
  $("#disconnect").hidden=false;$("#connect").textContent="Sync now";
 }
 syncNow();
};
$("#disconnect").onclick=()=>{
 if(connection?.provider==="google")try{sessionStorage.removeItem(googleSessionKey);}catch{}
 connection=null;clearTimeout(syncTimer);$("#sync-key").disabled=false;$("#repo-name").disabled=false;
 $("#google-connect").textContent="Continue with Google";$("#advanced-sync").hidden=false;
 $("#disconnect").hidden=true;$("#connect").textContent="Connect and sync";$("#sync-open").textContent="Devices";syncMessage("Disconnected. Local cards and progress are available on this device.");
};
document.addEventListener("visibilitychange",()=>{if(!document.hidden)scheduleSync();});
setInterval(()=>{if(connection && !document.hidden)syncNow();},60000);

