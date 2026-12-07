const themeMedia = matchMedia("(prefers-color-scheme: dark)");
let savedTheme;
try { savedTheme=localStorage.getItem("examlet-theme"); } catch {}
function applyTheme(){
 const dark=(savedTheme || (themeMedia.matches?"dark":"light"))==="dark";
 document.documentElement.dataset.theme=dark?"dark":"light";
 $("#theme").setAttribute("aria-label",dark?"Switch to light mode":"Switch to dark mode");
 $("#theme").title=$("#theme").getAttribute("aria-label");
}
applyTheme();
themeMedia.addEventListener("change",applyTheme);
$("#theme").onclick=()=>{
 savedTheme=document.documentElement.dataset.theme==="dark"?"light":"dark";
 try {localStorage.setItem("examlet-theme",savedTheme);}catch{}
 applyTheme();
};
function checkLibrary(data){
 if(data?.app!=="Examlet" || data.version!==1 || !Array.isArray(data.sets) || !Array.isArray(data.deletedIds) || data.deletedIds.some(id=>typeof id!=="string"))
  throw Error("Choose a library file saved by Examlet.");
 for(const set of data.sets){
  if(!Array.isArray(set.cards) || set.cards.length<2)throw Error("This library contains an incomplete set.");
  for(const c of set.cards){
   if(!Number.isSafeInteger(c.attempts) || c.attempts<0)throw Error("This library contains invalid progress.");
   for(const [key,value] of Object.entries(c.byDevice||{})){
    if(!/^[a-z0-9-]+$/i.test(key) || !Number.isSafeInteger(value) || value<0 || key in Object.prototype)throw Error("Invalid device progress.");
   }
  }
 }
 return data;
}
function librarySnapshot(){return {app:"Examlet",version:1,sets:db.sets,deletedIds:db.deletedIds||[]};}
function mergeLibrary(local,other){
 const deletedIds=[...new Set([...local.deletedIds,...other.deletedIds])].sort();
 const sets=mergeSets(local.sets,other.sets).filter(set=>!deletedIds.includes(set.id));
 return {app:"Examlet",version:1,sets,deletedIds};
}
function applyLibrary(snapshot){
 const before=db.selected;
 db.sets=snapshot.sets;db.deletedIds=snapshot.deletedIds;
 if(!db.sets.some(s=>s.id===before))db.selected=db.sets[0]?.id??null;
 save();
 if(before!==db.selected){$("#settings").close();renderRoute();}
 else if(!run && ($("#picker") || $("#empty-library") || $("#library-home")))renderRoute();
}
$("#export-library").onclick=()=>{
 const url=URL.createObjectURL(new Blob([JSON.stringify(librarySnapshot())],{type:"application/json"}));
 const link=document.createElement("a");link.href=url;link.download="Examlet-library.json";link.click();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
 $("#library-status").textContent="Library file prepared. It contains your cards and progress.";
};
$("#import-library").onclick=()=>$("#library-file").click();
$("#library-file").onchange=async event=>{
 const file=event.target.files[0];if(!file)return;
 try{
  const data=checkLibrary(JSON.parse(await file.text()));
  // A manual transfer adds sets. Deletions from another library require live sync.
  const merged=mergeLibrary(librarySnapshot(),{...data,deletedIds:[]});
  applyLibrary(merged);scheduleSync();
  $("#library-status").textContent="Import complete. Your library has "+db.sets.length+" study sets.";
 }catch(error){$("#library-status").textContent=error instanceof SyntaxError?"Choose a valid Examlet library file.":error.message;}
 event.target.value="";
};
// Public browser client registered for the Examlet Pages origin.
const googleClientId="3967542683-gp7opcp5fi59u35ejavjc89iaa0v2tav.apps.googleusercontent.com";
const driveScope="https://www.googleapis.com/auth/drive.appdata";
const driveBase="https://www.googleapis.com/drive/v3/files";
const uploadBase="https://www.googleapis.com/upload/drive/v3/files";
const googleSessionKey="examlet-google-tab";
let googleClient;
function connectGoogle(token){
 connection={provider:"google",token,cache:new Map(),fileId:null};
 $("#google-panel").hidden=false;$("#google-connect").disabled=false;
 $("#disconnect").hidden=false;$("#advanced-sync").hidden=true;
 $("#google-connect").textContent="Sync now";$("#sync-open").textContent="Syncing…";
 syncNow();
}
function restoreGoogle(){
 try{
  const saved=JSON.parse(sessionStorage.getItem(googleSessionKey));
  if(saved && typeof saved.token==="string" && saved.token && Number.isFinite(saved.expiresAt) && saved.expiresAt>Date.now()){
   connectGoogle(saved.token);
  }else{sessionStorage.removeItem(googleSessionKey);}
 }catch{}
}
function prepareGoogle(){
 if(!googleClientId)return;
 $("#google-panel").hidden=false;
 const button=$("#google-connect");
 button.disabled=connection?.provider!=="google";
 const script=document.createElement("script");
 script.src="https://accounts.google.com/gsi/client";script.async=true;
 script.onload=()=>{
  googleClient=google.accounts.oauth2.initTokenClient({
   client_id:googleClientId,scope:driveScope,include_granted_scopes:false,
   callback:response=>{
    if(response.error || !google.accounts.oauth2.hasGrantedAllScopes(response,driveScope)){
     syncMessage("Google access was not granted. Your local library is available.");return;
    }
    const token=response.access_token,expiresAt=Date.now()+Number(response.expires_in)*1000;
    try{sessionStorage.setItem(googleSessionKey,JSON.stringify({token,expiresAt}));}catch{}
    connectGoogle(token);
   },
   error_callback:()=>syncMessage("Google sign-in did not finish. You can try again.")
  });
  button.disabled=false;
 };
 script.onerror=()=>{if(connection?.provider==="google")return;syncMessage("Google sign-in could not load. Reopen Examlet or use a library file.");};
 document.head.append(script);
 button.onclick=()=>{
  if(connection?.provider==="google"){syncNow();return;}
  if(connection){syncMessage("Disconnect GitHub before connecting Google.");return;}
  googleClient.requestAccessToken({prompt:"select_account"});
 };
}
async function syncGoogle(current){
 async function api(url,init={}){
  if(connection!==current)throw Error("Disconnected");
  const response=await fetch(url,{cache:"no-store",...init,headers:{Authorization:"Bearer "+current.token,...init.headers}});
  if(response.status===401 && connection===current){
   current.expired=true;$("#disconnect").click();
   throw Error("Google access expired. Connect again to continue syncing.");
  }
  if(!response.ok)throw Error("Google Drive could not sync ("+response.status+"). Your progress is saved on this device.");
  return response.json();
 }
 let remote={app:"Examlet",version:1,sets:[],deletedIds:[]},page="";
 do{
  const query=new URLSearchParams({spaces:"appDataFolder",q:"trashed = false and name = 'Examlet-library.json'",fields:"nextPageToken,files(id,version)",pageSize:"100"});
  if(page)query.set("pageToken",page);
  const list=await api(driveBase+"?"+query);
  for(const file of list.files){
   let entry=current.cache.get(file.id);
   if(!entry || entry.version!==file.version){
    entry={version:file.version,data:checkLibrary(await api(driveBase+"/"+file.id+"?alt=media"))};
    current.cache.set(file.id,entry);
   }
   remote=mergeLibrary(remote,entry.data);
  }
  page=list.nextPageToken;
 }while(page);
 if(connection!==current)return;
 const local=librarySnapshot();
 const merged=mergeLibrary(local,remote);
 if(JSON.stringify(merged)!==JSON.stringify(remote)){
  // Each browser session writes only its own file. Concurrent devices never overwrite one another.
  if(current.fileId){
   await api(uploadBase+"/"+current.fileId+"?uploadType=media",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(merged)});
  }else{
   const boundary="examlet-"+crypto.randomUUID();
   const metadata=JSON.stringify({name:"Examlet-library.json",parents:["appDataFolder"]});
   const body=["--"+boundary,"Content-Type: application/json; charset=UTF-8","",metadata,"--"+boundary,"Content-Type: application/json","",JSON.stringify(merged),"--"+boundary+"--",""].join("\r\n");
   const created=await api(uploadBase+"?uploadType=multipart&fields=id",{method:"POST",headers:{"Content-Type":"multipart/related; boundary="+boundary},body});
   current.fileId=created.id;
  }
 }
 if(connection!==current)return;
 const latest=librarySnapshot(),updated=mergeLibrary(latest,merged);
 if(JSON.stringify(updated)!==JSON.stringify(latest))applyLibrary(updated);
 syncMessage("Google Drive synced at "+new Date().toLocaleTimeString());$("#sync-open").textContent="Synced";
}
$("#sync-open").addEventListener("click",prepareGoogle,{once:true});

restoreGoogle();
