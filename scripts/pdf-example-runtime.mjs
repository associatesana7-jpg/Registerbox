// Browser-compatible PDF engines exercised against native canvas for repeatable examples.
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { createCanvas, DOMMatrix, ImageData, Path2D, Image } from '@napi-rs/canvas';
const require=createRequire(import.meta.url);
export const fonts=join(dirname(require.resolve('pdfjs-dist/package.json')),'standard_fonts/');
Object.assign(globalThis,{DOMMatrix,ImageData,Path2D});
globalThis.document={createElement(tag){if(tag!=='canvas')throw Error('Unsupported native surface: '+tag);const c=createCanvas(1,1);c.toBlob=(cb,type='image/png',quality=.9)=>queueMicrotask(()=>cb(new Blob([c.toBuffer(type,type==='image/jpeg'?Math.round(quality*100):undefined)],{type})));return c;}};
globalThis.pdfjsWorker=await import('pdfjs-dist/build/pdf.worker.mjs');
export const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
const dir=mkdtempSync(join(tmpdir(),'rb-pdf-examples-')),cache=new Map();
export function moduleUrl(url){if(cache.has(url.href))return cache.get(url.href);const target=pathToFileURL(join(dir,cache.size+'.mjs'));cache.set(url.href,target.href);let code=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;code=code.replace(/((?:from\s*|import\(\s*)['"])([^'"]+)(['"])/g,(_m,a,name,b)=>{if(/\s/.test(name))return _m;let value;if(name.startsWith('.')){let u=new URL(name,url);if(!existsSync(u)&&existsSync(u.pathname+'.ts'))u=new URL(u.href+'.ts');value=u.pathname.endsWith('.ts')?moduleUrl(u):u.href;}else value=name==='pdf-lib/dist/pdf-lib.esm.js'?pathToFileURL(require.resolve('pdf-lib')).href:import.meta.resolve(name);return a+value+b;}).replaceAll('/vendor/pdfjs/standard_fonts/',fonts);writeFileSync(target,code);return target.href;}
export const engine=await import(moduleUrl(new URL('../src/lib/pdf-workspace.ts',import.meta.url)));
export const core=await import(moduleUrl(new URL('../src/lib/pdf-advanced-core.ts',import.meta.url)));
export const editor=await import(moduleUrl(new URL('../src/lib/pdf-editor-engine.web.ts',import.meta.url)));
export const compare=await import(moduleUrl(new URL('../src/lib/pdf-compare.web.ts',import.meta.url)));
export const inspection=await import(moduleUrl(new URL('../src/lib/pdf-inspection.web.ts',import.meta.url)));
export async function pdfPages(bytes,password){const task=pdfjs.getDocument({data:new Uint8Array(bytes),password,standardFontDataUrl:fonts});try{const pdf=await task.promise;const images=[];for(let i=1;i<=Math.min(pdf.numPages,8);i++){const p=await pdf.getPage(i),v=p.getViewport({scale:1});const c=createCanvas(Math.ceil(v.width),Math.ceil(v.height));await p.render({canvas:c,canvasContext:c.getContext('2d'),viewport:v}).promise;images.push(c);}return{images,count:pdf.numPages,permissions:await pdf.getPermissions()};}finally{await task.destroy();}}
export async function bitmap(bytes){const i=new Image();i.src=Buffer.from(bytes);await i.decode();return i;}
export {createCanvas};
