const C='souscle-v5-6',INB='souscle-inbox';
const FILES=['./','index.html','app.js','recu.js','ocr.js','ia.js','packs.js','paie.js','rapport.js','print.css','style.css','manifest.json','icon-192.png','icon-512.png','pdf.min.mjs','pdf.worker.min.mjs'];
const scope=()=>self.registration.scope;
/* isolation « cross-origin » (comme l'appli Mémoire) : permet au moteur d'IA d'utiliser plusieurs cœurs sur GitHub Pages */
const iso=r=>{if(!r||r.status===0||r.type==='opaque'||r.type==='error'||(r.status>=300&&r.status<400))return r;const h=new Headers(r.headers);h.set('Cross-Origin-Opener-Policy','same-origin');h.set('Cross-Origin-Embedder-Policy','credentialless');return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h})};
/* on force le téléchargement frais (jamais la copie du cache HTTP de GitHub) */
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>Promise.all(FILES.map(f=>c.add(new Request(f,{cache:'reload'}))))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==INB&&x!==INBM&&x!=='souscle-vendor'&&x!=='souscle-models'&&!/transformers|onnx/i.test(x)).map(x=>caches.delete(x)))).then(()=>clients.claim())));

/* Réception d'un fichier partagé depuis une autre appli (Partager → Sous Clé). Rien ne quitte le téléphone.
   Le fichier est CHIFFRÉ dès son arrivée avec la clé publique du coffre (ECDH P-256 + HKDF + AES-256-GCM, clé éphémère par fichier) :
   le nom, le type et le contenu ne sont jamais écrits en clair. Seule la clé de coffre (mot de passe) rouvre la clé privée.
   Pas de clé publique (coffre jamais déverrouillé depuis cette version) : on refuse plutôt que de ranger en clair. */
const INBM='souscle-inbox-meta',MAXF=40e6,MAXN=12;
async function pubInbox(){try{const r=await(await caches.open(INBM)).match(new URL('inbox-pub.json',scope()).href);return r?await r.json():null}catch(e){return null}}
const b64=u=>{let s='';for(const x of u)s+=String.fromCharCode(x);return btoa(s)};
async function sceller(jwk,bytes,meta){const S=crypto.subtle,E={name:'ECDH',namedCurve:'P-256'},pub=await S.importKey('jwk',jwk,E,false,[]),eph=await S.generateKey(E,true,['deriveBits']),
 bits=await S.deriveBits({name:'ECDH',public:pub},eph.privateKey,256),hk=await S.importKey('raw',bits,'HKDF',false,['deriveKey']),
 ak=await S.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(0),info:new TextEncoder().encode('sous-cle-inbox-v1')},hk,{name:'AES-GCM',length:256},false,['encrypt']),
 iv=crypto.getRandomValues(new Uint8Array(12)),m=new TextEncoder().encode(JSON.stringify(meta)),pt=new Uint8Array(4+m.length+bytes.length);
 new DataView(pt.buffer).setUint32(0,m.length);pt.set(m,4);pt.set(bytes,4+m.length);
 return{ct:await S.encrypt({name:'AES-GCM',iv},ak,pt),epk:new Uint8Array(await S.exportKey('raw',eph.publicKey)),iv}}
async function recevoir(req){const home=a=>Response.redirect(new URL('./'+a,scope()).href,303);
 try{if(req.headers.get('Sec-Fetch-Site')==='cross-site')return home('');          /* un autre site ne peut pas déposer de fichier */
  const pub=await pubInbox();if(!pub)return home('?partage=refus');
  const fd=await req.formData(),c=await caches.open(INB),t=Date.now();let n=0;
  const put=async(name,type,buf,suf)=>{const u=new URL('inbox/'+t+'-'+suf,scope()).href;
   if(pub.clear){await c.put(u,new Response(buf,{headers:{'Content-Type':type||'application/octet-stream','X-Name':encodeURIComponent(name)}}));return}
   const s=await sceller(pub,new Uint8Array(buf),{name,type});
   await c.put(u,new Response(s.ct,{headers:{'Content-Type':'application/octet-stream','X-Seal':'1','X-Epk':b64(s.epk),'X-Iv':b64(s.iv)}}))};
  for(const f of fd.getAll('fichiers')){if(f&&f.size&&f.size<=MAXF&&n<MAXN){await put(f.name||'partage',f.type,await f.arrayBuffer(),n);n++}}
  const txt=[fd.get('title'),fd.get('text'),fd.get('url')].filter(Boolean).join('\n');
  if(txt.trim()){await put('texte-partage.txt','text/plain',new TextEncoder().encode(txt.slice(0,20000)),'txt');n++}
  return home('?partage='+n)}
 catch(x){return home('')}}

self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
 if(r.method==='POST'&&u.origin===location.origin&&u.pathname.endsWith('/partage')){e.respondWith(recevoir(r));return}
 if(r.method!=='GET'||u.origin!==location.origin)return;
 /* modules téléchargés (IA, photos) et gros fichiers PDF : copie locale d'abord */
 if(u.pathname.includes('/vendor/')||/\/pdf[^/]*\.mjs$/.test(u.pathname)){e.respondWith(caches.match(r,{ignoreVary:true}).then(h=>h||fetch(r)).then(iso));return}
 /* le reste (le code de l'appli) : toujours la version la plus récente si on est en ligne, sinon la copie locale */
 e.respondWith(fetch(r,{cache:'no-cache'}).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreVary:true}).then(h=>h||Response.error())).then(iso))});
