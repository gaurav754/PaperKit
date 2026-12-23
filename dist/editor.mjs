import {pdfReader,renderPage,baseName} from './toolkit.mjs';
import {exportEditedPDF,annotationBounds,moveAnnotation,textLines} from './editor-engine.mjs';

const glyphs={
 select:'<path d="m5 3 14 9-7 1-3 7z"/>',
 text:'<path d="M5 5h14M12 5v14M9 19h6M5 5v3m14-3v3"/>',
 replace:'<path d="M4 3h12v7M4 3v18h12M7 7h6M7 11h4m-4 4h4m5-2 5 5m-5 0h5v-5"/>',
 image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 5-5 4 4 3-3 6 5"/>',
 pen:'<path d="m4 20 1-5L17 3l4 4L9 19zM15 5l4 4M4 20l5-1"/>',
 highlight:'<path d="m6 14 9-10 5 5-10 9-5-4zM3 21h18M5 14l-2 5 5-2"/>',
 rect:'<rect x="4" y="5" width="16" height="14" rx="1"/>',
 cover:'<rect x="4" y="5" width="16" height="14" rx="1" fill="currentColor"/>',
 undo:'<path d="M9 6 4 11l5 5M4 11h11a5 5 0 0 1 0 10"/>',
 redo:'<path d="m15 6 5 5-5 5m5-5H9a5 5 0 0 0 0 10"/>',
 left:'<path d="m15 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
 trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7m4-7v7"/>'
};
const svg=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+glyphs[name]+'</svg>';
const modes=[
 ['select','Select / move'],['text','Add text'],['replace','Replace text'],['image','Add image'],['pen','Draw'],['highlight','Highlight'],['rect','Rectangle'],['cover','Cover area']
];
const names=Object.fromEntries(modes);
const hints={select:'Click an added object to select, move, edit or delete it.',text:'Click anywhere on the page to add text.',replace:'Click existing selectable text, or drag over a region, then enter replacement text.',image:'Choose a JPG or PNG, then click or drag where it should appear.',pen:'Drag to draw directly on the page.',highlight:'Drag across an area to highlight it.',rect:'Drag to draw an outlined rectangle.',cover:'Drag over an area to visually cover it.'};
const defaultStyle={color:'#172033',background:'#ffffff',size:18,font:'regular',stroke:3,opacity:1};
const clamp=(val,min,max)=>Math.min(max,Math.max(min,val));
const num=(value,fallback)=>Number.isFinite(Number(value))?Number(value):fallback;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let editorOpen=false;

export function openEditor(initial=[],onSaved=()=>{}){
  if(editorOpen)return;
  editorOpen=true;
  const dialog=document.createElement('dialog');
  dialog.className='editor-dialog';
  dialog.setAttribute('aria-label','Visual PDF Editor');
  dialog.innerHTML=`<div class="editor-shell">
  <header class="editor-header">
    <div class="editor-headline"><span class="editor-logo">${svg('pen')}</span><div><h2>Visual PDF Editor</h2><p data-e="filename">Edit your document directly on the page</p></div></div>
    <div class="editor-header-actions"><button class="editor-btn editor-hidden" data-e="change" hidden>Open PDF</button><button class="editor-btn editor-primary" data-e="download" disabled>${svg('download')} Download PDF</button><button class="editor-btn editor-close" data-e="close" aria-label="Close editor">${svg('close')}</button></div>
  </header>
  <div class="editor-empty" data-e="empty"><div class="editor-drop" data-e="drop"><span class="editor-logo">${svg('upload')}</span><h3>Open a PDF to edit</h3><p>Choose a document and add text, images, drawings, highlights and shapes to any page.</p><button class="editor-btn editor-primary" data-e="choose">Choose PDF</button><small>One PDF · up to 100 MB</small></div></div>
  <div class="editor-work" data-e="work" hidden>
   <aside class="editor-tools"><h3>Tools</h3>${modes.map(([id,label])=>`<button class="editor-tool" data-mode="${id}" title="${label}">${svg(id)}<span>${label}</span></button>`).join('')}<hr/><p class="editor-tip">Select an added object to change or remove it.</p></aside>
   <section class="editor-main">
    <div class="editor-toolbar"><div class="editor-controls"><button class="editor-btn" data-e="undo" title="Undo" aria-label="Undo">${svg('undo')}</button><button class="editor-btn" data-e="redo" title="Redo" aria-label="Redo">${svg('redo')}</button></div>
    <div class="editor-controls"><button class="editor-btn" data-e="prev" aria-label="Previous page">${svg('left')}</button><input class="editor-page-number" type="number" min="1" value="1" data-e="page" aria-label="Page number"><span class="editor-page-total" data-e="total">/ 1</span><button class="editor-btn" data-e="next" aria-label="Next page">${svg('right')}</button></div>
    <div class="editor-controls"><button class="editor-btn" data-e="zoomout" aria-label="Zoom out">${svg('minus')}</button><span class="editor-zoom-value" data-e="zoomvalue">100%</span><button class="editor-btn" data-e="zoomin" aria-label="Zoom in">${svg('plus')}</button><button class="editor-btn" data-e="fit">Fit</button></div></div>
    <div class="editor-canvas-scroll" data-e="scroll"><div class="editor-paper" data-e="paper"><canvas data-e="base"></canvas><canvas class="editor-overlay" data-e="overlay" tabindex="0" aria-label="Interactive PDF page"></canvas></div></div>
   </section>
   <aside class="editor-inspector" data-e="inspector"></aside>
  </div>
  <div class="editor-footer"><span class="editor-message" data-e="message" role="status">Choose a PDF to begin.</span><span class="editor-private">Files and edits stay on your device.</span></div>
  <input type="file" data-e="file" accept=".pdf,application/pdf" hidden><input type="file" data-e="image" accept=".jpg,.jpeg,.png,image/jpeg,image/png" hidden>
  </div>`;
  document.body.append(dialog);
  const $=key=>dialog.querySelector('[data-e="'+key+'"]');
  const overlay=$('overlay'),ctx=overlay.getContext('2d'),measure=document.createElement('canvas').getContext('2d');
  const state={file:null,doc:null,page:1,views:{},view:null,items:[],selected:null,mode:'select',zoom:0,undo:[],redo:[],drag:null,preview:null,pendingImage:null,images:new Map(),style:{...defaultStyle},renderSeq:0,busy:false,loading:false,saved:null,textItems:[],id:0,closed:false};
  let resizeObserver;
  const current=()=>state.items.find(a=>a.id===state.selected);
  const activeItems=()=>state.items.filter(a=>a.page===state.page);
  const fontCSS=item=>((item.font==='bold'?'bold ':item.font==='italic'?'italic ':'')+(item.size||14)+'px Arial, Helvetica, sans-serif');
  const status=(message,kind='')=>{$('message').textContent=message;$('message').className='editor-message '+kind;};
  const changed=()=>state.items!==state.saved&&state.items.length>0;
  function textBox(item){
    measure.font=fontCSS(item);
    const lines=textLines(item.text),w=Math.max(20,...lines.map(line=>measure.measureText(line).width))+3,h=Math.max(item.size*1.1,lines.length*item.size*1.25);
    return {...item,w,h};
  }
  function limitItem(item){
    if(!state.view)return item;
    const bounds=annotationBounds(item),dx=clamp(bounds.x,0,Math.max(0,state.view.width-bounds.w))-bounds.x,dy=clamp(bounds.y,0,Math.max(0,state.view.height-bounds.h))-bounds.y;
    return moveAnnotation(item,dx,dy);
  }
  function remember(next,rebuild=true){
    state.undo.push(state.items);if(state.undo.length>60)state.undo.shift();
    state.items=next;state.redo=[];refresh(rebuild);
  }
  function refresh(rebuild=true){
    const item=current();
    if(!item||item.page!==state.page)state.selected=null;
    if(rebuild)buildInspector();
    updateControls();
    paint();
  }
  function updateControls(){
    $('download').disabled=!state.file||!state.items.length||state.loading||state.busy;
    $('change').disabled=state.busy||state.loading;$('close').disabled=state.busy;
    $('undo').disabled=!state.undo.length||state.busy;$('redo').disabled=!state.redo.length||state.busy;
    $('prev').disabled=!state.doc||state.page<=1||state.loading||state.busy;
    $('next').disabled=!state.doc||state.page>=state.doc.numPages||state.loading||state.busy;
    $('page').disabled=!state.doc||state.loading||state.busy;
    dialog.querySelectorAll('[data-mode]').forEach(btn=>{btn.classList.toggle('selected',btn.dataset.mode===state.mode);btn.setAttribute('aria-pressed',String(btn.dataset.mode===state.mode));btn.disabled=state.loading||state.busy;});
    overlay.style.cursor=state.mode==='select'?'default':state.mode==='text'||state.mode==='replace'?'text':'crosshair';
  }
  function undo(){
    if(!state.undo.length||state.busy)return;
    state.redo.push(state.items);state.items=state.undo.pop();state.selected=null;refresh();status('Change undone.');
  }
  function redo(){
    if(!state.redo.length||state.busy)return;
    state.undo.push(state.items);state.items=state.redo.pop();state.selected=null;refresh();status('Change restored.');
  }
  function setMode(mode,chooseImage=true){
    state.mode=mode;state.selected=null;state.drag=null;state.preview=null;
    if(mode==='image'&&chooseImage&&!state.pendingImage)$('image').click();
    refresh();status(hints[mode]);
  }
  function chooseMode(mode){
    if(mode==='image'){$('image').click();return;}
    setMode(mode);
  }
  function drawItem(item){
    ctx.save();ctx.globalAlpha=item.opacity??1;ctx.fillStyle=item.color||'#172033';ctx.strokeStyle=item.color||'#172033';ctx.lineWidth=item.stroke||2;ctx.lineCap='round';ctx.lineJoin='round';
    if(item.kind==='cover'||item.kind==='replace'){
      ctx.globalAlpha=1;ctx.fillStyle=item.background||'#ffffff';ctx.fillRect(item.x,item.y,item.w,item.h);
      ctx.globalAlpha=item.opacity??1;ctx.fillStyle=item.color||'#172033';
    }
    if(item.kind==='highlight')ctx.fillRect(item.x,item.y,item.w,item.h);
    if(item.kind==='rect')ctx.strokeRect(item.x,item.y,item.w,item.h);
    if(item.kind==='pen'){
      ctx.beginPath();item.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
    }
    if(item.kind==='text'||item.kind==='replace'){
      ctx.font=fontCSS(item);ctx.textAlign='left';ctx.textBaseline='alphabetic';
      textLines(item.text).forEach((line,i)=>ctx.fillText(line,item.x+(item.kind==='replace'?1.5:0),item.y+item.size*.86+i*item.size*1.25));
    }
    if(item.kind==='image'){
      const img=state.images.get(item.data);
      if(img?.complete&&img.naturalWidth)ctx.drawImage(img,item.x,item.y,item.w,item.h);
    }
    ctx.restore();
  }
  function paint(){
    if(!state.view||!overlay.width)return;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,overlay.width,overlay.height);
    ctx.setTransform(overlay.width/state.view.width,0,0,overlay.height/state.view.height,0,0);
    for(const item of activeItems()){
      if(state.preview&&state.preview.id===item.id)continue;
      drawItem(item);
    }
    if(state.preview)drawItem(state.preview);
    const selected=state.preview&&state.preview.id===state.selected?state.preview:current();
    if(selected&&selected.page===state.page){
      const b=annotationBounds(selected);ctx.save();ctx.setLineDash([5,4]);ctx.strokeStyle='#2859df';ctx.lineWidth=1.5;ctx.strokeRect(b.x-2,b.y-2,b.w+4,b.h+4);ctx.restore();
    }
  }
  function layout(){
    if(!state.view)return;
    const available=Math.max(100,$('scroll').clientWidth-40);
    const fit=Math.min(1.5,available/state.view.width);
    const scale=state.zoom||fit;
    $('paper').style.width=Math.round(state.view.width*scale)+'px';
    $('paper').style.height=Math.round(state.view.height*scale)+'px';
    $('zoomvalue').textContent=Math.round(scale*100)+'%';
    if(state.zoom&&state.view.width*scale>available)$('paper').style.margin='0';
    else $('paper').style.margin='0 auto';
  }
  async function showPage(index){
    if(!state.doc||state.closed)return;
    const doc=state.doc,token=++state.renderSeq;
    state.page=clamp(index,1,doc.numPages);state.loading=true;state.selected=null;state.drag=null;state.preview=null;state.view=null;state.textItems=[];
    $('paper').style.visibility='hidden';$('page').value=state.page;$('total').textContent='/ '+doc.numPages;$('page').max=doc.numPages;updateControls();status('Loading page '+state.page+'…');
    try{
      const page=await doc.getPage(state.page),viewport=page.getViewport({scale:1});
      if(token!==state.renderSeq||state.closed)return;
      const logical={width:viewport.width,height:viewport.height,transform:[...viewport.transform]};
      const canvas=document.createElement('canvas'),scale=Math.min(2.1,2600/Math.max(logical.width,logical.height));
      await renderPage(page,canvas,scale);
      if(token!==state.renderSeq||state.closed)return;
      state.view=logical;state.views[state.page]=logical;
      const base=$('base');base.width=canvas.width;base.height=canvas.height;base.getContext('2d').drawImage(canvas,0,0);
      overlay.width=canvas.width;overlay.height=canvas.height;layout();$('paper').style.visibility='visible';
      state.loading=false;refresh();status(hints[state.mode]+' · Page '+state.page+' of '+doc.numPages);
      // Build selectable text hit regions from PDF.js character runs. Rotated
      // or unusual text can still be edited by dragging a replacement region.
      try{
        const content=await page.getTextContent();if(token!==state.renderSeq||state.closed)return;
        const [a,b,c,d,e,f]=viewport.transform,ratio=Math.hypot(a,b)||1;
        state.textItems=content.items.filter(it=>it.str?.trim()&&it.transform).map(it=>{
          const t=it.transform,x=a*t[4]+c*t[5]+e,y=b*t[4]+d*t[5]+f;
          const tx=a*t[0]+c*t[1],ty=b*t[0]+d*t[1];
          const size=Math.max(4,(it.height||Math.hypot(t[2],t[3]))*ratio);
          return {text:it.str,x:x-1,y:y-size*.88,w:Math.max(3,it.width*ratio+2),h:size*1.16,size,vertical:Math.abs(ty)>Math.abs(tx)*.32};
        }).filter(t=>!t.vertical&&t.w>0&&t.h>0);
      }catch{}
    }catch(error){
      if(token!==state.renderSeq||state.closed)return;state.loading=false;refresh();status('This page could not be rendered. '+(error.message||''),'error');
    }
  }
  async function loadFile(file){
    if(state.busy||state.loading||!file)return;
    if(!/\.pdf$/i.test(file.name)&&file.type!=='application/pdf'){status('Please choose a PDF file.','error');return;}
    if(file.size===0||file.size>100*1024*1024){status('Choose a non-empty PDF of up to 100 MB.','error');return;}
    if(changed()&&!window.confirm('Discard unsaved edits and open a different document?'))return;
    state.loading=true;updateControls();status('Opening '+file.name+'…');
    try{
      const next=await pdfReader(file);
      if(state.closed){await next.destroy();return;}
      const previous=state.doc;state.doc=next;state.file=file;state.items=[];state.saved=state.items;state.undo=[];state.redo=[];state.views={};state.view=null;state.zoom=0;state.selected=null;state.pendingImage=null;state.images.clear();state.mode='select';
      if(previous)try{await previous.destroy();}catch{}
      $('filename').textContent=file.name;$('empty').hidden=true;$('work').hidden=false;$('change').hidden=false;state.loading=false;
      await showPage(1);
    }catch(error){state.loading=false;updateControls();status(error.message||'Could not open this PDF.','error');}
  }
  function inspectorField(label,prop,html){
    return '<label for="editor-'+prop+'">'+label+'</label>'+html;
  }
  const fieldInput=(prop,type,value,attrs='')=>'<input data-prop="'+prop+'" id="editor-'+prop+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'>';
  function buildInspector(){
    const item=current(),mode=item?.kind||state.mode,style=item||(mode==='highlight'?{...state.style,color:state.style.highlightColor||'#ffdf36',opacity:state.style.highlightOpacity??.35}:state.style),editing=!!item;
    let h='<h3>'+esc(editing?'Edit '+(names[mode]||mode).toLowerCase():names[mode]||'Properties')+'</h3>';
    h+='<p class="editor-caption">'+esc(editing?'Adjust the selected object. Drag it to reposition.':hints[mode])+'</p>';
    if(mode==='select'){h+='<p class="editor-caption">Select an object you added on this page to edit its text, color, size or placement.</p>';}
    if(mode==='replace'||mode==='cover')h+='<div class="editor-warning">Visual cover only. Original content remains in the PDF underneath and may still be extractable. Not secure redaction.</div>';
    if(mode==='text'||mode==='replace'){
      if(editing)h+=inspectorField('Text','text','<textarea data-prop="text" id="editor-text" rows="4" maxlength="2000">'+esc(item.text)+'</textarea>');
      h+=inspectorField('Text style','font','<select data-prop="font" id="editor-font"><option value="regular"'+(style.font==='regular'?' selected':'')+'>Regular</option><option value="bold"'+(style.font==='bold'?' selected':'')+'>Bold</option><option value="italic"'+(style.font==='italic'?' selected':'')+'>Italic</option></select>');
      h+=inspectorField('Font size','size',fieldInput('size','number',style.size||18,'min="4" max="120" step="1"'));
    }
    if(['text','replace','rect','pen','highlight'].includes(mode)){
      h+=inspectorField(mode==='highlight'?'Highlight color':'Color','color',fieldInput('color','color',style.color||'#172033'));
    }
    if(['cover','replace'].includes(mode))h+=inspectorField('Cover color','background',fieldInput('background','color',style.background||'#ffffff'));
    if(['pen','rect'].includes(mode))h+=inspectorField('Stroke width','stroke',fieldInput('stroke','number',style.stroke||3,'min="1" max="30" step=".5"'));
    if(['highlight','image','rect','pen','text','replace'].includes(mode)){
      h+=inspectorField('Opacity','opacity',fieldInput('opacity','range',style.opacity??1,'min=".05" max="1" step=".05"'));
    }
    if(editing&&['image','rect','highlight','cover','replace'].includes(mode)){
      h+='<div class="editor-two"><div>'+inspectorField('Width','w',fieldInput('w','number',Math.round(item.w),'min="2" max="10000"'))+'</div><div>'+inspectorField('Height','h',fieldInput('h','number',Math.round(item.h),'min="2" max="10000"'))+'</div></div>';
    }
    if(mode==='image'&&!editing)h+='<button class="editor-btn" data-action="image">Choose image</button>';
    if(editing)h+='<button class="editor-btn editor-remove" data-action="delete">'+svg('trash')+' Delete object</button>';
    $('inspector').innerHTML=h;
  }
  function addItem(item,focusText=false){
    item={...item,id:++state.id,page:state.page};
    if(item.kind==='text')item=textBox(item);
    item=limitItem(item);state.selected=item.id;state.mode='select';remember([...state.items,item]);
    status('Object added. Drag to move or edit its properties.');
    if(focusText){const field=$('inspector').querySelector('[data-prop=text]');field?.focus();field?.select();}
  }
  function dropSelected(){
    if(!current())return;const id=state.selected;state.selected=null;remember(state.items.filter(item=>item.id!==id));status('Object removed.');
  }
  function point(event){
    const box=overlay.getBoundingClientRect();
    return {x:clamp((event.clientX-box.left)/box.width*state.view.width,0,state.view.width),y:clamp((event.clientY-box.top)/box.height*state.view.height,0,state.view.height)};
  }
  const boxFrom=(a,b)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)});
  function hit(p){
    return [...activeItems()].reverse().find(item=>{const b=annotationBounds(item);return p.x>=b.x-4&&p.x<=b.x+b.w+4&&p.y>=b.y-4&&p.y<=b.y+b.h+4;});
  }
  function pointerDown(e){
    if(!state.view||state.loading||state.busy||e.button!==0)return;
    e.preventDefault();overlay.focus();const p=point(e),mode=state.mode;
    if(mode==='text'){
      addItem({kind:'text',x:p.x,y:p.y,text:'New text',...state.style},true);return;
    }
    if(mode==='image'&&!state.pendingImage){$('image').click();return;}
    if(mode==='select'){
      const item=hit(p);state.selected=item?.id??null;refresh();
      if(!item)return;state.drag={mode:'move',start:p,original:item};
    }else{
      state.drag={mode,start:p,points:[p]};
    }
    overlay.setPointerCapture(e.pointerId);
  }
  function pointerMove(e){
    const drag=state.drag;if(!drag||!state.view)return;
    const p=point(e),box=boxFrom(drag.start,p),kind=drag.mode;
    if(kind==='move')state.preview=limitItem(moveAnnotation(drag.original,p.x-drag.start.x,p.y-drag.start.y));
    else if(kind==='pen'){
      const last=drag.points.at(-1);if(Math.hypot(p.x-last.x,p.y-last.y)>.8)drag.points.push(p);
      state.preview={id:-1,page:state.page,kind,points:drag.points,...state.style};
    }else{
      let style={...state.style};
      if(kind==='highlight')style={...style,color:state.style.highlightColor||'#ffdf36',opacity:state.style.highlightOpacity??.35};
      if(kind==='replace')style={...style,text:'',background:style.background||'#ffffff'};
      if(kind==='image'){const img=state.pendingImage;if(img)style={...style,data:img.data};}
      state.preview={id:-1,page:state.page,kind,...box,...style};
    }
    paint();
  }
  function pointerUp(e){
    const drag=state.drag;if(!drag||!state.view)return;
    const p=point(e),box=boxFrom(drag.start,p),kind=drag.mode,click=box.w<4&&box.h<4;
    state.drag=null;const temp=state.preview;state.preview=null;
    try{overlay.releasePointerCapture(e.pointerId);}catch{}
    if(kind==='move'){
      if(temp&&!click)remember(state.items.map(item=>item.id===drag.original.id?temp:item));
      else paint();
      return;
    }
    if(kind==='pen'){
      if(drag.points.length<2)drag.points.push({x:p.x+.5,y:p.y+.5});
      addItem({kind,points:drag.points,...state.style});return;
    }
    if(kind==='replace'){
      if(click){
        const run=state.textItems.find(t=>p.x>=t.x-4&&p.x<=t.x+t.w+4&&p.y>=t.y-3&&p.y<=t.y+t.h+3);
        if(!run){paint();status('No selectable text here. Drag over the area you want to replace.','error');return;}
        addItem({kind,...state.style,...run,text:run.text,background:'#ffffff',opacity:1},true);return;
      }
      addItem({kind,...state.style,...box,w:Math.max(3,box.w),h:Math.max(3,box.h),text:'',size:Math.min(state.style.size,box.h*.85),opacity:1},true);return;
    }
    if(kind==='image'){
      const img=state.pendingImage;if(!img)return;
      let w=click?Math.min(180,state.view.width*.4):Math.max(12,box.w),h=w*img.h/img.w;
      if(!click&&box.h>=4&&h>box.h){h=box.h;w=h*img.w/img.h;}
      if(h>state.view.height*.85){h=state.view.height*.85;w=h*img.w/img.h;}
      addItem({kind,data:img.data,x:click?p.x:box.x,y:click?p.y:box.y,w,h,opacity:state.style.opacity});state.pendingImage=null;return;
    }
    let style={...state.style};
    if(kind==='highlight')style={...style,color:state.style.highlightColor||'#ffdf36',opacity:state.style.highlightOpacity??.35};
    const geometry=click?{x:p.x,y:p.y,w:Math.min(100,state.view.width*.23),h:kind==='highlight'?18:36}:{...box,w:Math.max(2,box.w),h:Math.max(2,box.h)};
    addItem({kind,...style,...geometry});
  }
  overlay.addEventListener('pointerdown',pointerDown);overlay.addEventListener('pointermove',pointerMove);overlay.addEventListener('pointerup',pointerUp);
  overlay.addEventListener('pointercancel',()=>{state.drag=null;state.preview=null;paint();});
  $('inspector').addEventListener('input',event=>{
    const control=event.target,prop=control.dataset.prop;if(!prop||state.busy)return;
    let val=control.value;
    if(control.type==='number'){if(val==='')return;val=clamp(num(val,1),num(control.min,1),num(control.max,10000));}
    if(control.type==='range')val=Number(val);
    const item=current();
    if(item){let edited={...item,[prop]:val};if(edited.kind==='text'&&['text','size','font'].includes(prop))edited=textBox(edited);remember(state.items.map(a=>a.id===edited.id?edited:a),false);}
    else if(state.mode==='highlight'&&prop==='color')state.style={...state.style,highlightColor:val};
    else if(state.mode==='highlight'&&prop==='opacity')state.style={...state.style,highlightOpacity:val};
    else state.style={...state.style,[prop]:val};
  });
  $('inspector').addEventListener('click',event=>{const action=event.target.closest('[data-action]')?.dataset.action;if(action==='delete')dropSelected();if(action==='image')$('image').click();});
  dialog.addEventListener('click',event=>{const mode=event.target.closest('[data-mode]')?.dataset.mode;if(mode)chooseMode(mode);});
  $('undo').onclick=undo;$('redo').onclick=redo;
  $('prev').onclick=()=>showPage(state.page-1);$('next').onclick=()=>showPage(state.page+1);
  $('page').addEventListener('change',()=>showPage(Math.round(num($('page').value,state.page))));
  function zoom(factor){if(!state.view)return;const currentScale=state.zoom||Math.min(1.5,Math.max(100,$('scroll').clientWidth-40)/state.view.width);state.zoom=clamp(currentScale*factor,.25,3);layout();}
  $('zoomout').onclick=()=>zoom(.8);$('zoomin').onclick=()=>zoom(1.25);$('fit').onclick=()=>{state.zoom=0;layout();};
  $('choose').onclick=()=> $('file').click();$('change').onclick=()=> $('file').click();
  $('file').onchange=()=>{const file=$('file').files[0];$('file').value='';loadFile(file);};
  $('image').onchange=()=>{
    const file=$('image').files[0];$('image').value='';if(!file)return;
    if(!/\.(png|jpe?g)$/i.test(file.name)&&!['image/png','image/jpeg'].includes(file.type)){status('Choose a JPG or PNG image.','error');return;}
    if(file.size>20*1024*1024){status('Choose an image under 20 MB.','error');return;}
    const reader=new FileReader();
    reader.onerror=()=>status('Could not read the image.','error');
    reader.onload=()=>{if(state.closed)return;const image=new Image();image.onload=()=>{if(state.closed)return;state.images.set(reader.result,image);state.pendingImage={data:reader.result,w:image.naturalWidth,h:image.naturalHeight};setMode('image',false);};image.onerror=()=>status('Could not open this image.','error');image.src=reader.result;};
    reader.readAsDataURL(file);
  };
  for(const name of ['dragover','dragenter'])$('drop').addEventListener(name,e=>{e.preventDefault();$('drop').classList.add('drag-over');});
  for(const name of ['dragleave','drop'])$('drop').addEventListener(name,e=>{e.preventDefault();$('drop').classList.remove('drag-over');});
  $('drop').addEventListener('drop',e=>loadFile(e.dataTransfer.files[0]));
  dialog.addEventListener('keydown',event=>{
    if(state.busy||['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName))return;
    if(event.key==='Delete'||event.key==='Backspace'){if(current()){event.preventDefault();dropSelected();}}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.preventDefault();event.shiftKey?redo():undo();}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='y'){event.preventDefault();redo();}
  });
  $('download').onclick=async()=>{
    if(state.busy||!state.file||!state.items.length)return;
    state.busy=true;updateControls();status('Preparing edited PDF…');
    try{
      const output=await exportEditedPDF(await state.file.arrayBuffer(),state.items,state.views,p=>status('Saving edits… '+Math.round(p*100)+'%'));
      const blob=new Blob([output],{type:'application/pdf'}),name=baseName(state.file.name)+'-edited.pdf',url=URL.createObjectURL(blob);
      const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
      state.saved=state.items;status('Edited PDF downloaded. Your original file was not changed.','success');onSaved({name,size:blob.size});
    }catch(error){status(error.message||'Could not save your PDF.','error');}
    finally{state.busy=false;updateControls();}
  };
  async function close(){
    if(state.busy)return;
    if(changed()&&!window.confirm('Close the editor and discard unsaved changes?'))return;
    state.closed=true;state.renderSeq++;resizeObserver?.disconnect();dialog.close();dialog.remove();editorOpen=false;
    if(state.doc)try{await state.doc.destroy();}catch{}
    state.images.clear();state.items=[];
  }
  $('close').onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  resizeObserver=new ResizeObserver(()=>layout());resizeObserver.observe($('scroll'));
  dialog.showModal();updateControls();if(initial.length)loadFile(initial[0]);
}
