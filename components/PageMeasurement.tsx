'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { reportEvent } from '../lib/measurement';

import config from '../lib/site-config.json';

type Tags = {ga4?:string; clarity?:string; cloudflare?:string; plausible?:{src:string;domain:string}};
function loadTags() {
  if(process.env.NEXT_PUBLIC_BUILD_ENV!=='production')return;
  const tags=(config as {analyticsTags?:Tags}).analyticsTags;
  if(!tags)return;
  const w=window as Window & {dataLayer?:unknown[]; gtag?:(...args:unknown[])=>void; clarity?:((...args:unknown[])=>void)&{q?:unknown[]}; plausible?:((...args:unknown[])=>void)&{q?:unknown[]}};
  const add=(key:string,src:string,attrs:Record<string,string>={})=>{
    if(document.getElementById('measurement-'+key))return;
    const tag=document.createElement('script');tag.id='measurement-'+key;tag.async=true;tag.src=src;
    for(const [k,v] of Object.entries(attrs))tag.setAttribute(k,v);
    document.head.appendChild(tag);
  };
  if(tags.ga4&&!w.gtag){
    w.dataLayer??=[];w.gtag=function(){w.dataLayer!.push(arguments)};
    w.gtag('js',new Date());w.gtag('config',tags.ga4,{send_page_view:false});
    add('ga4','https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(tags.ga4));
  }
  if(tags.clarity&&!w.clarity){w.clarity=function(){(w.clarity!.q??=[]).push(arguments)};add('clarity','https://www.clarity.ms/tag/'+encodeURIComponent(tags.clarity))}
  if(tags.cloudflare)add('cf','https://static.cloudflareinsights.com/beacon.min.js',{'data-cf-beacon':JSON.stringify({token:tags.cloudflare})});
  if(tags.plausible?.src && URL.canParse(tags.plausible.src) && new URL(tags.plausible.src).protocol === 'https:'){w.plausible??=function(){(w.plausible!.q??=[]).push(arguments)};add('plausible',tags.plausible.src,{'data-domain':tags.plausible.domain})}
}
let viewedDocument = false;
export default function PageMeasurement() {
  useEffect(loadTags,[]);
  const path = usePathname();
  useEffect(() => {
    let sent = false;
    const visible = () => {
      if (sent || document.visibilityState !== 'visible') return;
      sent = true;
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      const entrance = !viewedDocument && navigation?.type !== 'reload' && (!document.referrer || new URL(document.referrer).host !== location.host);
      viewedDocument = true;
      reportEvent('page_view', entrance ? {entrance: true} : {});
      if (path?.replace(/\/$/,'') === '/pricing') reportEvent('pricing_view');
    };
    const frame = requestAnimationFrame(visible);
    document.addEventListener('visibilitychange',visible);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange',visible); };
  },[path]);
  return null;
}
