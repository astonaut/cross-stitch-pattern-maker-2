type Metrics = Window & {__shipsiteEvents?:object[];gtag?:(...args:unknown[])=>void;plausible?:(name:string,o:object)=>void;clarity?:(...args:string[])=>void;dataLayer?:unknown[]};
export function report(name:string,props:Record<string,string|boolean>={}){
 const w=window as Metrics,path=location.pathname;
 (w.__shipsiteEvents??=[]).push({name,path,at:new Date().toISOString()});
 void fetch('/api/_site/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,path,props}),keepalive:true}).then(r=>r.body?.cancel()).catch(()=>{});
 if(process.env.NEXT_PUBLIC_BUILD_ENV==='production'){w.gtag?.('event',name,props);w.plausible?.(name,{props});w.clarity?.('event',name);w.clarity?.('set','funnel_step',name);w.dataLayer?.push({event:name,...props})}
}
