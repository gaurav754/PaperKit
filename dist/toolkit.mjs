/* PaperKit's document processing engine. All data remains in the current browser. */
const lib = () => globalThis.PDFLib;
const zip = () => new globalThis.JSZip();
const by = async file => new Uint8Array(await file.arrayBuffer());
export const baseName = name => name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_') || 'document';
const PDF = 'application/pdf';
const out = (data,name,type=PDF,extra={}) => ({blob:new Blob([data],{type}),name,...extra});
const save = async (doc,name,extra={}) => out(await doc.save({useObjectStreams:true}),name,PDF,extra);
const load = async file => {
  try {return await lib().PDFDocument.load(await by(file));}
  catch(e){if(/encrypt|password/i.test(e.message))throw new Error("This PDF is password-protected. Please use an unlocked copy.");throw new Error("Could not read "+ file.name + ". Make sure it is a valid PDF.");}
};
export function parsePages(value,count,{allowAll=true,unique=true}={}){
  const str=(value??'').trim();
  if(allowAll&&(!str||str.toLowerCase()==='all'))return Array.from({length:count},(_,i)=>i);
  if(!str)throw new Error('Enter at least one page number or range.');
  const result=[];
  for(const segment of str.split(',')){
    const match=segment.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if(!match)throw new Error('Use page numbers and ranges, such as 1-3, 5.');
    const a=Number(match[1]), b=Number(match[2]||match[1]);
    if(a<1||a>count||b<1||b>count)throw new Error('Page numbers must be between 1 and '+count+'.');
    const step=a<=b?1:-1;
    for(let i=a;;i+=step){if(!unique||!result.includes(i-1))result.push(i-1);if(i===b)break;}
  }
  if(!result.length)throw new Error('Choose at least one page.');
  return result;
}
async function copyPages(source,indices){const doc=await lib().PDFDocument.create();const pages=await doc.copyPages(source,indices);pages.forEach(p=>doc.addPage(p));return doc;}
let pdfjsPromise;
export async function pdfReader(file){
  if(!pdfjsPromise)pdfjsPromise=import('./vendor/pdf.min.mjs').then(pdfjs=>{pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href;return pdfjs;});
  const pdfjs=await pdfjsPromise;
  const root=new URL('./vendor/',import.meta.url);
  try {return await pdfjs.getDocument({data:await by(file),cMapUrl:new URL('cmaps/',root).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',root).href,wasmUrl:new URL('wasm/',root).href,iccUrl:new URL('iccs/',root).href,isEvalSupported:false}).promise;}
  catch(e){throw new Error(/password/i.test(e.message)?'This PDF is password-protected. Please use an unlocked copy.':'Could not open '+file.name+' for rendering.');}
}
export async function renderPage(page,canvas,scale=1.5){
  const viewport=page.getViewport({scale});
  canvas.width=Math.max(1,Math.ceil(viewport.width));canvas.height=Math.max(1,Math.ceil(viewport.height));
  await page.render({canvas,canvasContext:canvas.getContext('2d'),viewport,background:'white'}).promise;
  return viewport;
}
const canvasBlob=(canvas,type,quality)=>new Promise((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(new Error('Could not render page image.')),type,quality));
export async function inspectFile(file){if(!/\.pdf$/i.test(file.name)&&file.type!=='application/pdf')return null;try{return (await load(file)).getPageCount();}catch{return null;}}
const cleanText = (font,text) => {try{font.encodeText(text);return text;}catch{throw new Error('Some characters are not supported by the built-in PDF font. Please use English or Latin-alphabet text.');}};
function color(hex){return lib().rgb(parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255);}
function wrap(font,text,size,width){const lines=[];for(const paragraph of text.replace(/\r/g,'').split('\n')){if(!paragraph){lines.push('');continue;}let line='';for(const word of paragraph.split(/\s+/)){let test=line?line+' '+word:word;if(font.widthOfTextAtSize(test,size)<=width){line=test;continue;}if(line)lines.push(line);line='';for(const ch of word){if(line&&font.widthOfTextAtSize(line+ch,size)>width){lines.push(line);line='';}line+=ch;}}lines.push(line);}return lines;}
export async function unlockPDF(file,password,progress=()=>{}){
  if(!file)throw new Error('Choose a PDF file.');
  if(typeof password!=='string'||!password.length)throw new Error('Enter the PDF’s current password.');
  progress('Decrypting PDF locally…',.25);
  const bytes=await file.arrayBuffer();
  const result=await new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./unlock-worker.js',import.meta.url));
    let timer;
    function finish(error,output){clearTimeout(timer);worker.terminate();if(error)reject(new Error(error));else resolve(output);}
    timer=setTimeout(()=>finish('The PDF took too long to unlock. Try a smaller file.'),120000);
    worker.onmessage=({data})=>data.error?finish(data.error):finish(null,data.bytes);
    worker.onerror=()=>finish('The local PDF decryption engine could not start. Refresh the page and try again.');
    worker.postMessage({bytes,password},[bytes]);
  });
  progress('Verifying the unlocked document…',.9);
  // A successful open without ignoreEncryption verifies the output is readable.
  try{await lib().PDFDocument.load(result);}catch{throw new Error('Could not verify the unlocked PDF. No output was saved.');}
  return out(result,baseName(file.name)+'-unlocked.pdf');
}
export async function processTool(id,files,settings={},progress=()=>{}){
  const {PDFDocument,StandardFonts,degrees,rgb}=lib();
  const file=files[0], name=file?baseName(file.name):'document';
  const resultName=suffix=>name+'-'+suffix+'.pdf';
  if(id==='merge'){
    if(files.length<2)throw new Error('Add at least two PDF files to merge.');
    let doc=await PDFDocument.create();
    for(let i=0;i<files.length;i++){progress('Merging '+files[i].name,i/files.length);const src=await load(files[i]);(await doc.copyPages(src,src.getPageIndices())).forEach(p=>doc.addPage(p));}
    return save(doc,'merged.pdf');
  }
  if(id==='images'){
    if(!files.length)throw new Error('Add at least one image.');
    const doc=await PDFDocument.create();
    for(let i=0;i<files.length;i++){
      progress('Adding image '+(i+1)+' of '+files.length,i/files.length);const f=files[i],bytes=await by(f);const image=await (/\.png$/i.test(f.name)||f.type==='image/png'?doc.embedPng(bytes):doc.embedJpg(bytes));
      let width,height;
      if(settings.paper==='fit'){const s=Math.min(1,1440/Math.max(image.width,image.height));width=image.width*s;height=image.height*s;}
      else {width=settings.paper==='letter'?612:595.28;height=settings.paper==='letter'?792:841.89;if(settings.orientation==='landscape')[width,height]=[height,width];}
      const margin=settings.paper==='fit'?0:Number(settings.margin||0), page=doc.addPage([width,height]);
      const scale=Math.min((width-2*margin)/image.width,(height-2*margin)/image.height);
      page.drawImage(image,{x:(width-image.width*scale)/2,y:(height-image.height*scale)/2,width:image.width*scale,height:image.height*scale});
    }
    return save(doc,'images-to-pdf.pdf');
  }
  if(id==='textpdf'){
    const text=String(settings.text||'').replace(/\r\n?/g,'\n').replace(/\t/g,'    ').trim();if(!text)throw new Error('Enter the text you want to turn into a PDF.');
    const doc=await PDFDocument.create(),font=await doc.embedFont(StandardFonts.Helvetica);cleanText(font,text.replace(/\n/g,' '));
    const size=Number(settings.fontSize||12), w=595.28,h=841.89,margin=48;
    let page=doc.addPage([w,h]),y=h-margin-size;
    for(const line of wrap(font,text,size,w-2*margin)){if(y<margin){page=doc.addPage([w,h]);y=h-margin-size;}page.drawText(line,{x:margin,y,size,font,color:rgb(.10,.15,.24)});y-=size*1.5;}
    return save(doc,'text-document.pdf');
  }
  if(id==='unlock')return unlockPDF(file,settings.password,progress);
  if(!file)throw new Error('Add a PDF file first.');
  if(['pdfimages','compress','extracttext'].includes(id)){
    let pdf=await pdfReader(file);
    try {
      const indices=parsePages(settings.pages,pdf.numPages);
      if(id==='extracttext'){
        const chunks=[];
        for(let i=1;i<=pdf.numPages;i++){progress('Reading page '+i+' of '+pdf.numPages,(i-1)/pdf.numPages);const page=await pdf.getPage(i),content=await page.getTextContent();const txt=content.items.map(item=>('str'in item?item.str+(item.hasEOL?'\n':' '):'')).join('').trim();chunks.push('--- Page '+i+' ---\n'+txt);page.cleanup();}
        if(!chunks.some(x=>x.split('\n').slice(1).join('').trim()))throw new Error('No selectable text was found. Scanned documents require OCR, which is not included yet.');
        return out(chunks.join('\n\n'),name+'.txt','text/plain');
      }
      const isCompress=id==='compress', format=isCompress?'jpeg':settings.format||'jpeg', ext=format==='png'?'png':'jpg',mime='image/'+format;
      const scale=isCompress?({small:1,balanced:1.35,quality:1.8}[settings.quality||'balanced']):Number(settings.scale||1.5);
      const quality=isCompress?({small:.45,balanced:.63,quality:.82}[settings.quality||'balanced']):.92;
      const doc=isCompress?await PDFDocument.create():null, archive=zip(), canvas=document.createElement('canvas');
      let one=null;
      for(let i=0;i<indices.length;i++){
        progress('Rendering page '+(indices[i]+1)+' ('+(i+1)+'/'+indices.length+')',i/indices.length);
        const p=await pdf.getPage(indices[i]+1),original=p.getViewport({scale:1}), limitedScale=Math.min(scale,3500/Math.max(original.width,original.height));
        await renderPage(p,canvas,limitedScale);
        const blob=await canvasBlob(canvas,mime,quality);const bytes=new Uint8Array(await blob.arrayBuffer());
        if(isCompress){const img=await doc.embedJpg(bytes);const dp=doc.addPage([original.width,original.height]);dp.drawImage(img,{x:0,y:0,width:original.width,height:original.height});}
        else if(indices.length===1)one=out(bytes,name+'-page-'+(indices[i]+1)+'.'+ext,mime);
        else archive.file(name+'-page-'+(indices[i]+1)+'.'+ext,bytes);
        p.cleanup();
      }
      canvas.width=canvas.height=1;
      if(isCompress)return save(doc,resultName('compressed'),{originalSize:file.size,isCompression:true});
      if(one)return one;
      progress('Creating ZIP of page images…',.97);return out(await archive.generateAsync({type:'uint8array'}),name+'-images.zip','application/zip');
    }finally{await pdf.destroy();}
  }
  const source=await load(file), count=source.getPageCount(), pages=source.getPages();
  if(id==='split'){
    const indices=parsePages(settings.pages,count);
    if(settings.mode==='separate'){let z=zip();for(let i=0;i<indices.length;i++){progress('Extracting page '+(indices[i]+1),i/indices.length);const doc=await copyPages(source,[indices[i]]);z.file(name+'-page-'+(indices[i]+1)+'.pdf',await doc.save());}return out(await z.generateAsync({type:'uint8array'}),name+'-split.zip','application/zip');}
    return save(await copyPages(source,indices),resultName('extracted'));
  }
  if(id==='remove'){
    const remove=new Set(parsePages(settings.pages,count,{allowAll:false})), indices=source.getPageIndices().filter(i=>!remove.has(i));
    if(!indices.length)throw new Error('You must keep at least one page.');
    return save(await copyPages(source,indices),resultName('updated'));
  }
  if(id==='reorder'){
    const indices=parsePages(settings.order,count,{allowAll:false,unique:false});if(indices.length!==count||new Set(indices).size!==count)throw new Error('Include every page exactly once in your new order (1 through '+count+').');
    return save(await copyPages(source,indices),resultName('reordered'));
  }
  if(id==='rotate'){
    for(const i of parsePages(settings.pages,count))pages[i].setRotation(degrees((pages[i].getRotation().angle+Number(settings.angle||90)+360)%360));
    return save(source,resultName('rotated'));
  }
  if(id==='watermark'){
    const text=String(settings.watermark||'').trim();if(!text)throw new Error('Enter watermark text.');
    const font=await source.embedFont(StandardFonts.HelveticaBold);cleanText(font,text);
    for(const i of parsePages(settings.pages,count)){
      const p=pages[i],{width,height}=p.getSize(),size=Math.min(Number(settings.size||42),width*.78/Math.max(font.widthOfTextAtSize(text,1),1));const tw=font.widthOfTextAtSize(text,size);
      if(settings.position==='diagonal'){const a=Math.PI/5; p.drawText(text,{x:width/2-Math.cos(a)*tw/2,y:height/2-Math.sin(a)*tw/2-size/2,font,size,color:color(settings.color||'#6d7f9b'),opacity:Number(settings.opacity||.25),rotate:degrees(36)});}
      else p.drawText(text,{x:(width-tw)/2,y:height/2-size/2,font,size,color:color(settings.color||'#6d7f9b'),opacity:Number(settings.opacity||.25)});
    }return save(source,resultName('watermarked'));
  }
  if(id==='numbers'){
    const font=await source.embedFont(StandardFonts.Helvetica),size=Number(settings.size||12), start=Number(settings.start||1);
    for(let i=0;i<count;i++){let p=pages[i],{width,height}=p.getSize(),text=settings.style==='total'?(start+i)+' / '+(start+count-1):String(start+i),twidth=font.widthOfTextAtSize(text,size);const position=settings.position||'bottom-center',x=position.endsWith('left')?24:position.endsWith('right')?width-24-twidth:(width-twidth)/2,y=position.startsWith('top')?height-24-size:24;p.drawText(text,{x:Math.max(4,x),y:Math.max(4,y),font,size,color:rgb(.16,.20,.29)});}
    return save(source,resultName('numbered'));
  }
  if(id==='metadata'){source.setTitle(String(settings.title||''));source.setAuthor(String(settings.author||''));source.setSubject(String(settings.subject||''));source.setKeywords(String(settings.keywords||'').split(',').map(x=>x.trim()).filter(Boolean));return save(source,resultName('metadata'));}
  throw new Error('Unknown tool.');
}
