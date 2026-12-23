import {openEditor} from './editor.mjs';
import {processTool, inspectFile, pdfReader, renderPage} from './toolkit.mjs';
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const paths={
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 star:'<path d="m12 3 2.8 5.7 6.3.9-4.5 4.4 1 6.2L12 17.3l-5.6 2.9 1-6.2-4.5-4.4 6.3-.9z"/>',
 history:'<path d="M3 12a9 9 0 1 1 3 6.8M3 5v7h7"/><path d="M12 7v5l3.2 2"/>',
 layers:'<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
 convert:'<path d="M3 7h15l-3-3M21 17H6l3 3M18 7l-3 3M6 17l3-3"/>',
 compress:'<path d="M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5"/><path d="m3 3 5 5m13-5-5 5M3 21l5-5m13 5-5-5"/>',
 edit:'<path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7"/><path d="m15 5 4 4M11 13l-1 4 4-1 7-7a2.8 2.8 0 0 0-4-4z"/>',
 shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-4"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 1 1 5.3 1.9c-1.2.9-2.4 1-2.4 3.1M12 17h.01"/>',
 zap:'<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
 upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 x:'<path d="m6 6 12 12M18 6 6 18"/>', plus:'<path d="M12 5v14M5 12h14"/>',
 'chevron-left':'<path d="m15 5-7 7 7 7"/>','chevron-right':'<path d="m9 5 7 7-7 7"/>',
 'chevron-up':'<path d="m5 15 7-7 7 7"/>','chevron-down':'<path d="m5 9 7 7 7-7"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7h.01"/>',
 merge:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M3 6v13M9 14h6M12 11v6"/>',
 split:'<path d="M3 3h7v18H3zM14 3h7v18h-7zM12 4v2m0 4v4m0 4v2"/>',
 remove:'<path d="M5 3h10l4 4v14H5zM15 3v5h4M9 14h6"/>',
 reorder:'<rect x="3" y="3" width="8" height="7" rx="1"/><rect x="3" y="14" width="8" height="7" rx="1"/><path d="M17 4v16m-3-13 3-3 3 3m-6 10 3 3 3-3"/>',
 rotate:'<path d="M6.2 7.3a8 8 0 1 1-1.9 8.2M4 3v5h5"/><rect x="9" y="9" width="7" height="7" rx=".8" transform="rotate(18 12.5 12.5)"/>',
 images:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 5-5 4 4 3-3 6 5"/>',
 pdfimages:'<path d="M4 3h9l3 3v5M4 3v18h6M13 3v4h3"/><rect x="11" y="11" width="10" height="10" rx="1"/><path d="m11 18 3-3 2 2 2-2 3 3"/><circle cx="17" cy="14" r=".6"/>',
 text:'<path d="M5 3h10l4 4v14H5zM15 3v5h4M8 11h8M8 15h8M8 18h6"/>',
 textpdf:'<path d="M4 3h12v18H4zM4 7h12M7 11h6M7 14h6M18 8h3m-1.5-1.5v3"/>',
 watermark:'<path d="M12 3C10 6 5 11 5 15a7 7 0 1 0 14 0c0-4-5-9-7-12zM9 16a3 3 0 0 0 3 3"/>',
 numbers:'<path d="M5 3h14v18H5zM8 14h8m-8 4h3m2 0h3M10 7h2v4m-2 0h4"/>',
 unlock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2M12 14v3"/>',
 metadata:'<path d="M3 6h10l8 8-7 7-8-8z"/><circle cx="8.5" cy="10.5" r="1"/>',
 file:'<path d="M5 3h10l4 4v14H5zM15 3v5h4"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>'
};
const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.file)+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const tones={blue:['#2859df','#eaf0ff'],violet:['#7950c6','#f0ebfc'],green:['#13866c','#e5f7f0'],orange:['#d27b25','#fff2e6'],pink:['#c84b79','#fcebf1'],cyan:['#087e9c','#e4f6fa']};
const tools=[
 {id:'editor',name:'Edit PDF',category:'Edit',description:'Visually edit pages with text, images, drawings, and shapes.',icon:'edit',tone:'blue',action:'Open editor'},
 {id:'merge',name:'Merge PDF',category:'Organize',description:'Combine multiple PDFs into a single document.',icon:'merge',tone:'blue',many:true,min:2,action:'Merge PDFs'},
 {id:'split',name:'Split PDF',category:'Organize',description:'Extract specific pages or split into separate files.',icon:'split',tone:'violet',action:'Split PDF'},
 {id:'compress',name:'Compress PDF',category:'Optimize',description:'Reduce file size with adjustable image quality.',icon:'compress',tone:'green',action:'Compress PDF'},
 {id:'images',name:'Images to PDF',category:'Convert',description:'Turn JPG and PNG images into one PDF.',icon:'images',tone:'orange',many:true,input:'images',action:'Create PDF'},
 {id:'pdfimages',name:'PDF to Images',category:'Convert',description:'Export PDF pages as JPG or PNG images.',icon:'pdfimages',tone:'pink',action:'Convert to images'},
 {id:'remove',name:'Remove Pages',category:'Organize',description:'Delete the pages you no longer need.',icon:'remove',tone:'blue',action:'Remove pages'},
 {id:'reorder',name:'Reorder Pages',category:'Organize',description:'Put PDF pages into exactly the right order.',icon:'reorder',tone:'violet',action:'Reorder pages'},
 {id:'rotate',name:'Rotate PDF',category:'Organize',description:'Rotate all or selected pages in any direction.',icon:'rotate',tone:'cyan',action:'Rotate PDF'},
 {id:'watermark',name:'Add Watermark',category:'Edit',description:'Stamp custom text onto your PDF pages.',icon:'watermark',tone:'green',action:'Add watermark'},
 {id:'numbers',name:'Page Numbers',category:'Edit',description:'Number pages with custom positions and styles.',icon:'numbers',tone:'orange',action:'Add page numbers'},
 {id:'extracttext',name:'Extract Text',category:'Convert',description:'Save selectable PDF text as a plain text file.',icon:'text',tone:'cyan',action:'Extract text'},
 {id:'textpdf',name:'Text to PDF',category:'Convert',description:'Create a fresh PDF from your written text.',icon:'textpdf',tone:'violet',input:'none',min:0,action:'Create PDF'},
 {id:'unlock',name:'Unlock PDF',category:'Edit',description:'Remove password protection using the current PDF password.',icon:'unlock',tone:'green',action:'Unlock PDF'},
 {id:'metadata',name:'Edit Metadata',category:'Edit',description:'Update the title, author, subject and keywords.',icon:'metadata',tone:'pink',action:'Save metadata'}
];
const toolMap=Object.fromEntries(tools.map(t=>[t.id,t]));
const iconStyle=t=>'--accent:'+tones[t.tone][0]+';--tint:'+tones[t.tone][1];
const toolIcon=t=>'<div class="tool-icon" style="'+iconStyle(t)+'">'+icon(t.icon)+'</div>';
const getStore=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const putStore=(key,data)=>{try{localStorage.setItem(key,JSON.stringify(data));}catch{}};
let favorites=new Set(getStore('paperkit-favorites',[])),history=getStore('paperkit-history',[]);
let view='all', query='', active=null, files=[], busy=false, resultUrl=null, pendingFiles=[], previewDoc=null, previewIndex=1, previewToken=0, previewTask=null;
let toastTimer;
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3800);}
const formatSize=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB';
const isPDF=f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name);
const isImage=f=>['image/jpeg','image/png'].includes(f.type)||/\.(jpe?g|png)$/i.test(f.name);
function empty(title,desc,kind='search'){return '<div class="empty-state">'+icon(kind)+'<h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p></div>'}
function updateCatalog(){
  document.querySelectorAll('[data-view]').forEach(b=>{if(b.classList.contains('nav-btn')||b.classList.contains('filter'))b.classList.toggle('active',b.dataset.view===view);});
  $('favCount').textContent=favorites.size||'';$('crumb').textContent=({all:'All tools',favorites:'Favorites',history:'Recent activity'})[view]||view+' PDF';
  $('hero').hidden=view!=='all'||!!query;
  $('filters').hidden=['favorites','history'].includes(view);
  $('toolGrid').hidden=view==='history';$('historyList').hidden=view!=='history';
  if(view==='history'){
    $('sectionTitle').textContent='Recent activity';$('sectionDescription').textContent='Completed tasks on this browser. Your original files are not stored.';$('toolCount').textContent=history.length+' tasks';
    $('historyList').innerHTML=history.length?'<button class="secondary-btn history-clear" id="clearHistory">Clear activity</button>'+history.map(h=>'<div class="history-row">'+toolIcon(toolMap[h.id]||toolMap.merge)+'<div class="history-info"><strong>'+esc(h.name)+'</strong><p>'+esc((toolMap[h.id]||toolMap.merge).name)+' · '+esc(formatSize(h.size))+'</p></div><span>'+esc(new Date(h.date).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}))+'</span></div>').join(''):empty('Nothing here yet','Your completed PDF tasks will show up here.','history');
    $('clearHistory')?.addEventListener('click',()=>{history=[];putStore('paperkit-history',history);updateCatalog();toast('Activity cleared.');});return;
  }
  const visible=tools.filter(t=>(view==='all'||(view==='favorites'?favorites.has(t.id):t.category===view))&&(!query||(t.name+' '+t.description+' '+t.category+' '+(t.id==='pdfimages'?'jpg png jpeg convert':t.id==='images'?'jpg png jpeg convert':'' )).toLowerCase().includes(query.toLowerCase())));
  $('sectionTitle').textContent=query?'Search results':view==='all'?'All PDF tools':view==='favorites'?'Your favorites':view+' PDF tools';
  $('sectionDescription').textContent=query?'Tools matching “'+query+'”':view==='all'?'Everything you need to get more out of your documents.':view==='favorites'?'Your go-to tools, always close at hand.':({Organize:'Arrange, split, merge, and manage the pages in your documents.',Convert:'Change the format of your documents and images.',Optimize:'Make your PDFs easier to share.',Edit:'Add custom details to your PDF files.'})[view];
  $('toolCount').textContent=visible.length+' '+(visible.length===1?'tool':'tools');
  $('toolGrid').innerHTML=visible.length?visible.map(t=>'<article class="tool-card"><button class="tool-card-main" data-tool="'+t.id+'"><div class="card-top">'+toolIcon(t)+'<span class="tool-category">'+t.category+'</span></div><h3>'+t.name+'</h3><p>'+t.description+'</p></button><button class="favorite-btn '+(favorites.has(t.id)?'saved':'')+'" data-favorite="'+t.id+'" aria-pressed="'+favorites.has(t.id)+'" aria-label="'+(favorites.has(t.id)?'Remove ':'Save ')+t.name+(favorites.has(t.id)?' from favorites':' to favorites')+'" title="'+(favorites.has(t.id)?'Remove favorite':'Add to favorites')+'">'+icon('star')+'</button></article>').join(''):empty(view==='favorites'&&!query?'No favorites yet':'No matching tools',view==='favorites'&&!query?'Select the star on any tool to save it here.':'Try another search or category.',view==='favorites'?'star':'search');
}
function changeView(next){view=next;query='';$('search').value='';updateCatalog();closeMenu();window.scrollTo({top:0,behavior:'smooth'});}
document.addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b){e.preventDefault();changeView(b.dataset.view);}const tool=e.target.closest('[data-tool]');if(tool)openTool(tool.dataset.tool);const fave=e.target.closest('[data-favorite]');if(fave){const id=fave.dataset.favorite;if(favorites.has(id))favorites.delete(id);else favorites.add(id);putStore('paperkit-favorites',[...favorites]);updateCatalog();document.querySelector('[data-favorite="'+id+'"]')?.focus();}const closer=e.target.closest('[data-close]');if(closer)$(closer.dataset.close).close();});
$('search').addEventListener('input',e=>{if(view==='history')view='all';query=e.target.value.trim();updateCatalog();});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('search').focus();}});
function closeMenu(){$('sidebar').classList.remove('open');$('mobileBackdrop').hidden=true;}
$('menuBtn').addEventListener('click',()=>{$('sidebar').classList.add('open');$('mobileBackdrop').hidden=false;});$('mobileBackdrop').addEventListener('click',closeMenu);
for(const id of ['privacyInfo','helpBtn','footerHelp'])$(id).addEventListener('click',()=>$('helpDialog').showModal());
function setupDrop(el,callback){for(const evt of ['dragover','dragenter'])el.addEventListener(evt,e=>{e.preventDefault();el.classList.add('drag-over');});for(const evt of ['dragleave','drop'])el.addEventListener(evt,e=>{e.preventDefault();el.classList.remove('drag-over');});el.addEventListener('drop',e=>callback([...e.dataTransfer.files]));}
setupDrop($('quickDrop'),quickChoose);setupDrop($('toolDrop'),addFiles);
$('chooseQuick').addEventListener('click',()=>$('quickFile').click());$('quickFile').addEventListener('change',()=>{quickChoose([...$('quickFile').files]);$('quickFile').value='';});
function quickChoose(picked){
  if(!picked.length)return;
  if(picked.reduce((a,f)=>a+f.size,0)>100*1024*1024){toast('Please select files totaling 100 MB or less.');return;}
  const format=picked.every(isPDF)?'pdf':picked.every(isImage)?'images':'mixed';
  if(format==='mixed'){toast('Choose only PDFs or only JPG/PNG images at a time.');return;}
  if(format==='images'){openTool('images',picked);return;}
  pendingFiles=picked;
  const compatible=tools.filter(t=>!t.input&&(picked.length===1?!t.many:t.many));
  $('pickedSummary').textContent=picked.length===1?picked[0].name:picked.length+' PDF files selected';
  $('compatibleTools').innerHTML=compatible.map(t=>'<button class="compatible-tool" data-compatible="'+t.id+'">'+toolIcon(t)+t.name+'</button>').join('');
  $('chooseDialog').showModal();
}
$('compatibleTools').addEventListener('click',e=>{let b=e.target.closest('[data-compatible]');if(!b)return;const selected=pendingFiles;pendingFiles=[];$('chooseDialog').close();openTool(b.dataset.compatible,selected);});
function field(label,html,help=''){return '<div class="field"><label>'+label+'</label>'+html+(help?'<small>'+help+'</small>':'')+'</div>';}
function input(name,placeholder,value='',type='text',extra=''){return '<input name="'+name+'" aria-label="'+name+'" type="'+type+'" placeholder="'+esc(placeholder)+'" value="'+esc(value)+'" '+extra+'>';}
function select(name,options){return '<select name="'+name+'" aria-label="'+name+'">'+options.map(o=>'<option value="'+esc(o[0])+'">'+esc(o[1])+'</option>').join('')+'</select>';}
function rangeField(name,label,min,max,step,val,display){return '<div class="field"><label class="range-label">'+label+' <span id="'+name+'Value">'+display+'</span></label><input type="range" name="'+name+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'" aria-label="'+label+'"></div>';}
const pageField=()=>field('Pages',input('pages','All pages','all'),'Enter a range or list, e.g. 1-3, 5. Leave as “all” for every page.');
const note=text=>'<div class="notice">'+icon('info')+'<span>'+text+'</span></div>';
function setupSettings(id){
 const f=$('toolSettings');let html='',notice='';
 if(id==='merge'){html='<p class="settings-description">Your files will be combined in the order shown on the left. Use the up and down buttons to rearrange them.</p>';notice=note('All pages from every selected PDF will be included.');}
 if(id==='split'){html=field('Output',select('mode',[['combined','One PDF with selected pages'],['separate','Separate PDF for each page (ZIP)']]))+pageField();}
 if(id==='compress'){html=field('Compression level',select('quality',[['balanced','Balanced — recommended'],['small','Maximum — smaller file'],['quality','High quality — larger file']]));notice=note('Compression converts each page into an image. Selectable text, links, forms and accessibility information may be lost. Results may be larger for already optimized PDFs.');}
 if(id==='images'){html=field('Page size',select('paper',[['a4','A4'],['letter','US Letter'],['fit','Fit to image']]))+field('Orientation',select('orientation',[['portrait','Portrait'],['landscape','Landscape']]))+field('Margins',select('margin',[['18','Small'],['36','Normal'],['0','None']]));notice=note('Each image becomes one page. Change the file order to rearrange pages.');}
 if(id==='pdfimages'){html=field('Image format',select('format',[['jpeg','JPG'],['png','PNG']]))+field('Resolution',select('scale',[['1.5','Standard (108 DPI)'],['2','High (144 DPI)'],['3','Very high (216 DPI)']]))+pageField();notice=note('Multiple pages will be downloaded in a ZIP archive. Extremely large pages are scaled down to fit browser memory.');}
 if(id==='remove'){html=field('Pages to remove',input('pages','e.g. 2, 4-6'),'Page numbers start at 1. You must keep at least one page.');}
 if(id==='reorder'){html=field('New page order',input('order','e.g. 3, 1, 2'),'Include every page exactly once. You can use ascending or descending ranges.');notice=note('For a five-page document, 5-1 reverses the page order.');}
 if(id==='rotate'){html=field('Rotation',select('angle',[['90','90° clockwise'],['180','180°'],['270','90° counterclockwise']]))+pageField();}
 if(id==='watermark'){html=field('Watermark text',input('watermark','e.g. CONFIDENTIAL','CONFIDENTIAL'))+field('Placement',select('position',[['diagonal','Diagonal'],['center','Centered']]))+field('Color',input('color','','#6d7f9b','color'))+rangeField('opacity','Opacity',.1,1,.05,.25,'25%')+rangeField('size','Font size',12,80,1,42,'42 pt')+pageField();}
 if(id==='numbers'){html=field('Placement',select('position',[['bottom-center','Bottom center'],['bottom-right','Bottom right'],['bottom-left','Bottom left'],['top-center','Top center'],['top-right','Top right'],['top-left','Top left']]))+field('Start at',input('start','1','1','number','min="0" max="99999"'))+field('Number format',select('style',[['simple','1, 2, 3…'],['total','1 / 3, 2 / 3…']]))+rangeField('size','Font size',8,24,1,12,'12 pt');}
 if(id==='extracttext'){html='<p class="settings-description">Extract selectable text from all pages as a plain text (.txt) file.</p>';notice=note('Scanned PDFs without embedded text require OCR. OCR is not included. Text structure and formatting may change.');}
 if(id==='textpdf'){html=field('Document text','<textarea name="text" aria-label="Document text" rows="9" placeholder="Write or paste your text here…"></textarea>')+field('Font size',select('fontSize',[['12','12 pt'],['10','10 pt'],['14','14 pt'],['16','16 pt'],['18','18 pt']]));notice=note('Creates a simple A4 document using a built-in font.');}
 if(id==='unlock'){html=field('Current PDF password',input('password','Enter the PDF password','','password','autocomplete="off" spellcheck="false"'),'Use the password that currently opens this document.');notice=note('Only unlock PDFs you own or have permission to modify. The password and file are processed on your device.');}
 if(id==='metadata'){html=field('Title',input('title','Document title'))+field('Author',input('author','Author'))+field('Subject',input('subject','Document subject'))+field('Keywords',input('keywords','e.g. work, report, 2026'),'Separate keywords with commas. Blank fields are cleared.');notice=note('Changes document metadata fields, not content. This is not a complete privacy scrubber.');}
 f.innerHTML=html;$('toolNotice').innerHTML=notice;
}
function clearResult(){if(resultUrl){URL.revokeObjectURL(resultUrl);resultUrl=null;}$('resultPanel').hidden=true;$('resultPanel').innerHTML='';}
function setStatus(message='',kind='',fraction=null){const el=$('status');el.className='status-area'+(kind?' '+kind:'');el.innerHTML=message?esc(message)+(fraction===null?'':'<div class="progress-track"><div class="progress-fill" style="width:'+Math.min(100,Math.max(2,fraction*100))+'%"></div></div>'):'';}
function updateRun(){if(!active)return;$('runTool').disabled=busy||files.length<(active.min??1)||(active.id==='textpdf'&&!$('toolSettings').querySelector('textarea')?.value.trim())||(active.id==='unlock'&&!$('toolSettings').querySelector('[name=password]')?.value.length);}
function updateFiles(){
 $('fileCount').textContent=files.length+' '+(files.length===1?'file':'files');
 $('toolDrop').classList.toggle('compact',files.length>0);
 $('fileList').innerHTML=files.map((item,i)=>'<div class="file-row"><span class="file-thumb">'+icon(isPDF(item.file)?'file':'images')+'</span><div class="file-details"><strong>'+esc(item.file.name)+'</strong><small>'+formatSize(item.file.size)+(item.pages?' · '+item.pages+' '+(item.pages===1?'page':'pages'):'')+'</small></div><div class="file-actions">'+(active.many?'<button data-move="-1" data-index="'+i+'" aria-label="Move file up" '+(i===0||busy?'disabled':'')+'>'+icon('chevron-up')+'</button><button data-move="1" data-index="'+i+'" aria-label="Move file down" '+(i===files.length-1||busy?'disabled':'')+'>'+icon('chevron-down')+'</button>':'')+'<button data-remove="'+i+'" aria-label="Remove '+esc(item.file.name)+'" '+(busy?'disabled':'')+'>'+icon('x')+'</button></div></div>').join('');
 if(active.id==='textpdf')$('fileList').innerHTML='<div class="empty-state">'+icon('textpdf')+'<h3>Start with text</h3><p>Type or paste content in the settings. No input file is required.</p></div>';
 updateRun();
}
async function clearPreview(){previewToken++;$('previewPanel').hidden=true;if(previewTask){try{await previewTask;}catch{}}if(previewDoc){try{await previewDoc.destroy();}catch{}previewDoc=null;}previewIndex=1;}
async function startPreview(item){
 await clearPreview();if(!item||!active||active.many||active.id==='unlock'||!isPDF(item.file))return;
 const token=previewToken;try{const doc=await pdfReader(item.file);if(token!==previewToken||!active){await doc.destroy();return;}previewDoc=doc;previewIndex=1;$('previewPanel').hidden=false;await showPreview();}catch{$('previewPanel').hidden=true;}
}
async function showPreview(){if(!previewDoc)return;const doc=previewDoc,index=previewIndex,token=previewToken;try{if(previewTask)await previewTask;if(token!==previewToken||doc!==previewDoc)return;const page=await doc.getPage(index), viewport=page.getViewport({scale:1});const c=document.createElement('canvas');previewTask=renderPage(page,c,Math.min(1,270/viewport.width,180/viewport.height));await previewTask;if(token!==previewToken||index!==previewIndex)return;const dest=$('pageCanvas');dest.width=c.width;dest.height=c.height;dest.getContext('2d').drawImage(c,0,0);$('previewPage').textContent=index+' / '+doc.numPages;$('prevPage').disabled=index<=1;$('nextPage').disabled=index>=doc.numPages;}catch{}finally{previewTask=null;}}
$('prevPage').addEventListener('click',()=>{if(previewDoc&&previewIndex>1){previewIndex--;showPreview();}});
$('nextPage').addEventListener('click',()=>{if(previewDoc&&previewIndex<previewDoc.numPages){previewIndex++;showPreview();}});
function openTool(id,initial=[]){
  if(id==='editor'){openEditor(initial,result=>{history.unshift({id:'editor',name:result.name,size:result.size,date:Date.now()});history=history.slice(0,25);putStore('paperkit-history',history);if(view==='history')updateCatalog();});return;}
  active=toolMap[id];if(!active)return;files=[];busy=false;clearPreview();clearResult();setStatus();
  const t=active;$('dialogIcon').setAttribute('style',iconStyle(t));$('dialogIcon').innerHTML=icon(t.icon);$('dialogTitle').textContent=t.name;$('dialogDescription').textContent=t.description;
  $('toolFile').accept=t.input==='images'?'.jpg,.jpeg,.png,image/jpeg,image/png':'.pdf,application/pdf';
  $('toolFile').multiple=!!t.many;$('allowedLabel').textContent=t.input==='images'?'JPG and PNG images':t.many?'PDF files':'One PDF file';
  $('fileCount').parentElement.hidden=t.input==='none';$('toolDrop').hidden=t.input==='none';$('fileList').hidden=t.input==='none';
  $('runTool').innerHTML=icon('check')+' '+t.action;setupSettings(t.id);updateFiles();
  if(t.input==='none'){$('fileList').hidden=false;$('fileList').innerHTML='<div class="empty-state">'+icon('textpdf')+'<h3>Start with text</h3><p>Type or paste content in the settings. No input file is required.</p></div>';}
  $('workspaceDialog').showModal();
  if(initial.length)addFiles(initial);
}
function exitTool(){if(busy)return;const pass=$('toolSettings').querySelector('[name=password]');if(pass)pass.value='';active=null;files=[];clearResult();clearPreview();setStatus();}
$('closeDialog').addEventListener('click',()=>{if(!busy)$('workspaceDialog').close();});$('workspaceDialog').addEventListener('close',exitTool);$('workspaceDialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
$('addFiles').addEventListener('click',()=>{if(!busy)$('toolFile').click();});$('toolFile').addEventListener('change',()=>{addFiles([...$('toolFile').files]);$('toolFile').value='';});
async function addFiles(picked){
 if(!active||busy||!picked.length)return;const t=active;
 const valid=picked.filter(t.input==='images'?isImage:isPDF);
 if(valid.length!==picked.length){setStatus(t.input==='images'?'Please choose JPG or PNG images.':'Please choose PDF files.','error');return;}
 if(!t.many&&valid.length>1){setStatus('Choose one PDF for this tool.','error');return;}
 if(valid.some(f=>f.size===0)){setStatus('One of the selected files is empty.','error');return;}
 const next=t.many?[...files,...valid.map(file=>({file,pages:null}))]:valid.map(file=>({file,pages:null}));
 if(next.reduce((sum,item)=>sum+item.file.size,0)>100*1024*1024){setStatus('The total file size must be 100 MB or less.','error');return;}
 files=next;setStatus();clearResult();updateFiles();
 if(!t.many)startPreview(next[0]);
 for(const item of next){if(t.id!=='unlock'&&!item.pages&&isPDF(item.file)){item.pages=await inspectFile(item.file);if(active===t&&files.includes(item)){updateFiles();if(t.id==='reorder'&&item.pages){const el=$('toolSettings').querySelector('[name=order]');if(el&&!el.value)el.placeholder='e.g. '+item.pages+'-1';}}}}
}
$('fileList').addEventListener('click',e=>{if(busy)return;const b=e.target.closest('button');if(!b)return;if(b.dataset.remove!==undefined){files.splice(Number(b.dataset.remove),1);if(!active.many)clearPreview();}else if(b.dataset.move){const i=Number(b.dataset.index),j=i+Number(b.dataset.move);if(j>=0&&j<files.length)[files[i],files[j]]=[files[j],files[i]];}clearResult();setStatus();updateFiles();});
$('toolSettings').addEventListener('input',e=>{if(e.target.name==='opacity')$('opacityValue').textContent=Math.round(Number(e.target.value)*100)+'%';if(e.target.name==='size'&&$('sizeValue'))$('sizeValue').textContent=e.target.value+' pt';if(!busy){clearResult();setStatus();updateRun();}});
$('toolSettings').addEventListener('change',()=>{if(!busy){clearResult();setStatus();updateRun();}});
function setBusy(value){busy=value;$('closeDialog').disabled=value;$('addFiles').disabled=value;$('toolSettings').querySelectorAll('input,select,textarea').forEach(el=>el.disabled=value);updateFiles();if(active)$('runTool').innerHTML=value?'Processing…':icon('check')+' '+active.action;}
$('runTool').addEventListener('click',async()=>{
 if(!active||busy)return;const t=active,settings=Object.fromEntries([...$('toolSettings').querySelectorAll('[name]')].map(el=>[el.name,el.value]));
 if(!$('toolSettings').querySelector(':invalid')){}else{const invalid=$('toolSettings').querySelector(':invalid');invalid.reportValidity();return;}
 clearResult();setBusy(true);setStatus('Preparing your files…','',.02);
 try{
   const result=await processTool(t.id,files.map(item=>item.file),settings,(message,fraction)=>setStatus(message,'',fraction));
   if(!result.blob.size)throw new Error('The result file is empty.');
   if(t.id==='unlock')$('toolSettings').querySelector('[name=password]').value='';
   setStatus();resultUrl=URL.createObjectURL(result.blob);let summary=esc(result.name)+' · '+formatSize(result.blob.size);
   if(result.isCompression){const reduction=Math.round((1-result.blob.size/result.originalSize)*100);summary+='<br>'+formatSize(result.originalSize)+' original → '+formatSize(result.blob.size)+' output.<br>'+(reduction>0?reduction+'% smaller':reduction===0?'About the same size.':'Output is '+Math.abs(reduction)+'% larger. Your original may already be optimized.');}
   $('resultPanel').innerHTML='<strong>'+icon('check')+' Your file is ready</strong><p>'+summary+'</p><button class="primary-btn" id="downloadResult">'+icon('download')+' Download file</button>';$('resultPanel').hidden=false;
   $('downloadResult').addEventListener('click',()=>{const a=document.createElement('a');a.href=resultUrl;a.download=result.name;document.body.append(a);a.click();a.remove();});
   history.unshift({id:t.id,name:result.name,size:result.blob.size,date:Date.now()});history=history.slice(0,25);putStore('paperkit-history',history);
 }catch(error){setStatus(error.message||'Something went wrong. Try a different file.','error');}
 finally{setBusy(false);}
});
updateCatalog();
