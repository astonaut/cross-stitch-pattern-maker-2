import type {Chart,Change} from '../stitch-engine';
import {cropRect} from '../stitch-engine';
export type Settings={width:number;count:number;colors:number;zoom:number;x:number;y:number};
export type Proof={base:Chart;candidates:Change[];accepted:number[];skipped:number[];settings:Settings;name:string};
export function current(proof:Proof):Chart{const cells=proof.base.cells.slice();for(const idx of proof.accepted){const c=proof.candidates[idx];cells[c.at]=c.to}return {...proof.base,cells}}
export function stitchWidth(s:Settings){return Math.max(1,Math.round(s.width*s.count))}
export function runJob(image:HTMLImageElement,s:Settings,signal:AbortSignal,progress:(n:number)=>void):Promise<{chart:Chart;candidates:Change[]}>{return new Promise((resolve,reject)=>{
let worker:Worker|undefined;const abort=()=>{worker?.terminate();reject(new DOMException('Aborted','AbortError'))};const end=()=>{signal.removeEventListener('abort',abort);worker?.terminate()};signal.addEventListener('abort',abort,{once:true});if(signal.aborted){abort();return}
try{const rect=cropRect(image.naturalWidth,image.naturalHeight,s.zoom,s.x,s.y),w=stitchWidth(s),h=Math.max(1,Math.round(w*rect[3]/rect[2]));if(!Number.isFinite(w*h)||w*h>4000000)throw Error('capacity');const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});if(!g)throw Error('canvas');g.fillStyle='white';g.fillRect(0,0,w,h);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(image,rect[0],rect[1],rect[2],rect[3],0,0,w,h);progress(22);const pixels=g.getImageData(0,0,w,h).data.buffer;worker=new Worker('/runtime/stitch-worker.js');worker.onmessage=e=>{if(e.data.progress){progress(e.data.progress);return}end();if(e.data.error)reject(Error('mapping'));else resolve(e.data)};worker.onerror=()=>{end();reject(Error('mapping'))};worker.postMessage({pixels,w,h,count:s.count,limit:s.colors},[pixels]);}catch(e){end();reject(e)}
})}
export const symbol=(n:number)=>'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[n]||String(n+1);
