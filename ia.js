/* IA locale optionnelle — même moteur que l'appli « Mémoire » (wllama = llama.cpp en WebAssembly, format GGUF).
   Modèles Qwen 2.5 téléchargés UNE fois depuis Hugging Face, puis tout tourne sur le téléphone (processeur). */
export const MODELS=[
 {id:'rapide',nom:'Rapide et léger',url:'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q3_k_m.gguf',mo:900,
  note:'Qwen 2.5 de 1,5 milliard de paramètres, très compressé. Le plus rapide ; réponses plus approximatives.'},
 {id:'equilibre',nom:'Équilibré',url:'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf',mo:1120,
  note:'Qwen 2.5 de 1,5 milliard de paramètres. Bon compromis vitesse / justesse.'},
 {id:'gros',nom:'Précis',url:'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf',mo:2100,
  note:'Qwen 2.5 de 3 milliards de paramètres. Le plus juste, mais plus lent et plus lourd (2,1 Go). Pour un téléphone avec beaucoup de mémoire.'}];
const KEY='ia',CM='souscle-models',PART='?sc-part=',FIN='?sc-fin',CH=16e6;let wl,wlM;
export const info=()=>{try{return JSON.parse(localStorage.getItem(KEY))}catch(e){return null}};
export const installe=()=>!!info();
export async function capacites(){const c={mem:navigator.deviceMemory||0,cpu:navigator.hardwareConcurrency||0,rapide:!!self.crossOriginIsolated,libre:0};
 try{const e=await navigator.storage.estimate();c.libre=Math.round(((e.quota||0)-(e.usage||0))/1e6)}catch(e){}
 c.reco=c.mem&&c.mem<4?'rapide':'equilibre';return c}
export const moteurDispo=async()=>(await import('./packs.js')).dispo('ia');

/* ---------- téléchargement du modèle : par morceaux de 16 Mo, reprenable, écran maintenu allumé ----------
   Avant : un seul flux de ~1 Go. Si le téléphone mettait l'appli en veille, tout était perdu.
   Maintenant : chaque morceau est rangé dès qu'il est reçu ; après une coupure (veille, réseau, rechargement)
   on reprend au morceau suivant. Si le serveur refuse les morceaux, on retombe sur l'ancien mode (flux unique). */
const dormir=ms=>new Promise(r=>setTimeout(r,ms));
const visible=()=>document.hidden?new Promise(r=>{const f=()=>{if(!document.hidden){document.removeEventListener('visibilitychange',f);r()}};document.addEventListener('visibilitychange',f)}):Promise.resolve();
const enLigne=async()=>{while(navigator.onLine===false)await dormir(1500)};
async function verrou(){try{return navigator.wakeLock?await navigator.wakeLock.request('screen'):null}catch(e){return null}}
const lireMeta=()=>{try{return JSON.parse(localStorage.getItem('ia-dl'))}catch(e){return null}};
const ecrireMeta=d=>{try{localStorage.setItem('ia-dl',JSON.stringify(d))}catch(e){}};
export const reprise=()=>{const d=lireMeta();if(!d||!d.total||!d.n)return null;const m=MODELS.find(x=>x.url===d.url);return m?{id:m.id,nom:m.nom,pct:Math.min(99,Math.round(d.n*CH/d.total*100))}:null};
async function purger(c){for(const k of await c.keys())await c.delete(k);localStorage.removeItem('ia-dl')}

async function morceau(url,a,b,onbytes){const ctrl=new AbortController();let tm;const arm=()=>{clearTimeout(tm);tm=setTimeout(()=>ctrl.abort(),30000)};arm();
 try{const r=await fetch(url,{headers:{Range:'bytes='+a+'-'+b},signal:ctrl.signal});
  if(r.status===200&&a===0){try{ctrl.abort()}catch(e){}const x=new Error('Range ignoré');x.plein=true;throw x}
  if(r.status!==206){const x=new Error('HTTP '+r.status);x.http=r.status;throw x}
  const tot=+((r.headers.get('content-range')||'').split('/')[1]||0),rd=r.body.getReader(),parts=[];let n=0;
  for(;;){arm();const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;onbytes&&onbytes(value.length)}
  if(n!==b-a+1&&!(tot&&a+n===tot))throw new Error('morceau incomplet ('+n+' octets)');
  return{blob:new Blob(parts),tot,n}}finally{clearTimeout(tm)}}

async function fluxEntier(m,prog,c){await purger(c);
 const r=await fetch(m.url);if(!r.ok)throw new Error('Téléchargement impossible (HTTP '+r.status+')');
 const total=+r.headers.get('content-length')||m.mo*1e6,rd=r.body.getReader();let got=0;
 await c.put(m.url,new Response(new ReadableStream({async pull(k){const{done,value}=await rd.read();if(done)return k.close();got+=value.length;prog&&prog(10+Math.min(80,Math.round(got/total*80)),Math.round(got/1e6)+' Mo');k.enqueue(value)}}),{headers:{'Content-Type':'application/octet-stream'}}))}

async function telecharger(m,prog){const c=await caches.open(CM);
 if(await c.match(m.url)||await c.match(m.url+FIN))return;
 let meta=lireMeta();if(!meta||meta.url!==m.url){await purger(c);meta={url:m.url,total:0,n:0}}
 let lock=await verrou();const onv=async()=>{if(!document.hidden&&(!lock||lock.released))lock=await verrou()};document.addEventListener('visibilitychange',onv);
 try{for(;;){
  if(meta.total&&meta.n*CH>=meta.total)break;
  let r=null,err=null;
  for(let t=0;t<6&&!r;t++){try{await visible();await enLigne();let cur=0;
    r=await morceau(m.url,meta.n*CH,meta.n*CH+CH-1,k=>{cur+=k;const tot=meta.total||m.mo*1e6;prog&&prog(10+Math.min(80,Math.round((meta.n*CH+cur)/tot*80)),Math.round((meta.n*CH+cur)/1e6)+' Mo'+(t?' · reprise':''))})}
   catch(e){err=e;r=null;if(e&&(e.plein||e.http===416))break;await dormir(1200*(t+1))}}
  if(!r){if(meta.n===0&&!(err&&err.http&&err.http!==416)){prog&&prog(10,'mode simple');await fluxEntier(m,prog,c);return}throw err||new Error('Téléchargement interrompu')}
  await c.put(m.url+PART+meta.n,new Response(r.blob,{headers:{'Content-Type':'application/octet-stream'}}));
  meta.total=meta.total||r.tot||0;meta.n++;ecrireMeta(meta);
  if(r.n<CH){meta.total=(meta.n-1)*CH+r.n;break}}
  let somme=0;for(let i=0;i<meta.n;i++){const p=await c.match(m.url+PART+i);if(!p)throw new Error('Morceau '+i+' manquant : relance le téléchargement.');somme+=(await p.blob()).size}
  if(meta.total&&somme!==meta.total){await purger(c);throw new Error('Fichier incomplet ('+Math.round(somme/1e6)+' Mo sur '+Math.round(meta.total/1e6)+') : relance le téléchargement.')}
  await c.put(m.url+FIN,new Response(JSON.stringify({n:meta.n,total:somme})));localStorage.removeItem('ia-dl')}
 finally{document.removeEventListener('visibilitychange',onv);try{lock&&await lock.release()}catch(e){}}}
async function blobModele(m){const c=await caches.open(CM),old=await c.match(m.url);if(old)return await old.blob();
 const f=await c.match(m.url+FIN);if(!f)return null;const{n}=await f.json(),bs=[];for(let i=0;i<n;i++){const p=await c.match(m.url+PART+i);if(!p)return null;bs.push(await p.blob())}return new Blob(bs)}
async function charger(m){if(wl&&wlM===m.id)return wl;if(wl){try{await wl.exit()}catch(e){}wl=wlM=null}
 const B=new URL('./vendor/wllama/',import.meta.url).href;let mod;try{mod=await import(B+'index.js')}catch(e){/* moteur absent du téléphone (ex. installation interrompue) : on le retélécharge (≈ 5 Mo), le modèle est conservé */
  const P=await import('./packs.js');await P.installer('ia');try{mod=await import(B+'index.js')}catch(e2){throw new Error('Le moteur de l\'IA est illisible : recharge la page puis réessaie ('+(e2&&e2.message||e2)+')')}}
 const{Wllama}=mod;
 wl=new Wllama({'single-thread/wllama.wasm':B+'single-thread/wllama.wasm','multi-thread/wllama.wasm':B+'multi-thread/wllama.wasm'});
 const bl=await blobModele(m);if(!bl)throw new Error("Le modèle n'est plus sur le téléphone : réinstalle l'IA.");
 await wl.loadModel([bl],{n_ctx:3072,n_threads:Math.max(2,Math.min(6,(navigator.hardwareConcurrency||4)-2))});wlM=m.id;return wl}
export async function installer(id,prog){const m=MODELS.find(x=>x.id===id);if(!m)throw new Error('Modèle inconnu');
 const P=await import('./packs.js');await P.installer('ia',(p,f)=>prog&&prog(Math.round(p/10),'moteur · '+f));
 try{await telecharger(m,prog);prog&&prog(92,'chargement en mémoire');await charger(m)}
 catch(e){const t=e&&e.message?e.message:String(e),mem=typeof e==='number'||/memory|alloc|abort|oom|out of/i.test(t);
  if(mem){try{await desinstaller()}catch(x){}}else{try{if(wl)await wl.exit()}catch(x){}wl=wlM=null}
  throw new Error(explique(e,m)+(mem?'':' Ce qui est déjà téléchargé est gardé : touche à nouveau « Télécharger l\'IA » pour reprendre.'))}
 localStorage.setItem(KEY,JSON.stringify({id,at:Date.now()}));prog&&prog(100,'');return m}
async function pret(){const i=info();if(!i)throw new Error("L'IA n'est pas installée (Réglages).");const m=MODELS.find(x=>x.id===i.id);if(!m)throw new Error('Modèle inconnu : réinstalle l\'IA.');return charger(m)}
/* le modèle attend ce format (ChatML) */
const chatml=ms=>ms.map(x=>'<|im_start|>'+x.role+'\n'+x.content+'<|im_end|>\n').join('')+'<|im_start|>assistant\n';
export async function demander(messages,max=350,opt={}){opt.onEtat&&opt.onEtat(wl&&wlM?'lecture':'chargement');const w=await pret();opt.onEtat&&opt.onEtat('lecture');let premier=true;
 const o={nPredict:max,sampling:{temp:0,penalty_repeat:1.1}};
 if(opt.onTexte||opt.arret||opt.onEtat)o.onNewToken=(tk,pc,cur,x)=>{if(premier){premier=false;opt.onEtat&&opt.onEtat('ecriture')}try{opt.onTexte&&opt.onTexte(cur)}catch(e){}if(opt.arret&&opt.arret()&&x&&x.abortSignal)x.abortSignal()};
 return String(await w.createCompletion(chatml(messages),o)).trim()}
export async function desinstaller(){try{if(wl)await wl.exit()}catch(e){}wl=wlM=null;await caches.delete(CM);localStorage.removeItem(KEY);localStorage.removeItem('ia-dl')}
function explique(e,m){const msg=e&&e.message?e.message:(typeof e==='number'?'code '+e:String(e));
 if(typeof e==='number'||/memory|alloc|abort|oom|out of/i.test(msg))return 'Mémoire insuffisante pour « '+m.nom+' » ('+msg+'). Le modèle a été retiré. Essaie « Rapide et léger ».';
 return msg}

/* ---------- lecture des documents par l'IA : classement + infos manquantes ----------
   Elle ne relit que l'EN-TÊTE et le PIED DE PAGE (là où sont les infos de base) et uniquement ce que les règles
   n'ont pas trouvé. Toute réponse est contrôlée : un montant, un nom ou une date qui n'apparaît pas dans le texte
   du document est rejeté (un petit modèle invente parfois). Le résultat est rangé dans le post-it du papier :
   ensuite on ne relit plus le document, on s'appuie sur le post-it. */
export const CATS=['Contrat','Assurance','Fiche de paie','Impôts','Facture','Santé','Logement','Autre'];
const nrm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").toLowerCase();
const DATE_RE=/(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4}|\d{2})(?!\d)/g;
const MOIS=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
function nombres(T){const set=new Set();for(const m of String(T).replace(DATE_RE,' ').matchAll(/(?<!\d)(\d{1,3}(?:[ .\u00a0\u202f]\d{3})+|\d+)(?:[,.](\d{1,4}))?(?!\d)/g)){
 set.add(+(m[1].replace(/[ .\u00a0\u202f]/g,'')+(m[2]?'.'+m[2]:'')));if(m[2]&&m[2].length===3&&!/[ \u00a0\u202f]/.test(m[1]))set.add(+(m[1]+m[2]))}return set}
const aNombre=(set,v)=>{v=+v;if(!isFinite(v))return false;for(const x of set)if(Math.abs(x-v)<.006)return true;return false};
function aDate(T,d){const m=String(d).match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m)return false;const[,y,mo,da]=m,D=+da,M=+mo,
 a=new RegExp('(?<!\\d)0?'+D+'\\s*[\\/.\\-]\\s*0?'+M+'\\s*[\\/.\\-]\\s*(?:'+y+'|'+y.slice(2)+')(?!\\d)'),b=new RegExp('(?<!\\d)'+D+'(?:er)?\\s+'+MOIS[M-1]+'\\s+'+y);
 return a.test(T)||b.test(T)||T.includes(d)}
function aMois(T,v){const m=String(v).match(/^(\d{4})-(\d{2})$/);if(!m)return false;const[,y,mo]=m,M=+mo;
 return new RegExp('(?<!\\d)0?'+M+'\\s*[\\/.\\-]\\s*(?:'+y+'|'+y.slice(2)+')(?!\\d)').test(T)||new RegExp(MOIS[M-1]+'\\s+(?:'+y+'|'+y.slice(2)+')(?!\\d)').test(T)||new RegExp('[\\/.\\-]0?'+M+'[\\/.\\-]'+y).test(T)}
/* champs : [[clé, libellé, type]] — type : number | text | date | month | tel */
export function verifier(out,texte,champs=[]){const T=nrm(texte),N=nombres(texte),ok={},ko=[];if(!out||typeof out!=='object')return{ok,ko};
 const type=Object.fromEntries(champs.map(([k,,t])=>[k,t]));
 for(const[k,v0]of Object.entries(out)){if(v0===null||v0===undefined||v0==='')continue;const v=typeof v0==='string'?v0.trim():v0;let good=false;
  if(k==='cat')good=CATS.includes(v);
  else if(k==='title')good=typeof v==='string'&&v.length>=3&&v.length<=70;
  else if(k==='resume')good=typeof v==='string'&&v.length>=5&&v.length<=220;
  else if(k==='date')good=aDate(T,v);
  else if(type[k]==='month')good=aMois(T,v);
  else if(type[k]==='date')good=aDate(T,v);
  else if(type[k]==='number')good=aNombre(N,String(v).replace(',','.'));
  else if(type[k]==='tel')good=String(v).replace(/\D/g,'').length>=4&&T.replace(/\D/g,'').includes(String(v).replace(/\D/g,''));
  else if(type[k]==='text'||k==='extra'){const ws=nrm(v).split(/[^a-z0-9]+/).filter(w=>w.length>=3);good=ws.length>0&&ws.every(w=>T.includes(w))}
  if(good)ok[k]=typeof v==='number'?String(v):v;else ko.push(k)}
 return{ok,ko}}
export function extraireJSON(s){const j=String(s).match(/\{[\s\S]*\}/);if(!j)return null;
 for(const t of [j[0],j[0].replace(/,\s*([}\]])/g,'$1').replace(/'/g,'"')]){try{return JSON.parse(t)}catch(e){}}return null}
/* opts : { cat: catégorie connue ('' = à deviner), champs: [[clé,libellé,type]] à chercher, resume: bool } */
/* valeurs déjà complètes dans une réponse encore en cours d'écriture : permet de remplir les champs au fil de l'eau */
export function partiel(s){const o={};for(const m of String(s).matchAll(/"([a-z0-9_]+)"\s*:\s*("(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?)\s*(?=[,}])/gi)){try{o[m[1]]=JSON.parse(m[2])}catch(e){}}return o}
export async function lireDoc(texte,{cat='',champs=[],resume=false,onEtat,onPartiel,arret}={}){const t=String(texte||'').replace(/[ \t]+/g,' ').replace(/\n{2,}/g,'\n').trim();
 const ctx=t.length<=3400?t:'--- HAUT DE PAGE ---\n'+t.slice(0,1700)+'\n--- BAS DE PAGE ---\n'+t.slice(-1700);
 const cles=[];if(!cat)cles.push('"cat" (une seule parmi : '+CATS.join(', ')+')');cles.push('"title" (titre court du document)');
 if(champs.some(c=>c[0]==='date')===false)cles.push('"date" (date du document, AAAA-MM-JJ)');
 for(const[k,l,ty]of champs)cles.push('"'+k+'" ('+l.replace(/ \(.*\)$/,'')+(ty==='number'?', nombre':ty==='month'?', AAAA-MM':ty==='date'?', AAAA-MM-JJ':'')+')');
 if(resume)cles.push('"resume" (une phrase, 20 mots maximum)');
 const sys='Tu lis le texte d\'un document administratif français (extrait d\'un PDF ou d\'une photo, il peut contenir des erreurs). Les informations de base sont en haut et en bas de page. Réponds UNIQUEMENT par un objet JSON sur une seule ligne, rien d\'autre. Règle absolue : n\'écris que ce qui figure dans le texte ; si une valeur n\'y est pas, mets null. Montants en nombre avec un point décimal.\nClés : '+cles.join(', ')+'.';
 const out=await demander([{role:'system',content:sys},{role:'user',content:ctx}],260,{onEtat,arret,onTexte:onPartiel?cur=>{const r=verifier(partiel(cur),t,champs);onPartiel(r.ok,cur.length)}:null});
 const js=extraireJSON(out);if(!js)throw new Error('Réponse de l\'IA illisible');
 const r=verifier(js,t,champs);return{...r,brut:out}}

/* à appeler au verrouillage : vide la mémoire de contexte du modèle (elle contient le dernier document lu) */
export async function oublier(){try{if(wl&&wl.kvClear)await wl.kvClear()}catch(e){}}
