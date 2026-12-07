// Only cache Examlet’s public interface. Google Drive and sign-in stay online.
const shell = new URL("./", self.location.href);
const cacheName = "examlet-android-shell-1";
const assets = new Set(["style.css","app.js","flashcards.js","sync.js","devices.js","examlet-logo.svg","privacy.html"]);
self.addEventListener("install", event => {
 event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  const page = await fetch(shell, {cache:"reload"});
  if (!page.ok) throw Error("Examlet is unavailable");
  const html = await page.clone().text();
  const files = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
   .map(match => match[1]).filter(path => assets.has(path.split("?")[0]));
  await cache.addAll([...new Set(files)].map(path => new Request(new URL(path,shell),{cache:"reload"})));
  await cache.put(shell,page);
  await self.skipWaiting();
 })());
});
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", event => {
 const url = new URL(event.request.url);
 if(event.request.method!=="GET" || url.origin!==shell.origin)return;
 const page = event.request.mode==="navigate" && (url.pathname===shell.pathname || url.pathname===shell.pathname+"index.html");
 if(!page && ![...assets].some(name=>url.pathname===shell.pathname+name))return;
 event.respondWith((async () => {
  const cache=await caches.open(cacheName);
  const key=page?shell:event.request;
  try{
   const response=await fetch(event.request);
   if(response.ok)await cache.put(key,response.clone());
   return response;
  }catch(error){const saved=await cache.match(key);if(saved)return saved;throw error;}
 })());
});
