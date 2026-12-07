import data from '@/data/image-tools.json';
export const IMAGE_TOOLS = data;
export type ImageTool = (typeof data)[number];
export const IMAGE_GROUPS = [...new Set(data.map(t => t.group))];
export const NO_IMAGE_INPUT = new Set(['placeholder','background','mesh','pattern','noise','css','camera']);
export const IMAGE_EFFECTS = ['grayscale','sepia','invert','duotone','posterize','threshold','emboss','edges','sketch','halftone','pixelate','colorize','vignette','grain','blur','sharpen','gamma','hue','solarize','brightness','contrast'] as const;
export type PhotoLayer = {id:number;kind:'text'|'rectangle'|'draw'|'image';x:number;y:number;width:number;height:number;text?:string;color:string;fontSize:number;lineWidth:number;points?:[number,number][];image?:string};
export type ImageOptions = {
  layers?:PhotoLayer[];
  width:number; height:number; percent:number; lock:boolean; resizeMode:'fit'|'fill'|'stretch';
  cropX:number; cropY:number; cropWidth:number; cropHeight:number; ratio:string;
  angle:number; flipX:boolean; flipY:boolean; format:'png'|'jpeg'|'webp'|'avif'; quality:number;
  background:string; color:string; color2:string; color3:string; amount:number; radius:number;
  effect:string; filter:string; vision:string; rows:number; columns:number; gap:number;
  text:string; bottomText:string; fontSize:number; textX:number; textY:number; outline:number;
  repeat:boolean; captions:boolean; direction:'vertical'|'horizontal'; frame:string;
  seed:number; delay:number; loop:boolean; tolerance:number; feather:number; spill:number;
  pattern:string; asciiMode:'text'|'blocks'|'html'; asciiColumns:number; includeCss:boolean;
  regionX:number; regionY:number; regionWidth:number; regionHeight:number; redactMode:'blur'|'pixelate'|'solid';
  brightness:number; contrast:number; saturation:number; opacity:number; cameraDelay:number;
};
export function imageDefaults(id:string):ImageOptions {
  const o:ImageOptions={width:1200,height:800,percent:100,lock:true,resizeMode:'fit',cropX:0,cropY:0,cropWidth:100,cropHeight:100,ratio:'original',angle:90,flipX:false,flipY:false,format:'png',quality:82,background:'#ffffff',color:'#26251f',color2:'#f4d77b',color3:'#a9b7ef',amount:50,radius:24,effect:'duotone',filter:'warm',vision:'deuteranopia',rows:2,columns:2,gap:16,text:'RegisterBox',bottomText:'Your caption',fontSize:48,textX:50,textY:85,outline:2,repeat:false,captions:true,direction:'horizontal',frame:'browser',seed:42,delay:300,loop:true,tolerance:35,feather:15,spill:60,pattern:'dots',asciiMode:'text',asciiColumns:90,includeCss:true,regionX:20,regionY:20,regionWidth:50,regionHeight:40,redactMode:'blur',brightness:100,contrast:100,saturation:100,opacity:100,cameraDelay:0};
  if(id==='photo-editor'){o.text='';o.angle=0;}
  if(/compressor|optimizer/.test(id))o.format='webp';
  if(/-to-jpg$/.test(id))o.format='jpeg';if(/-to-webp$/.test(id))o.format='webp';
  if(id==='image-watermark'){o.text='SAMPLE';o.repeat=true;o.opacity=45;}
  if(id==='image-meme-generator'){o.text='TOP TEXT';o.bottomText='BOTTOM TEXT';o.color='#ffffff';o.outline=4;}
  if(id==='letter-emoji-favicon'){o.text='R';o.width=512;o.height=512;}
  if(id==='image-region-pixelate')o.redactMode='pixelate';
  if(id==='stitch-screenshots')o.direction='vertical';
  if(id==='image-contact-sheet')o.columns=3;
  if(id==='image-macos-frame')o.frame='macos';if(id==='image-windows-frame')o.frame='windows';if(id==='image-phone-mockup')o.frame='phone';if(id==='image-laptop-mockup')o.frame='laptop';
  if(id==='batch-image-transform'||id==='batch-image-processor')o.angle=0;
  if(id==='image-signature-extractor'){o.tolerance=65;o.color='#171717';}
  if(id==='image-green-screen')o.color='#00ff00';
  if(id==='image-gif-maker'){o.width=640;o.height=480;}
  return o;
}
let pending:File[]=[];
export function queueImageFiles(files:File[]){pending=files;}
export function takeImageFiles(){const value=pending;pending=[];return value;}
