type EventName = 'page_view'|'task_start'|'task_error'|'input_readable'|'task_complete'|'export'|'pricing_view'|'checkout';
type Props = Record<string,string|boolean|number>;
declare global { interface Window {
  __shipsiteEvents?: {name:string;path:string;at:string}[];
  dataLayer?: unknown[];
  gtag?: (...args:unknown[])=>void;
  plausible?: (name:string,options:{props:Props})=>void;
  clarity?: ((...args:unknown[])=>void)&{q?:unknown[][]};
} }
let attempt='', started=false;
export function measure(name:EventName, props:Props={}) {
  const path=location.pathname.replace(/\/?$/, '/');
  if(name==='task_start'||name==='task_complete'||name==='task_error') {
    attempt ||= crypto.randomUUID().replaceAll('-','').slice(0,16);
    props={...props,attempt_id:attempt};
    if(name==='task_start'){if(started)props.retry=true;started=true}
  }
  (window.__shipsiteEvents??=[]).push({name,path,at:new Date().toISOString()});
  const body=JSON.stringify({name,path,props});
  void fetch('/api/_site/events',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true,credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>r.body?.cancel()).catch(()=>{});
  if(process.env.NEXT_PUBLIC_BUILD_ENV==='production') {
    window.gtag?.('event',name,props); window.plausible?.(name,{props});
    window.clarity?.('event',name); window.clarity?.('set','funnel_step',name);
  }
}
