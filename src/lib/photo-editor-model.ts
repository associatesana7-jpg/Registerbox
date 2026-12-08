export const PHOTO_ADJUSTMENTS = [
  ['Light', 'exposure', 'Exposure', -100, 100],
  ['Light', 'brightness', 'Brightness', -100, 100],
  ['Light', 'contrast', 'Contrast', -100, 100],
  ['Light', 'highlights', 'Highlights', -100, 100],
  ['Light', 'shadows', 'Shadows', -100, 100],
  ['Colour', 'saturation', 'Saturation', -100, 100],
  ['Colour', 'vibrance', 'Vibrance', -100, 100],
  ['Colour', 'temperature', 'Temperature', -100, 100],
  ['Colour', 'tint', 'Tint', -100, 100],
  ['Detail', 'sharpness', 'Sharpness', 0, 100],
  ['Detail', 'blur', 'Blur', 0, 100],
  ['Effects', 'vignette', 'Vignette', -100, 100],
  ['Effects', 'grain', 'Grain', 0, 100],
] as const;
export type AdjustmentKey = typeof PHOTO_ADJUSTMENTS[number][1];
export type PhotoAdjustments = Record<AdjustmentKey, number>;
export const PHOTO_FILTERS = ['Original','Cinematic','Warm','Cool','Vintage','Noir','Fade','Dramatic','Mono','Sepia','Film','Matte'] as const;
export type PhotoTool = 'select'|'crop'|'adjust'|'filters'|'text'|'rectangle'|'ellipse'|'arrow'|'line'|'brush'|'eraser'|'frame'|'layers'|'image';
export type PhotoLayer = {
  id:string; name:string; kind:'text'|'rectangle'|'ellipse'|'arrow'|'line'|'brush'|'eraser'|'image';
  x:number; y:number; width:number; height:number; rotation:number; opacity:number; visible:boolean; locked:boolean;
  color:string; fill:boolean; stroke:boolean; lineWidth:number; radius:number; points?:[number,number][]; image?:string;
  text:string; font:string; fontSize:number; weight:number; italic:boolean; align:'left'|'center'|'right'; shadow:boolean; background:boolean; outline:boolean;
};
export type PhotoTransform = {angle:number;straighten?:number;flipX:boolean;flipY:boolean;vertical:number;horizontal:number;crop:{x:number;y:number;width:number;height:number}|null};
export type PhotoDocument = {version:1;adjustments:PhotoAdjustments;filter:string;filterStrength:number;transform:PhotoTransform;layers:PhotoLayer[];frame:{mode:'none'|'border'|'polaroid';padding:number;color:string;radius:number;shadow:number}};
export const photoDefaults = ():PhotoDocument => ({version:1,adjustments:Object.fromEntries(PHOTO_ADJUSTMENTS.map(([,key])=>[key,0])) as PhotoAdjustments,filter:'Original',filterStrength:100,transform:{angle:0,straighten:0,flipX:false,flipY:false,vertical:0,horizontal:0,crop:null},layers:[],frame:{mode:'none',padding:4,color:'#ffffff',radius:0,shadow:0}});
export const clonePhoto = (d:PhotoDocument):PhotoDocument => ({...d,adjustments:{...d.adjustments},transform:{...d.transform,crop:d.transform.crop?{...d.transform.crop}:null},frame:{...d.frame},layers:d.layers.map(layer=>({...layer,points:layer.points?.map(([x,y])=>[x,y])}))});
export function photoLayer(kind:PhotoLayer['kind'],x:number,y:number,sourceWidth:number):PhotoLayer {return{id:globalThis.crypto?.randomUUID?.()||String(Date.now()+Math.random()),name:kind==='text'?'Text':kind==='image'?'Image':kind[0].toUpperCase()+kind.slice(1),kind,x,y,width:Math.max(24,sourceWidth*.25),height:Math.max(16,sourceWidth*.12),rotation:0,opacity:100,visible:true,locked:false,color:kind==='text'?'#ffffff':kind==='brush'?'#ffd43b':'#ff4d4f',fill:false,stroke:true,lineWidth:kind==='brush'||kind==='eraser'?16:kind==='arrow'||kind==='line'?10:8,radius:12,text:'Your text',font:'sans-serif',fontSize:Math.max(16,Math.round(sourceWidth*.06)),weight:700,italic:false,align:'left',shadow:true,background:false,outline:false};}
export type Matrix3 = [number,number,number,number,number,number,number,number,number];
export const identity = ():Matrix3 => [1,0,0,0,1,0,0,0,1];
export function matrixMultiply(a:Matrix3,b:Matrix3):Matrix3 {const r=Array(9).fill(0);for(let y=0;y<3;y++)for(let x=0;x<3;x++)for(let k=0;k<3;k++)r[y*3+x]+=a[y*3+k]*b[k*3+x];return r as Matrix3;}
export function matrixInverse(m:Matrix3):Matrix3 {const[a,b,c,d,e,f,g,h,i]=m,A=e*i-f*h,B=f*g-d*i,C=d*h-e*g,det=a*A+b*B+c*C;if(Math.abs(det)<1e-10)throw Error('The perspective is too extreme.');return[A,(c*h-b*i),(b*f-c*e),B,(a*i-c*g),(c*d-a*f),C,(b*g-a*h),(a*e-b*d)].map(v=>v/det) as Matrix3;}
export function mapPhotoPoint(m:Matrix3,x:number,y:number):[number,number] {const z=m[6]*x+m[7]*y+m[8];return[(m[0]*x+m[1]*y+m[2])/z,(m[3]*x+m[4]*y+m[5])/z];}
export function homography(from:[number,number][],to:[number,number][]):Matrix3 {const a:number[][]=[];for(let k=0;k<4;k++){const[x,y]=from[k],[u,v]=to[k];a.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]);}for(let col=0;col<8;col++){let pivot=col;for(let row=col+1;row<8;row++)if(Math.abs(a[row][col])>Math.abs(a[pivot][col]))pivot=row;[a[pivot],a[col]]=[a[col],a[pivot]];const n=a[col][col];if(Math.abs(n)<1e-10)throw Error('Cannot create this perspective.');for(let k=col;k<=8;k++)a[col][k]/=n;for(let row=0;row<8;row++){if(row===col)continue;const f=a[row][col];for(let k=col;k<=8;k++)a[row][k]-=f*a[col][k];}}return[...a.map(row=>row[8]),1] as Matrix3;}
export function perspectiveMatrix(w:number,h:number,vertical:number,horizontal:number):Matrix3 {
 if(!vertical&&!horizontal)return identity();const x=Math.abs(vertical)/100*.35*w,y=Math.abs(horizontal)/100*.35*h;
 const destination:[number,number][]=[[vertical>0?-x:0,horizontal<0?-y:0],[w+(vertical>0?x:0),horizontal>0?-y:0],[w+(vertical<0?x:0),h+(horizontal>0?y:0)],[vertical<0?-x:0,h+(horizontal<0?y:0)]];
 return homography([[0,0],[w,0],[w,h],[0,h]],destination);
}
export function photoGeometry(w:number,h:number,t:PhotoTransform){
 const quarter=t.angle*Math.PI/180,straight=(t.straighten||0)*Math.PI/180,angle=quarter+straight,c=Math.cos(angle),s=Math.sin(angle),rw=Math.max(1,Math.ceil(Math.abs(w*Math.cos(quarter))+Math.abs(h*Math.sin(quarter))-1e-8)),rh=Math.max(1,Math.ceil(Math.abs(w*Math.sin(quarter))+Math.abs(h*Math.cos(quarter))-1e-8)),cover=Math.max((rw*Math.cos(Math.abs(straight))+rh*Math.sin(Math.abs(straight)))/rw,(rw*Math.sin(Math.abs(straight))+rh*Math.cos(Math.abs(straight)))/rh),fx=t.flipX?-1:1,fy=t.flipY?-1:1;
 const rotate:Matrix3=[cover*c*fx,-cover*s*fy,rw/2-cover*c*fx*w/2+cover*s*fy*h/2,cover*s*fx,cover*c*fy,rh/2-cover*s*fx*w/2-cover*c*fy*h/2,0,0,1],crop=t.crop;
 const x=crop?Math.max(0,Math.min(rw-1,crop.x)):0,y=crop?Math.max(0,Math.min(rh-1,crop.y)):0,width=crop?Math.max(1,Math.min(rw-x,Math.round(crop.width))):rw,height=crop?Math.max(1,Math.min(rh-y,Math.round(crop.height))):rh,cropMatrix:Matrix3=[1,0,-x,0,1,-y,0,0,1],perspective=perspectiveMatrix(rw,rh,t.vertical,t.horizontal),affine=matrixMultiply(cropMatrix,rotate);
 return{width,height,rotatedWidth:rw,rotatedHeight:rh,cover,affine,rotate,cropX:x,cropY:y,layerMatrix:cropMatrix,perspective,matrix:matrixMultiply(cropMatrix,matrixMultiply(perspective,rotate))};
}
export function photoOutputSize(w:number,h:number,d:PhotoDocument){const g=photoGeometry(w,h,d.transform),pad=d.frame.mode==='none'?0:Math.round(Math.min(g.width,g.height)*d.frame.padding/100),bottom=d.frame.mode==='polaroid'?Math.round(pad*3.6):pad;return{...g,width:g.width+pad*2,height:g.height+pad+bottom,pad,bottom};}
export function validatePhotoDocument(d:PhotoDocument,w:number,h:number){if(!d||d.version!==1||!Array.isArray(d.layers)||d.layers.length>100)throw Error('Choose a valid RegisterBox photo project with up to 100 layers.');const finite=(v:number,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;for(const[,key,,min,max]of PHOTO_ADJUSTMENTS)if(!finite(d.adjustments?.[key],min,max))throw Error('Invalid adjustment: '+key);if(!PHOTO_FILTERS.includes(d.filter as typeof PHOTO_FILTERS[number])||!finite(d.filterStrength,0,100))throw Error('Invalid photo filter.');const t=d.transform;if(!t||!finite(t.angle,-3600,3600)||!finite(t.vertical,-100,100)||!finite(t.horizontal,-100,100)||!finite(t.straighten||0,-45,45))throw Error('Invalid photo geometry.');if(t.crop&&!Object.values(t.crop).every(v=>finite(v,0,32768)))throw Error('Invalid crop rectangle.');const hex=(s:string)=>typeof s==='string'&&/^#[\da-f]{6}$/i.test(s);if(!d.frame||!['none','border','polaroid'].includes(d.frame.mode)||!finite(d.frame.padding,0,40)||!finite(d.frame.radius,0,50)||!finite(d.frame.shadow,0,100)||!hex(d.frame.color))throw Error('Invalid frame settings.');const ids=new Set<string>();for(const l of d.layers){if(typeof l.id!=='string'||ids.has(l.id)||typeof l.name!=='string'||l.name.length>200||typeof l.visible!=='boolean'||typeof l.locked!=='boolean'||![400,600,700,800].includes(l.weight)||!finite(l.radius,0,200)||!['left','center','right'].includes(l.align))throw Error('The project contains invalid layer properties.');ids.add(l.id);if(!['text','rectangle','ellipse','arrow','line','brush','eraser','image'].includes(l.kind)||!hex(l.color)||!finite(l.x,-100000,100000)||!finite(l.y,-100000,100000)||!finite(l.width,0,100000)||!finite(l.height,0,100000)||!finite(l.rotation,-10000,10000)||!finite(l.opacity,0,100)||!finite(l.fontSize,1,2000)||!finite(l.lineWidth,1,500)||typeof l.text!=='string'||l.text.length>10000||!['sans-serif','serif','monospace','cursive','system-ui','Impact'].includes(l.font))throw Error('The project contains an invalid layer.');if(l.points&&(l.points.length>20000||!l.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>finite(v,-100000,100000)))))throw Error('The drawing is too large.');if(l.kind==='image'&&(!l.image||l.image.length>28_000_000||!/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(l.image)))throw Error('Image layers must be embedded raster images.');}const size=photoOutputSize(w,h,d);if(size.width>8192||size.height>8192||size.width*size.height>24_000_000)throw Error('The export exceeds 8,192 pixels per side or 24 megapixels.');return size;}
