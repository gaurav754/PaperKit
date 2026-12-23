/* Visual PDF annotation export. Coordinates are in PDF.js viewport units.
 * The inverse viewport transform preserves page rotation, crop and user units.
 */
const pdfLib=()=>globalThis.PDFLib;
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

export function viewportToPDF(transform,x,y){
  const [a,b,c,d,e,f]=transform,det=a*d-b*c;
  if(!Number.isFinite(det)||Math.abs(det)<1e-10)throw new Error('Invalid PDF page transform.');
  return {x:(d*(x-e)-c*(y-f))/det,y:(-b*(x-e)+a*(y-f))/det};
}

export function pageOrientation(transform){
  const start=viewportToPDF(transform,0,0),right=viewportToPDF(transform,1,0),up=viewportToPDF(transform,0,-1);
  const dx=right.x-start.x,dy=right.y-start.y;
  return {angle:Math.atan2(dy,dx)*180/Math.PI,unitX:Math.hypot(dx,dy),unitY:Math.hypot(up.x-start.x,up.y-start.y)};
}

function parseColor(value){
  const match=/^#([\da-f]{6})$/i.exec(value||'');
  const hex=match?match[1]:'172033';
  return pdfLib().rgb(parseInt(hex.slice(0,2),16)/255,parseInt(hex.slice(2,4),16)/255,parseInt(hex.slice(4,6),16)/255);
}

export function textLines(value){return String(value??'').replace(/\r\n?/g,'\n').replace(/\t/g,'    ').split('\n')}

export function annotationBounds(item){
  if(item.kind==='pen'){
    const xs=item.points.map(p=>p.x),ys=item.points.map(p=>p.y);
    const pad=Math.max(2,item.stroke||2);
    return {x:Math.min(...xs)-pad,y:Math.min(...ys)-pad,w:Math.max(...xs)-Math.min(...xs)+2*pad,h:Math.max(...ys)-Math.min(...ys)+2*pad};
  }
  return {x:item.x,y:item.y,w:item.w,h:item.h};
}
export function moveAnnotation(item,dx,dy){
  return item.kind==='pen'?{...item,points:item.points.map(p=>({x:p.x+dx,y:p.y+dy}))}:{...item,x:item.x+dx,y:item.y+dy};
}

export async function exportEditedPDF(input,annotations,views,progress=()=>{}){
  const {PDFDocument,StandardFonts,degrees}=pdfLib();
  let doc;
  try{doc=await PDFDocument.load(input);}catch{throw new Error('This PDF could not be edited. Use an unlocked, valid PDF.');}
  const fonts={regular:await doc.embedFont(StandardFonts.Helvetica),bold:await doc.embedFont(StandardFonts.HelveticaBold),italic:await doc.embedFont(StandardFonts.HelveticaOblique)};
  const embedded=new Map();
  for(let index=0;index<annotations.length;index++){
    const item=annotations[index],page=doc.getPage(item.page-1),view=views[item.page];
    if(!view?.transform)throw new Error('A page was not rendered. Open that page again and retry.');
    const transform=view.transform, {angle,unitX,unitY}=pageOrientation(transform), rotate=degrees(angle);
    const point=(x,y)=>viewportToPDF(transform,x,y);
    const alpha=clamp(Number(item.opacity??1),0.05,1), color=parseColor(item.color);
    const bottomLeft=()=>point(item.x,item.y+item.h);
    const drawBox=(fill,opacity=1,border=false)=>{
      const at=bottomLeft();
      const options={x:at.x,y:at.y,width:item.w*unitX,height:item.h*unitY,rotate,opacity};
      if(border){options.borderColor=fill;options.borderWidth=Math.max(.5,(item.stroke||2)*unitX);options.borderOpacity=opacity;}
      else options.color=fill;
      page.drawRectangle(options);
    };
    if(item.kind==='cover'||item.kind==='replace')drawBox(parseColor(item.background||'#ffffff'),1);
    if(item.kind==='highlight')drawBox(color,alpha);
    if(item.kind==='rect')drawBox(color,alpha,true);
    if(item.kind==='text'||item.kind==='replace'){
      const font=fonts[item.font]||fonts.regular,size=clamp(Number(item.size)||14,4,120);
      const lines=textLines(item.text);
      for(let row=0;row<lines.length;row++){
        if(!lines[row])continue;
        try{font.encodeText(lines[row]);}catch{throw new Error('Some entered text contains characters unsupported by the built-in PDF font. Use Latin-alphabet text or insert the text as an image.');}
        // Match the canvas preview's alphabetic baseline.
        const baseline=point(item.x+(item.kind==='replace'?1.5:0),item.y+size*.86+row*size*1.25);
        page.drawText(lines[row],{x:baseline.x,y:baseline.y,font,size:size*unitY,color,rotate,opacity:alpha});
      }
    }
    if(item.kind==='pen'){
      for(let n=1;n<item.points.length;n++){
        page.drawLine({start:point(item.points[n-1].x,item.points[n-1].y),end:point(item.points[n].x,item.points[n].y),thickness:Math.max(.5,(item.stroke||2)*unitX),color,opacity:alpha,lineCap:pdfLib().LineCapStyle.Round});
      }
    }
    if(item.kind==='image'){
      let img=embedded.get(item.data);
      if(!img){img=await (item.data.startsWith('data:image/png')?doc.embedPng(item.data):doc.embedJpg(item.data));embedded.set(item.data,img);}
      const at=bottomLeft();
      page.drawImage(img,{x:at.x,y:at.y,width:item.w*unitX,height:item.h*unitY,rotate,opacity:alpha});
    }
    progress((index+1)/Math.max(annotations.length,1));
  }
  return doc.save({useObjectStreams:true});
}
