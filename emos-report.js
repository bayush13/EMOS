import {getDocument,GlobalWorkerOptions} from './pdf.min.js'
GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.js',import.meta.url).href
export async function readReport(data){
 if(!data?.length||data.length>5*1024*1024||String.fromCharCode(...data.slice(0,5))!=='%PDF-')throw Error('PDF tidak didukung')
 const job=getDocument({data,useSystemFonts:true,isEvalSupported:false,useWasm:false,disableFontFace:true,isOffscreenCanvasSupported:false,stopAtErrors:true})
 job.onPassword=()=>job.destroy()
 try{
  const doc=await job.promise
  if(doc.numPages!==1)throw Error('Periksa laporan multipage')
  const page=await doc.getPage(1),{items}=await page.getTextContent()
  const words=items.filter(i=>i.str?.trim()).map(i=>({s:i.str.trim(),x:i.transform[4],y:i.transform[5],h:i.height||8}))
  const text=words.map(i=>i.s).join(' ').toUpperCase()
  const ma=[...text.matchAll(/MANIFEST\s*NUMBER\s*:?\s*(MA2310\d{5,15})\b/g)]
  if(!ma.length&&/NOMOR\s*DOKUMEN/.test(text)){
   const docs=[...text.matchAll(/\b(2310\d{6,12})\s*\/\s*(OD2310\d{7,19})\b/g)];
   const codes=words.filter(i=>/^\d{8,30}$/.test(i.s)&&i.s!==docs[0]?.[1]);
   if(docs.length!==1||codes.length!==1||!/(JENIS\s*LAYANAN|KODE\s*RUTE)/.test(text))throw Error('Nomor label tidak tunggal. Bagikan PDF Report atau isi resi manual.');
   return {type:'label',sto:docs[0][1],od:docs[0][2],awb:codes[0].s}
  }
  if(ma.length!==1||!/MANIFEST\s*REPORT/.test(text)||!/TRANSPORTER\s*NAME/.test(text))throw Error('Bukan laporan manifest tunggal')
  const header=words.find(i=>/AIRWAY\s*BILL|AIRWAY|BARCODE/i.test(i.s))
  if(!header)throw Error('Tidak ada kolom AWB')
  const row=words.filter(i=>Math.abs(i.y-header.y)<header.h*.48).sort((a,b)=>a.x-b.x)
  const end=row.find(i=>i.x>header.x&&/DIMENSION|AMOUNT/i.test(i.s))
  if(!end||!row.some(i=>/SKU/i.test(i.s)))throw Error('Format kolom berubah')
  const found=words.filter(i=>i.y<header.y-header.h*.5&&i.x>=header.x-3&&i.x<end.x-3)
  if(found.length!==1||!/^\d{8,30}$/.test(found[0].s))throw Error('Resi tidak tunggal')
  return {type:'receipt',ma:ma[0][1],awb:found[0].s}
 }finally{await job.destroy()}
}
