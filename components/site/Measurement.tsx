'use client';
import {useEffect,useRef} from 'react';
import config from '../../lib/site-config.json';
import {measure} from '../../lib/measure';
type Tags={ga4?:string;clarity?:string;cloudflare?:string;plausible?:{src:string;domain:string}};
let installed=false;
function install(){
  if(installed||process.env.NEXT_PUBLIC_BUILD_ENV!=='production')return;
  installed=true;
  const tags=(config as typeof config & {analyticsTags?:Tags}).analyticsTags;
  if(!tags)return;
  function load(src:string,attrs:Record<string,string>={}){
    const tag=document.createElement('script');tag.src=src;tag.async=true;
    for(const [k,v] of Object.entries(attrs))tag.setAttribute(k,v);
    document.head.appendChild(tag);
  }
  if(tags.ga4){window.dataLayer??=[];window.gtag=function(){window.dataLayer!.push(arguments)};
    window.gtag('js',new Date());window.gtag('config',tags.ga4,{send_page_view:false});
    load('https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(tags.ga4));}
  if(tags.plausible?.src && URL.canParse(tags.plausible.src) && new URL(tags.plausible.src).protocol==='https:')load(tags.plausible.src,{'data-domain':tags.plausible.domain});
  if(tags.clarity){const queue:unknown[][]=[];window.clarity=Object.assign((...args:unknown[])=>{queue.push(args)},{q:queue});load('https://www.clarity.ms/tag/'+encodeURIComponent(tags.clarity));}
  if(tags.cloudflare)load('https://static.cloudflareinsights.com/beacon.min.js',{'data-cf-beacon':JSON.stringify({token:tags.cloudflare})});
}
export function Measurement({path}:{path:string}){
  const seen=useRef('');
  useEffect(()=>{
    function view(){if(document.visibilityState!=='visible'||seen.current===path)return;
      install();const nav=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;
      const entrance=!seen.current&&nav?.type!=='reload'&&(!document.referrer||new URL(document.referrer).host!==location.host);
      seen.current=path;measure('page_view',entrance?{entrance:true}:{});
    }
    view();document.addEventListener('visibilitychange',view);return ()=>document.removeEventListener('visibilitychange',view);
  },[path]);return null;
}
