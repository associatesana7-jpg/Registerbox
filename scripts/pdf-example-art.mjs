import {writeFileSync} from 'node:fs';
import {createCanvas} from '@napi-rs/canvas';
function wrap(ctx,text,x,y,width,size=25,color='#292821'){ctx.font=`${size}px sans-serif`;ctx.fillStyle=color;let line='';for(const w of String(text).split(' ')){if(ctx.measureText(line+w).width>width&&line){ctx.fillText(line,x,y);y+=size*1.45;line='';}line+=w+' ';}ctx.fillText(line,x,y);return y+size*1.45;}
function board(label){const c=createCanvas(1200,900),x=c.getContext('2d');x.fillStyle='#f5f2e9';x.fillRect(0,0,1200,900);x.fillStyle='#292821';x.font='bold 32px sans-serif';x.fillText(label,42,57);x.strokeStyle='#d8d1c1';x.beginPath();x.moveTo(42,85);x.lineTo(1158,85);x.stroke();return[c,x];}
function gallery(title,images,labels=[]){const[c,x]=board(title),n=images.length,cols=n>4?3:n>1?2:1,rows=Math.ceil(n/cols),w=1090/cols,h=710/rows;images.forEach((im,i)=>{const ix=i%cols,iy=Math.floor(i/cols),fit=Math.min((w-34)/im.width,(h-45)/im.height),ww=im.width*fit,hh=im.height*fit,xx=55+ix*w+(w-ww)/2,yy=106+iy*h;x.fillStyle='#ddd6c7';x.fillRect(xx+5,yy+5,ww,hh);x.drawImage(im,xx,yy,ww,hh);x.fillStyle='#5e594f';x.font='20px sans-serif';x.fillText(labels[i]||`Page ${i+1}`,55+ix*w+14,yy+hh+26);});return c;}
function report(title,rows){const[c,x]=board(title);let y=140;for(const [a,b] of rows){x.fillStyle='#736d60';x.font='22px sans-serif';x.fillText(a,58,y);y=wrap(x,b,400,y,730,25)+20;if(y>810)break;}return c;}
async function image(dir,name,canvas){writeFileSync(new URL(name,dir),await canvas.encode('webp',84));}

export {board,wrap,gallery,report,image};
