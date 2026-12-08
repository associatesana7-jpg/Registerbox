import fs from 'node:fs';
import {createCanvas,Image} from '@napi-rs/canvas';
import{moduleUrl}from './pdf-example-runtime.mjs';
const {adjustPhotoPixels}=await import(moduleUrl(new URL('../src/lib/photo-editor-pixels.ts',import.meta.url))),{photoDefaults}=await import(moduleUrl(new URL('../src/lib/photo-editor-model.ts',import.meta.url))),{boxBlur,applyPixelEffect}=await import(moduleUrl(new URL('../src/lib/image-pixels.ts',import.meta.url)));
const read=async path=>{const i=new Image();i.src=fs.readFileSync(path);await i.decode();const c=createCanvas(i.width,i.height),x=c.getContext('2d');x.drawImage(i,0,0);return{width:c.width,height:c.height,data:x.getImageData(0,0,c.width,c.height).data};};
const base=await read('tests/fixtures/photo-editor-reference/source.png');
const metrics=(a,b)=>{let sum=0,peak=0,exact=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);sum+=d;peak=Math.max(peak,d);if(!d)exact++;}return{mae:sum/a.length,max:peak,exactPercent:exact/a.length*100};};
const report=[];for(const name of ['original','exposure','brightness','contrast','highlights','shadows','saturation','vibrance','temperature','tint','sharpness','blur','vignette','grain']){const reference=await read('tests/fixtures/photo-editor-reference/adjustments/'+name+'.png'),d=photoDefaults();if(name!=='original')d.adjustments[name]=50;const own=adjustPhotoPixels(base,d.adjustments);report.push({name,...metrics(own.data,reference.data)});}
for(const filter of ['Original','Cinematic','Warm','Cool','Vintage','Noir','Fade','Dramatic','Mono','Sepia','Film','Matte']){const ref=await read('tests/fixtures/photo-editor-reference/filters/'+filter+'.png'),own=adjustPhotoPixels(base,photoDefaults().adjustments,filter,100);report.push({name:'filter:'+filter,...metrics(own.data,ref.data)});}
console.log(JSON.stringify(report,null,2));fs.writeFileSync('output/photo-editor/pixel-comparison.json',JSON.stringify(report,null,2)+'\n');
