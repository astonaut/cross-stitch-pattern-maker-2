'use client';
import {useEffect} from 'react';
import {usePathname} from 'next/navigation';
import config from '../lib/site-config.json';
import {report} from '../lib/measurement';
type Tags={ga4?:string;gtm?:string;clarity?:string;cloudflare?:string;plausible?:{src:string;domain:string}};
let installed=false;
function install(){
 if(installed||process.env.NEXT_PUBLIC_BUILD_ENV!=='production')return;
 installed=true;
 const tags=(config as {analyticsTags?:Tags}).analyticsTags;if(!tags)return;
 const add=(src:string,attrs:Record<string,string>={})=>{const el=document.createElement('script');el.src=src;el.async=true;for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);document.head.appendChild(el)};
 const w=window as Window & {dataLayer?:unknown[];gtag?:(...a:unknown[])=>void;clarity?:{(...a:unknown[]):void;q?:unknown[]}};
 if(tags.ga4){w.dataLayer??=[];w.gtag=function(){w.dataLayer!.push(arguments)};w.gtag('js',new Date());w.gtag('config',tags.ga4,{send_page_view:false});add('https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(tags.ga4))}
 if(tags.gtm){(w.dataLayer??=[]).push({'gtm.start':Date.now(),event:'gtm.js'});add('https://www.googletagmanager.com/gtm.js?id='+encodeURIComponent(tags.gtm))}
 if(tags.clarity){w.clarity=function(){(w.clarity!.q??=[]).push(arguments)};add('https://www.clarity.ms/tag/'+encodeURIComponent(tags.clarity))}
 if(tags.plausible)add(tags.plausible.src,{'data-domain':tags.plausible.domain});
 if(tags.cloudflare)add('https://static.cloudflareinsights.com/beacon.min.js',{'data-cf-beacon':JSON.stringify({token:tags.cloudflare})});
}
let previous='';
export default function Measurement(){const path=usePathname();useEffect(()=>{let seen=false;function view(){if(seen||document.visibilityState!=='visible')return;seen=true;install();if(previous===path)return;const entrance=!previous&&(!document.referrer||new URL(document.referrer).host!==location.host)&&(performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined)?.type!=='reload';previous=path;report('page_view',entrance?{entrance:true}:{});if(path.replace(/\/$/,'')==='/pricing')report('pricing_view')};view();document.addEventListener('visibilitychange',view);return()=>document.removeEventListener('visibilitychange',view)},[path]);return null}
