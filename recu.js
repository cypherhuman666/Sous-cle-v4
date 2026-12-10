/* Analyse d'un ticket de caisse / d'une facture à partir de son texte (PDF lu ou OCR).
   Tout est local, sans IA : des règles simples. Fonctions pures, testables sous Node. */
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const num=s=>{const v=parseFloat(String(s).replace(/\s/g,'').replace(',','.'));return isNaN(v)?0:v};

/* [nom affiché, motif, classe] — "durable" = on propose des garanties, "courses" = on archive seulement */
export const SHOPS=[
 ['Lidl',/\blidl\b/,'courses'],['Electro Dépôt',/electro\s*-?\s*depot/,'durable'],['E.Leclerc',/leclerc/,'courses'],
 ['Carrefour',/carrefour/,'courses'],['Auchan',/auchan/,'courses'],['Intermarché',/intermarche/,'courses'],
 ['Aldi',/\baldi\b/,'courses'],['Super U',/\b(super|hyper|systeme)\s*u\b/,'courses'],['Casino',/\bcasino\b/,'courses'],
 ['Action',/\baction\b/,'divers'],['Gifi',/\bgifi\b/,'divers'],['Decathlon',/decathlon/,'durable'],
 ['Boulanger',/boulanger/,'durable'],['Darty',/\bdarty\b/,'durable'],['Fnac',/\bfnac\b/,'durable'],
 ['Leroy Merlin',/leroy\s*merlin/,'durable'],['Castorama',/castorama/,'durable'],['Brico Dépôt',/brico\s*depot/,'durable'],
 ['Bricomarché',/bricomarche/,'durable'],['Mr Bricolage',/mr\.?\s*bricolage/,'durable'],['IKEA',/\bikea\b/,'durable'],
 ['Conforama',/conforama/,'durable'],['Amazon',/amazon/,'durable'],['Cdiscount',/cdiscount/,'durable'],
 ['Norauto',/norauto/,'durable'],['Feu Vert',/feu\s*vert/,'durable'],['Euro Pneus',/euromaster|euro\s*pneus/,'durable'],
 ['Intersport',/intersport/,'durable'],['Cultura',/cultura/,'durable']];

const MOIS=[['janv',1],['janvier',1],['fevr',2],['fevrier',2],['mars',3],['avr',4],['avril',4],['mai',5],['juin',6],['juil',7],['juillet',7],['aout',8],['sept',9],['septembre',9],['oct',10],['octobre',10],['nov',11],['novembre',11],['dec',12],['decembre',12]];
export function findDate(t){const now=Date.now(),T=norm(t),c=[],ok=(d,mo,y)=>{if(y<100)y+=2000;if(mo<1||mo>12||d<1||d>31||y<2000)return'';const dt=new Date(Date.UTC(y,mo-1,d));if(dt.getUTCMonth()!==mo-1||dt.getTime()>now+2*864e5)return'';return y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0')};
 for(const m of T.matchAll(/(?<!\d)(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4}|\d{2})(?!\d)/g)){const v=ok(+m[1],+m[2],+m[3]);if(v)c.push([m.index,v])}
 for(const m of T.matchAll(/(?<!\d)(20\d{2})-(\d{2})-(\d{2})(?!\d)/g)){const v=ok(+m[3],+m[2],+m[1]);if(v)c.push([m.index,v])}
 for(const m of T.matchAll(/(?<!\d)(\d{1,2})(?:er)?\s+(janvier|janv|fevrier|fevr|mars|avril|avr|mai|juin|juillet|juil|aout|septembre|sept|octobre|oct|novembre|nov|decembre|dec)\.?\s+(20\d{2})(?!\d)/g)){const mo=(MOIS.find(x=>x[0]===m[2])||[])[1],v=mo&&ok(+m[1],mo,+m[3]);if(v)c.push([m.index,v])}
 c.sort((a,b)=>a[0]-b[0]);return c.length?c[0][1]:''}

const AMT=/(?<![\d.,])(\d{1,3}(?:[ .\u00a0\u202f]\d{3})+|\d{1,5})[.,](\d{2})(?!\d)/g;
const amounts=l=>[...l.matchAll(AMT)].map(m=>num(m[1].replace(/[ .\u00a0\u202f]/g,'')+'.'+m[2]));

export function findTotal(lines){let best=0;
 for(const l of lines){const n=norm(l);
  if(!/(total|a payer|a regler|net a payer|montant)/.test(n))continue;
  if(/(tva|\bht\b|hors taxe|nombre d.?articles|nb articles|remise|economie|fidelite|point|cagnotte|dont)/.test(n))continue;
  for(const a of amounts(l))if(a>best)best=a}
 return best}

const NOT_ITEM=/(total|tva|\bht\b|\bttc\b|carte|cb\b|visa|mastercard|espece|rendu|monnaie|remise|sous-?total|reglement|paiement|a payer|ticket|points?|fidelite|economie|cagnotte|siret|tel\b|caisse|hotesse|operateur|merci|bancaire|avoir|acompte|bon d)/;
export function findItems(lines){const out=[];
 for(const raw of lines){const l=raw.replace(/\s+/g,' ').trim();if(l.length<6)continue;const n=norm(l);if(NOT_ITEM.test(n))continue;
  const m=l.match(/^(.{3,70}?)\s+(?:\d+\s*[x×]\s*)?(\d{1,3}(?:[ .\u00a0]\d{3})+|\d{1,5})[.,](\d{2})\s*(?:€|eur)?\s*[A-Za-z]?$/);if(!m)continue;
  let name=m[1].replace(/^\d+\s*[x×]\s*/,'').replace(/^\d{4,}\s*/,'').replace(/\s+\d+\s*[x×]\s*$/,'').replace(/[\s.*:;|_-]+$/,'').trim();
  if((name.match(/[a-zA-ZÀ-ÿ]/g)||[]).length<3)continue;
  out.push({n:name.slice(0,60),p:num(m[2].replace(/[ .\u00a0]/g,'')+'.'+m[3])})}
 return out}

export function analyse(text){const t=String(text||''),lines=t.split(/\r?\n/).filter(x=>x.trim()),flat=norm(t);
 let shop='',cls='inconnu';for(const[n,re,c]of SHOPS)if(re.test(flat)){shop=n;cls=c;break}
 const items=findItems(lines),total=findTotal(lines)||0;
 /* proposition de garanties : seulement pour les enseignes d'objets durables (ou un article ≥ 100 €) */
 const cand=items.filter(x=>x.p>=15&&(cls==='durable'||x.p>=100)).map(x=>({...x,on:x.p>=30}));
 return{shop,cls,date:findDate(t),total,items,cand}}
