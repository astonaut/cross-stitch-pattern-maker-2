// Match averaged stitch samples to a bounded subset of thread colours. All
// results are deterministic: equal distances and frequencies keep source order.
export type Thread = {code:string; hex:string; name:string};
export type Change = {at:number; from:number; to:number};
export type Chart = {w:number; h:number; count:number; palette:Thread[]; cells:number[]};
const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
// Distance in linear-light, perceptually weighted RGB.
const lin=Array.from({length:256},(_,v)=>v<=10?v/3294.6:Math.pow((v/255+.055)/1.055,2.4));
const point=(r:number,g:number,b:number)=>[lin[r]*.55,lin[g]*.78,lin[b]*.32];
const dist=(a:number[],b:number[])=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
export function mapChart(data:Uint8ClampedArray,w:number,h:number,count:number,limit:number,threads:Thread[]):Chart {
 if(!threads.length||data.length!==w*h*4||!Number.isInteger(limit)||limit<1) throw Error('Invalid chart inputs');
 const points=threads.map(t=>{const [r,g,b]=rgb(t.hex);return point(r,g,b)});
 const cache=new Map<number,number>();const counts=threads.map(()=>0); const ids=points.map((_,i)=>i);
 const nearest=(p:number[],choices:number[])=>{let best=choices[0],d=Infinity;for(const j of choices){const next=dist(p,points[j]);if(next<d){d=next;best=j}}return best};
 const originals=Array.from({length:w*h},(_,i)=>{let r=data[i*4],g=data[i*4+1],b=data[i*4+2],k=(r<<16)|(g<<8)|b;let j=cache.get(k);if(j===undefined){j=nearest(point(r,g,b),ids);cache.set(k,j)}counts[j]++;return j});
 const used=ids.filter(i=>counts[i]>0).sort((a,b)=>counts[b]-counts[a]||a-b);const chosen=[used[0]];
 // A small but distinctive region should survive frequent shades of a background.
 const residual=points.map(()=>Infinity);while(chosen.length<Math.min(limit,used.length)){const last=chosen[chosen.length-1];let best=-1,score=-1;for(const i of used){residual[i]=Math.min(residual[i],dist(points[i],points[last]));if(!chosen.includes(i)&&counts[i]*residual[i]>score){score=counts[i]*residual[i];best=i}}chosen.push(best)}
 const remap=points.map(p=>chosen.indexOf(nearest(p,chosen)));return {w,h,count,palette:chosen.map(i=>threads[i]),cells:originals.map(i=>remap[i])};
}
export function suggestions(chart:Chart):Change[]{const {w,h,cells}=chart;const result:Change[]=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++){const at=y*w+x,from=cells[at];const near=[...(x?[cells[at-1]]:[]),...(x+1<w?[cells[at+1]]:[]),...(y?[cells[at-w]]:[]),...(y+1<h?[cells[at+w]]:[])];if(near.length<2||near.includes(from))continue;for(const to of near){if(near.filter(c=>c===to).length>near.length/2){result.push({at,from,to});break}}}return result}
export function cropRect(w:number,h:number,zoom:number,x:number,y:number){const sw=w/zoom,sh=h/zoom;return [Math.round((w-sw)*x/100),Math.round((h-sh)*y/100),sw,sh] as const}
