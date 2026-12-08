import {homography,matrixInverse,mapPhotoPoint} from './photo-editor-model';
import type {Raster} from './image-pixels';
export function warpStudioPixels(image:Raster,quad:[number,number][],width:number,height:number):Raster {
 const inverse=matrixInverse(homography([[0,0],[image.width,0],[image.width,image.height],[0,image.height]],quad)),out=new Uint8ClampedArray(width*height*4),mix=(a:number,b:number,t:number)=>a+(b-a)*t;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=mapPhotoPoint(inverse,x+.5,y+.5),sx=p[0]-.5,sy=p[1]-.5;if(sx<-.5||sy<-.5||sx>image.width-.5||sy>image.height-.5)continue;const x0=Math.max(0,Math.min(image.width-1,Math.floor(sx))),y0=Math.max(0,Math.min(image.height-1,Math.floor(sy))),x1=Math.min(image.width-1,x0+1),y1=Math.min(image.height-1,y0+1),dx=Math.max(0,Math.min(1,sx-x0)),dy=Math.max(0,Math.min(1,sy-y0)),indices=[(y0*image.width+x0)*4,(y0*image.width+x1)*4,(y1*image.width+x0)*4,(y1*image.width+x1)*4],offset=(y*width+x)*4;for(let c=0;c<4;c++)out[offset+c]=mix(mix(image.data[indices[0]+c],image.data[indices[1]+c],dx),mix(image.data[indices[2]+c],image.data[indices[3]+c],dx),dy);}
 return{width,height,data:out};
}
