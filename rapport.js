/* Rapport de problème — tout reste sur le téléphone. L'appli note les erreurs dans un petit journal local ;
   quand quelque chose se passe mal, la personne prépare un rapport, le RELIT, puis l'envoie elle-même
   (Partager / Copier / Enregistrer). Rien ne part tout seul. Par défaut les chiffres sont masqués (9) :
   on garde la forme du document (libellés, colonnes), pas les montants ni les numéros. */
const K='sc-log',MAX=40,cut=(s,n)=>String(s==null?'':s).slice(0,n);
export function log(type,msg,ctx){try{const L=JSON.parse(localStorage.getItem(K)||'[]');L.push({t:new Date().toISOString(),type:cut(type,20),msg:masque(cut(msg&&msg.message?msg.message:msg,160)),ctx:masque(cut(ctx,100))});localStorage.setItem(K,JSON.stringify(L.slice(-MAX)))}catch(e){}}
export const logs=()=>{try{return JSON.parse(localStorage.getItem(K)||'[]')}catch(e){return[]}};
export const vider=()=>{try{localStorage.removeItem(K)}catch(e){}};
export const masque=t=>String(t).replace(/\d/g,'9');

let last=0;
export function installer(version,alerte){
 window.addEventListener('error',e=>{log('erreur',e.message,(e.filename||'').split('/').pop()+':'+e.lineno);
  if(Date.now()-last>60000&&alerte){last=Date.now();alerte()}});
 window.addEventListener('unhandledrejection',e=>{const r=e.reason;log('promesse',r&&r.message?r.message:String(r),r&&r.stack?cut(r.stack.split('\n')[1]||'',120):'');
  if(Date.now()-last>60000&&alerte){last=Date.now();alerte()}})}

/* en-tête + pied de page du texte lu (là où se trouvent les infos de base), éventuellement chiffres masqués */
export function squelette(txt,masquer=true,n=45){const L=String(txt||'').split(/\r?\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean),
 f=l=>masquer?masque(l):l,haut=L.slice(0,n).map(f),bas=L.length>2*n?L.slice(-n).map(f):L.slice(n).map(f);
 return'--- HAUT ('+Math.min(n,L.length)+' lignes sur '+L.length+') ---\n'+haut.join('\n')+(bas.length?'\n--- BAS ---\n'+bas.join('\n'):'')}

export async function construire({version,doc,masquer=true,note=''}={}){const out=[];
 out.push('RAPPORT SOUS CLÉ','Application : '+version,'Date : '+new Date().toISOString(),'Navigateur : '+navigator.userAgent,'Langue : '+navigator.language);
 try{const e=await navigator.storage.estimate();out.push('Stockage : '+Math.round((e.usage||0)/1e6)+' Mo utilisés sur '+Math.round((e.quota||0)/1e6)+' Mo')}catch(e){}
 out.push('Mémoire : '+(navigator.deviceMemory||'?')+' Go · cœurs : '+(navigator.hardwareConcurrency||'?')+' · multi-cœur : '+(self.crossOriginIsolated?'oui':'non')+' · en ligne : '+(navigator.onLine?'oui':'non'));
 try{const ia=JSON.parse(localStorage.getItem('ia')||'null');out.push('IA : '+(ia?ia.id:'non installée'));const dl=JSON.parse(localStorage.getItem('ia-dl')||'null');if(dl)out.push('Téléchargement IA interrompu : '+dl.n+' morceau(x) sur '+(dl.total?Math.ceil(dl.total/16e6):'?'))}catch(e){}
 try{const P=await import('./packs.js');out.push('Lecture des photos : '+(await P.dispo('ocr')?'installée':'non installée'))}catch(e){}
 if(note)out.push('','Message de la personne :',note);
 if(doc){out.push('','--- DOCUMENT ---','Catégorie : '+(doc.cat||'?'),'Type de fichier : '+(doc.mime||'?'),'Taille du texte lu : '+(doc.len||0)+' caractères');
  if(doc.lu)out.push('Lecture : '+JSON.stringify({v:doc.lu.v,src:doc.lu.src,manque:doc.lu.manque,conf:doc.lu.conf}));
  if(doc.trouve)out.push('Champs trouvés : '+Object.keys(doc.trouve).join(', ')+(masquer?'':' = '+JSON.stringify(doc.trouve)));
  out.push('',squelette(doc.txt,masquer))}
 const L=logs();out.push('','--- JOURNAL (derniers événements) ---',...(L.length?L.slice(-20).map(x=>x.t.slice(0,19)+' '+x.type+' '+x.msg+(x.ctx?' ['+x.ctx+']':'')):['(vide)']));
 return out.join('\n')}

const nom=()=>'rapport-sous-cle-'+new Date().toISOString().slice(0,10)+'.txt';
export async function partager(texte){const f=new File([texte],nom(),{type:'text/plain'});
 try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'Rapport Sous Clé',text:'Rapport de problème Sous Clé'});return'ok'}}catch(e){if(e&&e.name==='AbortError')return'annule'}
 try{if(navigator.share){await navigator.share({title:'Rapport Sous Clé',text:texte});return'ok'}}catch(e){if(e&&e.name==='AbortError')return'annule'}
 return copier(texte)}
export async function copier(texte){try{await navigator.clipboard.writeText(texte);return'copie'}catch(e){return'echec'}}
export function enregistrer(texte){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([texte],{type:'text/plain'}));a.download=nom();a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}

/* fenêtre « Signaler un problème » : texte modifiable avant envoi */
export async function ouvrir(ctx={}){const m=document.createElement('div'),s=document.createElement('form');m.className='modal';s.className='sheet';
 const h=document.createElement('h3');h.textContent='Signaler un problème';
 const p=document.createElement('p');p.className='mu';p.textContent='Ce rapport ne part pas tout seul. Relis-le, efface ce que tu ne veux pas partager, puis envoie-le à la personne qui corrige l\'appli.';
 const lb=document.createElement('label');lb.className='chk';const cb=document.createElement('input');cb.type='checkbox';cb.checked=true;const sp=document.createElement('span');sp.textContent='Masquer les chiffres (recommandé : on garde la forme du document, pas les montants)';lb.append(cb,sp);
 const nt=document.createElement('textarea');nt.rows=2;nt.placeholder='Ce qui ne va pas, en une phrase (facultatif)';
 const ta=document.createElement('textarea');ta.rows=12;ta.className='rap';const st=document.createElement('p');st.className='mu';
 const row=document.createElement('div');row.className='row';
 const mk=(t,c,f)=>{const b=document.createElement('button');b.type='button';b.className=c;b.textContent=t;b.onclick=f;return b};
 const rebuild=async()=>{ta.value='Préparation…';ta.value=await construire({...ctx,masquer:cb.checked,note:nt.value.trim()})};
 cb.onchange=rebuild;let tm;nt.oninput=()=>{clearTimeout(tm);tm=setTimeout(rebuild,500)};
 const dire=r=>{st.textContent=r==='ok'?'Envoyé via le partage.':r==='copie'?'Rapport copié : colle-le dans un message.':r==='annule'?'':'Impossible de partager : utilise « Enregistrer ».'};
 row.append(mk('Fermer','ghost',()=>m.remove()),mk('Enregistrer','ghost',()=>{enregistrer(ta.value);st.textContent='Fichier enregistré dans tes téléchargements.'}),mk('Copier','ghost',async()=>dire(await copier(ta.value))),mk('Partager','pri',async()=>dire(await partager(ta.value))));
 s.append(h,p,nt,lb,ta,st,row);s.onsubmit=e=>e.preventDefault();m.append(s);document.body.append(m);await rebuild()}
