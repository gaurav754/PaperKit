'use strict';
// The WASM process runs in an isolated worker. Terminating the worker releases
// its in-memory filesystem, including the supplied password and document data.
importScripts('./vendor/qpdf/qpdf.js');

self.onmessage = async ({data}) => {
  const {bytes,password} = data;
  if (!(bytes instanceof ArrayBuffer) || typeof password !== 'string' || !password.length) {
    self.postMessage({error:'Choose a PDF and enter its current password.'});
    return;
  }
  const errors=[];
  // This Emscripten build emits stderr via console.warn. Capture it only
  // inside the short-lived worker, never in the page console.
  console.warn=(...parts)=>errors.push(parts.map(String).join(' '));
  console.log=()=>{};
  try {
    const qpdf=await Module({
      locateFile: path=>new URL('./vendor/qpdf/'+path,self.location.href).href,
      noInitialRun:true,
      noExitRuntime:true,
      print:()=>{},
      printErr: message=>errors.push(String(message))
    });
    qpdf.FS.writeFile('/input.pdf',new Uint8Array(bytes));
    let status;
    try {
      status=qpdf.callMain(['--password='+password,'--decrypt','/input.pdf','/output.pdf']);
    } catch(error) {
      if(typeof error.status !== 'number') throw error;
      status=error.status;
    }
    if (status!==0 && status!==3) {
      const invalid=errors.some(message=>/invalid password|incorrect password|password required/i.test(message));
      self.postMessage({error:invalid?'Incorrect password. Enter the PDF’s current password and try again.':'Unable to unlock this PDF. Check that the password is correct and the file is valid.'});
      return;
    }
    const output=qpdf.FS.readFile('/output.pdf').slice();
    if(!output.length)throw new Error('Empty output');
    self.postMessage({bytes:output.buffer},[output.buffer]);
  } catch {
    self.postMessage({error:'Unable to unlock this PDF. Check that the file is a supported, valid PDF.'});
  }
};
