import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {viewportToPDF,pageOrientation,annotationBounds,moveAnnotation,exportEditedPDF} from '../dist/editor-engine.mjs';
const require=createRequire(import.meta.url);
globalThis.PDFLib=require('../dist/vendor/pdf-lib.min.js');
const {PDFDocument,StandardFonts,degrees}=PDFLib;

const doc=await PDFDocument.create();
const p1=doc.addPage([300,400]),p2=doc.addPage([400,300]);
p2.setRotation(degrees(90));
const font=await doc.embedFont(StandardFonts.Helvetica);
p1.drawText('Original content',{x:12,y:370,size:12,font});
p2.drawText('Rotated original',{x:12,y:270,size:12,font});
const bytes=await doc.save();
const views={1:{width:300,height:400,transform:[1,0,0,-1,0,400]},2:{width:300,height:400,transform:[0,1,1,0,0,0]}};
assert.deepEqual(viewportToPDF(views[1].transform,10,20),{x:10,y:380});
assert.deepEqual(viewportToPDF(views[2].transform,10,20),{x:20,y:10});
assert.equal(pageOrientation(views[1].transform).angle,0);
assert.equal(pageOrientation(views[2].transform).angle,90);
assert.equal(pageOrientation([0,-2,-2,0,600,800]).unitX,.5);

const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aNJoAAAAASUVORK5CYII=';
const edits=[
 {id:1,page:1,kind:'text',x:25,y:70,w:120,h:50,text:'Edited text\nSecond line',size:16,color:'#182544',font:'bold',opacity:1},
 {id:2,page:1,kind:'replace',x:12,y:18,w:115,h:15,text:'Replacement',size:12,background:'#ffffff',color:'#142744',opacity:1},
 {id:3,page:1,kind:'highlight',x:20,y:120,w:100,h:20,color:'#ffdf36',opacity:.35},
 {id:4,page:1,kind:'rect',x:25,y:160,w:125,h:45,color:'#2859df',stroke:3,opacity:1},
 {id:5,page:1,kind:'cover',x:40,y:235,w:60,h:20,background:'#ffffff'},
 {id:6,page:1,kind:'pen',points:[{x:60,y:270},{x:90,y:280},{x:110,y:264}],stroke:3,color:'#167d62',opacity:1},
 {id:7,page:1,kind:'image',x:130,y:285,w:40,h:40,data:png,opacity:1},
 {id:8,page:2,kind:'text',x:40,y:90,w:130,h:30,text:'Rotated page edit',size:18,color:'#16243b',opacity:1},
 {id:9,page:2,kind:'rect',x:20,y:130,w:80,h:40,color:'#2859df',stroke:2,opacity:1}
];
assert.deepEqual(moveAnnotation(edits[0],10,20).x,35);
assert.deepEqual(moveAnnotation(edits[5],5,10).points[0],{x:65,y:280});
assert.ok(annotationBounds(edits[5]).w>50);
const output=await exportEditedPDF(bytes,edits,views);
const edited=await PDFDocument.load(output);
assert.equal(edited.getPageCount(),2);
assert.equal(edited.getPage(1).getRotation().angle,90);
assert.ok(output.length>bytes.length);
assert.equal(edited.isEncrypted,false);
await assert.rejects(()=>exportEditedPDF(bytes,[{...edits[0],text:'😀'}],views),/unsupported/i);
console.log('PASS visual editor: text, visual replacement, highlights, shapes, cover, drawing, image, rotated page, unsupported text handling');
