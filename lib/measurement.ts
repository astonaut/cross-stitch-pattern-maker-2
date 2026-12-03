type Props = Record<string, string | number | boolean>;
type AnalyticsWindow = Window & {
  __shipsiteEvents?: {name:string; path:string; at:string}[];
  gtag?: (...args:unknown[])=>void;
  plausible?: (event:string, options:{props:Props})=>void;
  clarity?: (...args:string[])=>void;
};
export function reportEvent(name:string, props:Props={}) {
  try {
    const w=window as AnalyticsWindow, path=location.pathname;
    (w.__shipsiteEvents??=[]).push({name,path,at:new Date().toISOString()});
    const body=JSON.stringify({name,path,props});
    if (!navigator.sendBeacon?.('/api/_site/events',new Blob([body],{type:'application/json'}))) {
      void fetch('/api/_site/events',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true}).then(r=>r.body?.cancel()).catch(()=>{});
    }
    if(process.env.NEXT_PUBLIC_BUILD_ENV==='production') {
      w.gtag?.('event',name,props); w.plausible?.(name,{props});
      w.clarity?.('event',name); w.clarity?.('set','funnel_step',name);
    }
  } catch { /* Measurement must never interrupt making a pattern. */ }
}
