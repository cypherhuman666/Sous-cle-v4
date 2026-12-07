/* Lecture des photos et scans (OCR) 100 % locale, via Tesseract.js hébergé dans vendor/ocr/.
   Les fichiers sont ajoutés avec outils/installateur.html (voir README). */
const abs=p=>new URL(p,import.meta.url).href,BASE='./vendor/ocr/';
export const dispo=async()=>(await import('./packs.js')).dispo('ocr');
function charger(){return window.Tesseract?Promise.resolve():new Promise((ok,ko)=>{const s=document.createElement('script');s.src=BASE+'tesseract.min.js';s.onload=ok;s.onerror=()=>ko(new Error('tesseract.min.js introuvable'));document.head.append(s)})}
/* prépare l'image : les petites images (captures, fiches téléchargées) sont AGRANDIES — sous ~1800 px de large le texte
   d'une fiche de paie est illisible pour l'OCR ; les grosses photos sont réduites (≈ 2600 px) ; niveaux de gris contrastés. */
export let derniere={w:0,h:0,k:1};
async function preparer(file,say){const bmp=await createImageBitmap(file),m=Math.max(bmp.width,bmp.height);
 let k=m<2000?Math.min(4,2400/m):Math.min(1,2600/m);k=Math.max(.3,k);
 derniere={w:bmp.width,h:bmp.height,k};
 if(say&&Math.min(bmp.width,bmp.height)<900)say('Image petite ('+bmp.width+' × '+bmp.height+' px) : je l\'agrandis, mais une photo ou un PDF plus net sera mieux lu…');
 const w=Math.round(bmp.width*k),h=Math.round(bmp.height*k),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(bmp,0,0,w,h);
 const d=x.getImageData(0,0,w,h),p=d.data;for(let i=0;i<p.length;i+=4){let g=.3*p[i]+.59*p[i+1]+.11*p[i+2];g=Math.max(0,Math.min(255,(g-128)*1.35+128));p[i]=p[i+1]=p[i+2]=g}
 x.putImageData(d,0,0);return await new Promise(r=>c.toBlob(r,'image/png'))}
export async function lire(file,say){await charger();const img=await preparer(file,say);
 const w=await window.Tesseract.createWorker('fra',1,{workerPath:abs(BASE+'worker.min.js'),corePath:abs(BASE+'core'),langPath:abs(BASE.slice(0,-1)),workerBlobURL:false,gzip:true,
  logger:m=>{if(say&&m.status==='recognizing text')say('Lecture de la photo… '+Math.round(m.progress*100)+' %')}});
 try{try{await w.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'})}catch(e){}const{data}=await w.recognize(img);return data.text||''}finally{await w.terminate()}}
