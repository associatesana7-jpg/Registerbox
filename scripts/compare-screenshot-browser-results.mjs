import fs from 'node:fs';
import assert from 'node:assert/strict';
import{createCanvas,Image}from'@napi-rs/canvas';
async function read(path){const i=new Image();i.src=fs.readFileSync(path);await i.decode();const c=createCanvas(i.width,i.height);c.getContext('2d').drawImage(i,0,0);return {width:c.width,height:c.height,pixels:c.getContext('2d').getImageData(0,0,c.width,c.height).data};}
const report=[];for(const name of fs.readdirSync('tests/fixtures/screenshot-studio-reference').filter(n=>n.endsWith('.png'))){const a=await read('tests/fixtures/screenshot-studio-reference/'+name),b=await read('output/screenshot-studio/browser/'+name);assert.deepEqual([b.width,b.height],[a.width,a.height],name);let sum=0,max=0,changed=0;for(let i=0;i<a.pixels.length;i++){const delta=Math.abs(a.pixels[i]-b.pixels[i]);sum+=delta;max=Math.max(max,delta);if(delta)changed++;}report.push({name,width:a.width,height:a.height,meanError:sum/a.pixels.length,maxError:max,changedChannels:changed});}fs.writeFileSync('output/screenshot-studio/browser-comparison.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));

for(const row of report){const arrow=row.name==='annotation-arrow.png';assert(row.maxError<=(arrow?1:0),row.name+' pixel mismatch');assert(row.changedChannels<=(arrow?8:0),row.name+' changed pixel channels');}
console.log('PASS: '+report.length+' browser exports; only the recorded one-level arrow edge rounding is allowed.');
