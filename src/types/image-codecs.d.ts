declare module 'gifenc' {
 export function GIFEncoder():{writeFrame(index:Uint8Array,width:number,height:number,options:Record<string,unknown>):void;finish():void;bytes():Uint8Array};
 export function quantize(rgba:Uint8Array,max:number,options?:Record<string,unknown>):number[][];
 export function applyPalette(rgba:Uint8Array,palette:number[][]):Uint8Array;
}
declare module 'omggif' {
 export class GifReader {constructor(bytes:Uint8Array);width:number;height:number;numFrames():number;loopCount():number;frameInfo(n:number):{x:number;y:number;width:number;height:number;delay:number;disposal:number;transparent_index:number|null};decodeAndBlitFrameRGBA(n:number,pixels:Uint8Array):void;}
}
