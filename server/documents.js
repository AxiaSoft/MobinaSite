import JSZip from 'jszip';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';

// Validate both the signature and expected archive structure, not just the extension.
export async function extractDocument(file){
 const name=file.originalname.replace(/[\x00-\x1f/\\]/g,'').slice(0,180), ext=(name.split('.').pop()||'').toLowerCase(), buffer=file.buffer;
 if(!name || !buffer?.length) throw new Error('The file is empty or has an invalid name.');
 if(ext==='txt'){
  if(buffer.includes(0)) throw new Error('This does not appear to be a plain-text file.');
  let text; try { text=new TextDecoder('utf-8',{fatal:true}).decode(buffer); } catch { throw new Error('Text files must use UTF-8 encoding.'); }
  return { name,type:'TXT',content:text.slice(0,500000),status:text.length>500000?'partial':'ready' };
 }
 if(ext==='pdf'){
  if(buffer.subarray(0,5).toString()!=='%PDF-') throw new Error('This file does not have a valid PDF signature.');
  const pages=[];let result;
  try {
   result=await pdfParse(new Uint8Array(buffer),{max:100,pagerender: async p=>{ const c=await p.getTextContent({normalizeWhitespace:true,disableCombineTextItems:false}); const text=c.items.map(x=>x.str).join(' '); pages.push(`[Page ${p.pageNumber}]\n${text}`);return text; }});
  } catch { throw new Error('Could not read this PDF. It may be encrypted, damaged, or unsupported.'); }
  const allText=pages.join('\n\n'),content=allText.slice(0,500000);
  if(!content.replace(/\[Page \d+\]/g,'').trim()) throw new Error('No selectable text was found. Scanned PDFs need OCR, which is not configured here.');
  return {name,type:'PDF',content,status:result.numpages>100||pages.length<result.numrender||allText.length>500000?'partial':'ready'};
 }
 if(ext==='docx' || ext==='pptx'){
  if(buffer.length<4 || buffer.readUInt32LE(0)!==0x04034b50) throw new Error('This is not a valid Office document.');
  let zip; try { zip=await JSZip.loadAsync(buffer,{checkCRC32:false}); } catch { throw new Error('Could not open this Office document.'); }
  const files=Object.values(zip.files);
  if(files.length>3000 || files.reduce((sum,f)=>sum+(f._data?.uncompressedSize||0),0)>40*1024*1024) throw new Error('This Office document expands beyond the safe processing limit.');
  if(!zip.file('[Content_Types].xml')) throw new Error('Invalid Office document structure.');
  if(ext==='docx'){
   if(!zip.file('word/document.xml')) throw new Error('This is not a valid DOCX document.');
   try { const result=await mammoth.extractRawText({buffer}); if(!result.value.trim()) throw new Error('empty'); return {name,type:'DOCX',content:result.value.slice(0,500000),status:result.value.length>500000?'partial':'ready'}; }
   catch { throw new Error('Could not extract text from this DOCX file.'); }
  }
  const slides=files.filter(f=>/^ppt\/slides\/slide\d+\.xml$/.test(f.name)).sort((a,b)=>Number(a.name.match(/\d+/)[0])-Number(b.name.match(/\d+/)[0]));
  if(!slides.length) throw new Error('This is not a valid PPTX document.');
  const decode=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)));
  let content='';
  for(let i=0;i<Math.min(slides.length,100);i++){const xml=await slides[i].async('string'); const parts=[...xml.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g)].map(m=>decode(m[1]));content+=`[Slide ${Number(slides[i].name.match(/\d+/)[0])}]\n${parts.join(' ')}\n\n`;}
  if(!content.replace(/\[Slide \d+\]/g,'').trim()) throw new Error('No text was found in this presentation.');
  return {name,type:'PPTX',content:content.slice(0,500000),status:slides.length>100||content.length>500000?'partial':'ready'};
 }
 throw new Error('Supported formats are PDF, DOCX, PPTX and UTF-8 TXT. Image OCR is not configured.');
}
