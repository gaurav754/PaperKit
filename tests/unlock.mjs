import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInContext,createContext} from 'node:vm';
import {webcrypto} from 'node:crypto';
const require=createRequire(import.meta.url);
globalThis.PDFLib=require('../dist/vendor/pdf-lib.min.js');
const qpdfPath=new URL('../dist/vendor/qpdf/qpdf.js',import.meta.url);
const wasmPath=new URL('../dist/vendor/qpdf/qpdf.wasm',import.meta.url);
const workerPath=new URL('../dist/unlock-worker.js',import.meta.url);
const script=readFileSync(qpdfPath,'utf8'),workerScript=readFileSync(workerPath,'utf8'),wasm=readFileSync(wasmPath);
const initQpdf=require('../dist/vendor/qpdf/qpdf.js');
// Emscripten's older Node build expects a filesystem path, not global fetch.
const savedFetch=globalThis.fetch;globalThis.fetch=undefined;
const {PDFDocument,StandardFonts}=PDFLib;
const original=await PDFDocument.create(),font=await original.embedFont(StandardFonts.Helvetica);
for(let i=1;i<=2;i++){const page=original.addPage([300+i,400]);page.drawText('PaperKit sample page '+i,{font,size:12,x:30,y:350});}
const originalBytes=await original.save();
const fixtures=[];
for(const [label,args] of [['RC4-128',['128','--use-aes=n']],['AES-128',['128','--use-aes=y']],['AES-256',['256']]]){
  const q=await initQpdf({noInitialRun:true,noExitRuntime:true,print:()=>{},printErr:()=>{}});
  q.FS.writeFile('/original.pdf',originalBytes);
  const code=q.callMain(['--allow-weak-crypto','--encrypt','sample pass','owner pass',...args,'--','/original.pdf','/encrypted.pdf']);
  assert.equal(code,0,label+' encryption failed');
  const encrypted=q.FS.readFile('/encrypted.pdf').slice();
  await assert.rejects(()=>PDFDocument.load(encrypted),/encrypt/i);
  fixtures.push([label,encrypted]);
}
globalThis.fetch=savedFetch;
// Run the *actual* classic worker source with a minimal in-memory worker host.
// Only the WASM asset is served by the harness. No external network or files
// are reachable from the worker's decryption process.
class TestWorker {
  constructor(){
    this.terminated=false;
    const context=createContext({
      ArrayBuffer,Uint8Array,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,Float32Array,Float64Array,BigInt64Array,BigUint64Array,
      DataView,URL,WebAssembly,TextDecoder,TextEncoder,Response,crypto:webcrypto,
      console:{log(){},warn(){},error(){}},setTimeout,clearTimeout,
      fetch:async url=> {assert.equal(new URL(url).pathname,'/vendor/qpdf/qpdf.wasm');return new Response(wasm,{headers:{'Content-Type':'application/wasm'}});},
      location:{href:'https://local.test/unlock-worker.js'},
      postMessage:data=> {if(!this.terminated)this.onmessage?.({data});}
    });
    context.self=context;
    context.importScripts=path=>{assert.equal(path,'./vendor/qpdf/qpdf.js');runInContext(script,context)};
    runInContext(workerScript,context);
    this.context=context;
  }
  postMessage(data){Promise.resolve(this.context.onmessage({data})).catch(err=>this.onerror?.(err));}
  terminate(){this.terminated=true;}
}
globalThis.Worker=TestWorker;
const {processTool}=await import('../dist/toolkit.mjs');
for(const [label,bytes] of fixtures){
  const file=new File([bytes],label+'.pdf',{type:'application/pdf'});
  await assert.rejects(()=>processTool('unlock',[file],{password:'incorrect'}),/Incorrect password/i);
  const unlocked=await processTool('unlock',[file],{password:'sample pass'});
  assert.equal(unlocked.name,label+'-unlocked.pdf');
  const verified=await PDFDocument.load(await unlocked.blob.arrayBuffer());
  assert.equal(verified.isEncrypted,false);
  assert.equal(verified.getPageCount(),2);
  assert.equal(verified.getPage(0).getWidth(),301);
  console.log('PASS',label,'wrong password rejected; correct password removed and verified');
}
await assert.rejects(()=>processTool('unlock',[new File([fixtures[0][1]],'test.pdf')],{password:''}),/current password/i);
console.log('Unlock integration checks passed.');
