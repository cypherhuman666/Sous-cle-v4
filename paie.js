/* Lecture universelle des fiches de paie + classement des papiers — 100 % local, sans IA, fonctions pures.
   Principe : un bulletin n'a pas de format fixe, mais les infos de base sont toujours en HAUT (période, employeur)
   et en BAS (net à payer, cumuls, date de règlement). On collecte donc TOUS les candidats pour chaque champ, on leur
   donne un poids (libellé fiable, zone du document), on fait voter, puis on vérifie la cohérence (net ≤ brut, etc.).
   Quand il manque quelque chose, `manque` le dit : l'IA locale ne relit alors que l'en-tête et le pied de page. */
export const PAIE_V=2;
export const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘`´]/g,"'").replace(/[\u00a0\u202f]/g,' ').toLowerCase();

const DATE=/(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4}|\d{2})(?!\d)/g;
const AMT=/(?<![\d.,])(\d{1,3}(?:[ .]\d{3})+|\d+)[,.](\d{2})(?!\d)/g;
const val=(a,b)=>parseFloat(a.replace(/[ .]/g,'')+'.'+b);
/* tous les montants « 1 234,56 » d'un bout de texte (les dates sont retirées d'abord) */
export function amounts(s){s=String(s).replace(DATE,' ');const out=[];
 for(const m of s.matchAll(AMT))out.push({v:val(m[1],m[2]),i:m.index,neg:/-\s*$/.test(s.slice(Math.max(0,m.index-2),m.index))});return out}

const iso=(d,m,y)=>{d=+d;m=+m;y=+y;if(y<100)y+=2000;if(m<1||m>12||d<1||d>31||y<1990||y>new Date().getFullYear()+1)return '';
 const t=new Date(Date.UTC(y,m-1,d));if(t.getUTCMonth()!==m-1)return '';return y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')};
const MOIS=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];

/* candidats : montant(s) qui suivent un libellé, sur la même ligne ou la suivante (libellé coupé en deux) */
function grab(T,re,{lim=90,nl=1,pick='first'}={}){const out=[],g=new RegExp(re.source,re.flags.replace('g','')+'g');
 for(const m of T.matchAll(g)){let s=T.slice(m.index+m[0].length,m.index+m[0].length+lim),c=0,cut=-1;
  for(let i=0;i<s.length;i++)if(s[i]==='\n'&&++c>nl){cut=i;break}if(cut>=0)s=s.slice(0,cut);
  const a=amounts(s).filter(x=>!x.neg);if(!a.length)continue;
  out.push({v:(pick==='last'?a[a.length-1]:a[0]).v,pos:m.index/T.length,m0:m[0],after:T.slice(m.index+m[0].length,m.index+m[0].length+14)})}
 return out}
/* vote : la valeur la plus souvent trouvée gagne, avec un bonus selon la zone (haut/bas de page) et le poids du libellé */
function vote(list,{top=0,bot=0}={}){const g=new Map();
 for(const c of list){const k=c.v.toFixed(2),b=(c.w||1)+(c.pos<.3?top:0)+(c.pos>.65?bot:0);const e=g.get(k)||{v:c.v,s:0,n:0};e.s+=b;e.n++;g.set(k,e)}
 return[...g.values()].sort((a,b)=>b.s-a.s||b.v-a.v)}

/* ---------- période / dates ---------- */
export function periode(T){let m;
 const D='(\\d{1,2}\\s*[\\/.\\-]\\s*\\d{1,2}\\s*[\\/.\\-]\\s*\\d{2,4})',P=s=>{const x=s.match(/(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{2,4})/);return x?iso(x[1],x[2],x[3]):''};
 if((m=T.match(new RegExp('(?:du|periode|paie\\s+du)\\s*:?\\s*'+D+'\\s*(?:au|a|-|–)\\s*'+D)))){const f=P(m[2]),d=P(m[1]);if(f)return{mois:f.slice(0,7),debut:d,fin:f}}
 if((m=T.match(/(?:bulletin(?:\s+de\s+(?:paie|salaire))?|periode|paie|mois|salaire)\D{0,14}?(0?[1-9]|1[0-2])\s*[\/.\-]\s*(20\d\d|\d\d)(?!\d)/))){const y=+m[2]<100?2000+ +m[2]:+m[2];if(y>=1990&&y<=new Date().getFullYear()+1)return{mois:y+'-'+String(+m[1]).padStart(2,'0'),debut:'',fin:''}}
 if((m=T.match(new RegExp('('+MOIS.join('|')+')\\s+(20\\d\\d|\\d\\d)(?!\\d)')))){const y=+m[2]<100?2000+ +m[2]:+m[2];return{mois:y+'-'+String(MOIS.indexOf(m[1])+1).padStart(2,'0'),debut:'',fin:''}}
 const top=T.slice(0,Math.max(400,T.length*.3));if((m=top.match(/(?<!\d)(0[1-9]|1[0-2])\s*[\/.\-]\s*(20\d\d)(?!\d)/)))return{mois:m[2]+'-'+m[1],debut:'',fin:''};
 return null}
function datePaiement(T){const m=T.match(/(?:paye(?:e)?\s+le|date\s+de\s+(?:reglement|paiement|virement|versement)|reglement\s+le|paiement\s+le|virement\s+le)\D{0,16}?(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{2,4})/);return m?iso(m[1],m[2],m[3]):''}

/* ---------- taux de prélèvement à la source ---------- */
function pasInfo(T){const re=/(?:impot\s+(?:sur\s+le\s+revenu|preleve\s+a\s+la\s+source)|prelevement\s+a\s+la\s+source|\bpas\b)/g;
 for(const m of T.matchAll(re)){const before=T.slice(Math.max(0,m.index-34),m.index);
  if(/(avant|csg|crds|deductible|cumul|montant|imposable|net\s+a\s+payer)[\s']*(?:de\s+l'|du\s+|l')?\s*$/.test(before))continue;
  let s=T.slice(m.index+m[0].length,m.index+m[0].length+150),c=0,cut=-1;for(let i=0;i<s.length;i++)if(s[i]==='\n'&&++c>2){cut=i;break}if(cut>=0)s=s.slice(0,cut);
  s=s.replace(DATE,' ');
  const pc=[...s.matchAll(/(\d{1,2}(?:[,.]\d{1,4})?)\s*%/g)].map(x=>parseFloat(x[1].replace(',','.'))).filter(x=>x>=0&&x<=60);
  const nums=[...s.matchAll(/(?<![\d.,])(\d{1,3}(?:[ .]\d{3})+|\d+)[,.](\d{1,4})(?!\d)/g)].map(x=>parseFloat(x[1].replace(/[ .]/g,'')+'.'+x[2]));
  let rate=null,mont=null;
  for(let i=0;i+2<nums.length&&rate===null;i++){const[b,t,mo]=[nums[i],nums[i+1],nums[i+2]];if(t>=0&&t<=60&&b>0&&Math.abs(b*t/100-mo)<=Math.max(.6,mo*.01)){rate=t;mont=mo}}
  if(rate===null&&pc.length){rate=pc[0];const a=amounts(s);if(a.length>1)mont=a[a.length-1].v;else if(a.length===1&&rate===0)mont=0}
  if(rate===null&&nums.length>=2){const[b,mo]=[nums[0],nums[nums.length-1]];if(b>0&&mo>=0&&mo<b*.6){rate=Math.round(mo/b*1000)/10;mont=mo}}
  if(rate!==null)return{taux:rate,mont}}
 const g=grab(T,/montant\s+(?:du\s+)?(?:pas|prelevement\s+a\s+la\s+source)/);return g.length?{taux:null,mont:g[0].v}:null}

/* ---------- éléments variables : 13e mois, participation, primes, titres-restaurant, chèques-vacances, cartes cadeaux… ---------- */
const EXCL=/(csg|crds|cotisation|cotis\b|cotis\.|contribution|reduction|exoneration|allegement|deductible|plafond|tranche|cumul|\bbase\b|net\s+a\s+payer|net\s+imposable|total\s|retraite|chomage|maladie|famille|vieillesse|accident|apprentissage|fnal|solidarite|forfait\s+social|mutuelle|prevoyance|complementaire|conges?\s+(?:acquis|pris|solde|payes)|rtt\b|heures?\s+(?:payees|travaillees)|part\s+patronale|montant\s+net)/;
const LEX=[
 ['tr',/titres?[\s-]*restaurant|tickets?[\s-]*(?:resto|restaurant)|cheques?\s+dejeuner/],
 ['cv',/cheques?[\s-]*vacances|\bancv\b/],
 ['13e mois',/(?:13|treizieme)\s*(?:e|eme|ieme)?\s*mois|prime\s+de\s+13/],
 ['Participation',/\bparticipation\b(?!.*(?:mutuelle|prevoyance|sante|transport|navigo|abonnement|titre|formation|employeur|effort|construction|logement|frais|cotis))/],
 ['Intéressement',/interessement/],
 ['Carte cadeau / bon d\'achat',/carte\s+cadeau|cheques?[\s-]*cadeau|bons?\s+d'achat|kadeos|\bcesu\b|chèques?\s+cadeau/],
 ['Prime',/\bprimes?\b|gratification|\bbonus\b|commission|pourboire|13e/],
 ['Heures sup.',/heures?\s+(?:supp|sup\b|de\s+nuit|dimanche|ferie)|astreinte|majoration/],
 ['Indemnité',/indemnite|avantage\s+en\s+nature|remboursement|frais\s+(?:de\s+)?(?:transport|deplacement|repas)|\bpanier\b/]];
export function extras(text){const out=[],seen=new Set(),res={};
 for(const raw of String(text).split(/\r?\n/)){const l=raw.replace(/\s+/g,' ').trim();if(l.length<4)continue;const n=norm(l);if(EXCL.test(n))continue;
  for(const[k,re]of LEX){if(!re.test(n))continue;const a=amounts(l);if(!a.length)break;const x=a[a.length-1];if(!x.v)break;
   if(k==='tr'||k==='cv'){if(!res[k])res[k]=String(x.v);break}
   const cut=l.search(/\s\d[\d\s]*[,.]\d/),lab=(cut>3?l.slice(0,cut):l).replace(/[\s.:*|_-]+$/,'').slice(0,42);
   const id=lab+x.v;if(seen.has(id))break;seen.add(id);out.push({k,label:lab||k,v:x.v,neg:x.neg});break}}
 return{list:out.slice(0,8),...res}}

/* ---------- employeur (en-tête) : prudent — mieux vaut vide que faux (le nom du salarié est aussi en haut) ---------- */
const PERSONNE=/^\W*(?:[a-z]\s+)?(?:m|mme|mlle|monsieur|madame|mr)\b[\s.]/i,ADRESSE=/\s\d{1,4}\s*(?:bis|ter)?\s+(?:rue|avenue|av\.?|boulevard|bd|chemin|place|allee|impasse|route|quai|cours|zone|za)\b/i;
function employeur(text){const L=String(text).split(/\r?\n/).map(x=>x.replace(/\s+/g,' ').replace(/^[|\s_.\-—]+/,'').trim()).filter(Boolean).slice(0,16),
 clean=s=>s.replace(new RegExp(ADRESSE.source+'.*','i'),' ').replace(/bulletin\s+de\s+(paie|salaire).*/i,'').replace(/\b(du|periode)\s+\d.*/i,'').replace(/\b\d{1,2}[\/.\-]\d{2,4}\b.*/,'').replace(/[|*_:;,\s]+$/,'').trim();
 const ok=c=>{if(c.length<3||c.length>60)return false;const n=norm(c);if(PERSONNE.test(c))return false;if(/(duplicata|conserver|periode|matricule|siret|siren|\bape\b|\bnaf\b|bulletin|emploi|contrat|salaire|statut|coefficient|niveau|designation)/.test(n))return false;
  const lt=(c.match(/[A-Za-zÀ-ÿ]/g)||[]).length;return lt/c.length>=.7};
 for(const l of L){const m=l.match(/^(?:employeur|raison\s+sociale|entreprise|societe|soci[ée]t[ée]|etablissement)\s*:\s*(.{3,60})/i);if(m){const c=clean(m[1]);if(ok(c))return c.slice(0,60)}}
 for(let i=0;i<L.length;i++){if(ADRESSE.test(' '+L[i])||/^\d{1,4}\s*(?:bis|ter)?\s+(?:rue|avenue|boulevard|chemin|place|allee|impasse|route)\b/i.test(L[i])){
   const here=clean(L[i]);if(ok(here)&&!ADRESSE.test(' '+here))return here.slice(0,60);
   for(let j=i-1;j>=0&&j>=i-2;j--){const c=clean(L[j]);if(ok(c))return c.slice(0,60)}break}}
 return ''}

/* ---------- l'analyse d'un bulletin ---------- */
export function analysePaie(text){const raw=String(text||''),T=norm(raw).replace(/\t/g,' ').replace(/[ ]{2,}/g,'  ');const al=[],f={};
 /* NET : après impôt (poids fort), avant impôt, net social, net imposable */
 const netAll=[],avAll=[];
 for(const c of grab(T,/net\s*(?:a|à)?\s*pay(?:er|e)(?:\s+au\s+salarie)?(?:\s*\(?\s*en\s+euros?\s*\)?)?(?:\s+apres\s+imp(?:ot|ôt)s?(?:\s+sur\s+le\s+revenu)?)?|net\s+a\s+verser|net\s+percu|net\s+apres\s+imp(?:ot|ôt)/,{lim:110})){
  const av=/^\s*(?:\(?\s*en\s+euros?\s*\)?\s*)?(?:avant|hors)/.test(c.after);(av?avAll:netAll).push({...c,w:av?1:3})}
 for(const c of grab(T,/net\s*(?:a\s*)?pay(?:er|e)\s+avant\s+imp(?:ot|ôt)s?(?:\s+sur\s+le\s+revenu)?/,{lim:110}))avAll.push({...c,w:2});
 let pas=pasInfo(T);
 const netV=vote(netAll,{bot:2}),avV=vote(avAll,{bot:1});
 /* BRUT */
 const brutAll=[
  ...grab(T,/salaire\s+brut(?!\s+abattu)|total\s+brut|brut\s+fiscal|brut\s+mensuel|brut\s+du\s+mois|remuneration\s+brute|total\s+des\s+gains|total\s+gains|total\s+remuneration|total\s+brut\s+soumis/).map(c=>({...c,w:3})),
  ...grab(T,/\bbrut\b/).map(c=>({...c,w:1})),
  ...grab(T,/salaire\s+(?:de\s+base|forfaitaire|mensuel)/,{pick:'last'}).map(c=>({...c,w:1}))];
 const brutV=vote(brutAll,{top:0,bot:0});
 let net=netV[0]?netV[0].v:0,brut=brutV[0]?brutV[0].v:0;const av=avV[0]?avV[0].v:0;
 /* net manquant : net avant impôt − prélèvement à la source */
 if(!net&&av){if(pas&&pas.mont!=null&&pas.mont<av){net=Math.round((av-pas.mont)*100)/100}else if(pas&&pas.taux===0){net=av}else{net=av;al.push('Net lu avant impôt (le prélèvement à la source n\'a pas été trouvé).')}}
 /* cohérence : le net ne dépasse pas le brut ; le net après impôt ne dépasse pas le net avant impôt */
 if(net&&av&&net>av+.01){const alt=netV.find(x=>x.v<=av+.01);net=alt?alt.v:av}
 if(net&&brut&&net>brut*1.001){const alt=netV.find(x=>x.v<=brut*1.001);if(alt)net=alt.v;else{const b2=brutV.find(x=>x.v>=net);if(b2)brut=b2.v;else al.push('Le net lu dépasse le brut : vérifie les deux montants.')}}
 if(net&&brut&&net<brut*.3)al.push('Le net semble très bas par rapport au brut : vérifie.');
 /* netimp / netsoc */
 const ni=grab(T,/net\s+(?:imposable|fiscal)/),ns=grab(T,/montant\s+net\s+social|net\s+social/);
 const per=periode(T);let date=datePaiement(T);if(!date&&per&&per.fin)date=per.fin;
 const emp=employeur(raw),ex=extras(raw);
 if(net)f.net=String(net);if(brut)f.brut=String(brut);if(per)f.mois=per.mois;
 if(pas&&pas.taux!==null)f.pas=String(pas.taux);
 if(ni.length)f.netimp=String(vote(ni.map(c=>({...c,w:1})),{bot:1})[0].v);
 if(emp)f.emp=emp;if(ex.tr)f.tr=ex.tr;if(ex.cv)f.cv=ex.cv;
 if(ex.list.length)f.extra=ex.list.map(x=>x.label+' : '+(x.neg?'−':'')+String(x.v).replace('.',',')+' €').join(' · ');
 const manque=['mois','brut','net'].filter(k=>!f[k]);const aide=['pas','emp'].filter(k=>!f[k]);
 const conf=Math.max(0,Math.min(100,(f.mois?25:0)+(f.brut?25:0)+(f.net?35:0)+(f.pas?10:0)+(f.emp?5:0)-al.length*15));
 return{fields:f,date,manque,aide,conf,alertes:al,votes:{net:netV.slice(0,3),brut:brutV.slice(0,3)},extrasListe:ex.list,netsoc:ns.length?ns[0].v:0}}

/* ---------- classement automatique d'un papier ---------- */
const RULES=[
 ['Fiche de paie',[/bulletin\s+de\s+(?:paie|salaire)/,/net\s+a\s+payer/,/salaire\s+(?:de\s+base|brut)|total\s+brut|brut\s+fiscal/,/cotisations?\s+(?:salariales?|patronales?)|csg|crds/,/convention\s+collective|matricule|n°\s*s\.?s/,/conges?\s+payes|cumuls?/,/total\s+(?:des\s+)?(?:retenues|cotisations|gains)|avant\s+imp[oô]t|securite\s+sociale|assurance\s+chomage/],3,/bulletin\s+de\s+(?:paie|salaire)/],
 ['Impôts',[/avis\s+d'?\s*(?:imposition|impot)/,/revenu\s+fiscal\s+de\s+reference/,/taxe\s+(?:fonciere|d'habitation)/,/direction\s+generale\s+des\s+finances|dgfip|impots\.gouv/,/prelevement\s+a\s+la\s+source/],2,/avis\s+d'?\s*(?:imposition|impot)|taxe\s+fonciere/],
 ['Assurance',[/attestation\s+d'?\s*assurance|contrat\s+d'?\s*assurance|conditions\s+(?:particulieres|generales)/,/(?:prime|cotisation)\s+annuelle|echeance\s+(?:annuelle|principale)/,/\b(?:maif|macif|axa|allianz|gmf|groupama|mma|matmut|maaf|generali|aviva|april|hiscox|direct\s+assurance|l'olivier|ca\s+assurances|assurances?)\b/,/sinistre|garanties?\s+souscrites|souscripteur|assure\b/],2,/attestation\s+d'?\s*assurance|contrat\s+d'?\s*assurance/],
 ['Logement',[/quittance\s+de\s+loyer|avis\s+d'?echeance/,/\bbail\b|locataire|bailleur|etat\s+des\s+lieux/,/\bloyer\b|charges\s+locatives/],2,/quittance\s+de\s+loyer|contrat\s+de\s+location|\bbail\b/],
 ['Santé',[/feuille\s+de\s+soins|ordonnance|cpam|ameli|assurance\s+maladie/,/mutuelle|remboursement|tiers\s+payant/,/praticien|medecin|docteur|pharmacie|dentiste|ophtalmo/],2,/feuille\s+de\s+soins|ordonnance|decompte\s+de\s+remboursement/],
 ['Contrat',[/contrat\s+de\s+(?:travail|vente|prestation|pret|credit|abonnement)/,/\bcdi\b|\bcdd\b|periode\s+d'essai|clause|conditions\s+generales\s+de\s+vente|resiliation|engagement/,/entre\s+les\s+soussignes|il\s+a\s+ete\s+convenu/],2,/contrat\s+de\s+travail|entre\s+les\s+soussignes/],
 ['Facture',[/\bfacture\b/,/total\s+ttc|montant\s+ttc|\btva\b|net\s+a\s+payer\s+ttc/,/ticket\s+de\s+caisse|re[cç]u|echeance\s+de\s+paiement|reference\s+client/,/\bsiret\b|\bsiren\b/],2,/\bfacture\b\s*(?:n|no|n°|:)/]];
export function classer(text){const T=norm(text);if(T.trim().length<30)return{cat:'',score:0,sur:false};let best={cat:'',score:0,sur:false};
 for(const[cat,res,min,strong]of RULES){const hits=res.filter(r=>r.test(T)).length,sure=strong.test(T);const sc=hits+(sure?2:0);if(sc>best.score)best={cat,score:sc,sur:sure||hits>=min+1,hits,min}}
 if(best.score<best.min)best={cat:'',score:best.score,sur:false};return best}
export function titre(cat,f,date){const mm=s=>s?s.slice(5,7)+'/'+s.slice(0,4):'';
 if(cat==='Fiche de paie'){const m=mm(f.mois)||mm((date||'').slice(0,7));return ('Fiche de paie '+m+(f.emp?' · '+f.emp:'')).trim()}
 return (cat+(date?' '+date.slice(8,10)+'/'+date.slice(5,7)+'/'+date.slice(0,4):'')).trim()}
