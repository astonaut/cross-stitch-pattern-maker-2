'use client';
import {measure} from '../../lib/measure';
import {useEffect,useRef,useState} from 'react';
import {ProofView,type Proof} from './ProofView';
import {runJob,stitchWidth,type Settings} from '../../lib/stitch/job';
import {CleanupDetail} from './CleanupDetail';
import type {Chart,Change} from '../../lib/stitch-engine';
import {draftStore} from '../../lib/stitch/draft';
import type {UiStrings} from '../../lib/ui-strings';
const defaults:Settings={width:5,count:14,colors:16,x:50,y:50,zoom:1};
type Source={file:File|null;name:string;url:string;image:HTMLImageElement};
type Pattern={proof:Proof;settings:Settings};
const exampleUrl='/images/sunflower.png';

function validSettings(s:Settings){
  return Number.isFinite(s.width)&&s.width>0&&s.width<=100&&
    Number.isInteger(s.count)&&s.count>=1&&s.count<=100&&
    Number.isInteger(s.colors)&&s.colors>=1&&s.colors<=62&&
    s.zoom>=1&&s.zoom<=4&&s.x>=0&&s.x<=100&&s.y>=0&&s.y<=100;
}

function sameSettings(a:Settings,b:Settings){
  return a.width===b.width&&a.count===b.count&&a.colors===b.colors&&
    a.zoom===b.zoom&&a.x===b.x&&a.y===b.y;
}

function storageFailure(error:unknown){
  return error instanceof DOMException ||
    (error instanceof Error && ['storage','blocked'].includes(error.message));
}

export function StitchTool({u}:{u:UiStrings}){
 const [s,setS]=useState(defaults);
 const [source,setSource]=useState<Source|null>(null);
 const [pattern,setPattern]=useState<Pattern|null>(null);
 const [phase,setPhase]=useState('idle'),[msg,say]=useState(''),[progress,pct]=useState(0);
 const [over,drag]=useState(false),[saved,hasSaved]=useState(false);
 const [pdf,setPdf]=useState(false),[pdfMessage,setPdfMessage]=useState('');
 const activeOperation=useRef<AbortController|null>(null);
 const busy=phase==='working'||phase==='reading';
 const valid=validSettings(s);
 const current=pattern&&sameSettings(pattern.settings,s);
 const proof=!busy&&current?pattern.proof:null;

 useEffect(()=>{
   const check=new AbortController();
   draftStore('get').then(d=>{if(!check.signal.aborted)hasSaved(!!d)}).catch(error=>{
     if(!storageFailure(error))throw error;
     if(!check.signal.aborted)say(u.storageError);
   });
   return ()=>{check.abort();activeOperation.current?.abort()};
 },[u.storageError]);
 useEffect(()=>()=>{if(source?.file)URL.revokeObjectURL(source.url)},[source]);

 function interrupt(){
   activeOperation.current?.abort();
   activeOperation.current=null;
   setPdf(false);
   setPdfMessage('');
   say('');
 }
 function startOperation(){
   interrupt();
   const controller=new AbortController();
   activeOperation.current=controller;
   return controller.signal;
 }
 function stop(){
   interrupt();
   setPhase(current?'success':'idle');
   say(u.cancelled);
 }

 async function selectPhoto(file:File|null,restored?:Pattern){
   const signal=startOperation();
   setPhase('reading');
   say(u.reading);
   if(!restored)measure('task_start',{entry:file?'photo':'example'});
   const url=file?URL.createObjectURL(file):exampleUrl;
   const image=new Image();
   image.src=url;
   try{
     await image.decode();
   }catch(error){
     if(file)URL.revokeObjectURL(url);
     if(!(error instanceof DOMException&&error.name==='EncodingError'))throw error;
     if(!signal.aborted){setPhase('error');say(u.badPhoto)}
     return;
   }
   if(signal.aborted){
     if(file)URL.revokeObjectURL(url);
     return;
   }
   const next={url,file,name:file?.name??'Sunflower.png',image};
   setSource(next);
   setPattern(restored??null);
   if(restored){
     setS(restored.settings);
     setPhase('success');
     say(u.restoredDraft);
     return;
   }
   measure('input_readable');
   say('');
   if(file){
     setS(previous=>({...previous,zoom:1,x:50,y:50}));
     setPhase('idle');
   }else{
     setS(defaults);
     await build(next,defaults,false);
   }
 }

 function change(key:keyof Settings,value:number){
   interrupt();
   const next={...s,[key]:value};
   setS(next);
   setPhase(pattern&&sameSettings(pattern.settings,next)?'success':'idle');
 }

 async function build(photo:Source,settings:Settings,exportAfter:boolean){
   if(!validSettings(settings)){setPhase('error');say(u.badSettings);return}
   const signal=startOperation();
   setPhase('working');
   pct(1);
   let result;
   try{
     await new Promise(resolve=>setTimeout(resolve,20));
     result=await runJob(photo.image,settings,signal,pct);
   }catch(error){
     if(signal.aborted)return;
     if(!(error instanceof DOMException)&&!(error instanceof Error&&['capacity','canvas','mapping'].includes(error.message)))throw error;
     setPhase('error');
     say(u.jobError);
     return;
   }
   if(signal.aborted)return;
   const next={chart:result.chart,changes:result.candidates,index:0,applied:[],name:photo.name};
   setPattern({proof:next,settings});
   setPhase('success');
   measure('task_complete');
   if(exportAfter)await download(next);
 }

 async function download(chartProof:Proof){
   const signal=startOperation();
   setPdf(true);
   try{
     const {chartPdf}=await import('../../lib/stitch/pdf');
     if(signal.aborted)return;
     const pdfFile=await chartPdf(chartProof.chart,chartProof.name,(page,total)=>{
       if(!signal.aborted)setPdfMessage(`${u.pdfPage} ${page} / ${total}`);
     },signal);
     if(signal.aborted)return;
     const url=URL.createObjectURL(pdfFile);
     const link=document.createElement('a');
     link.href=url;
     link.download=chartProof.name.replace(/\.[^.]+$/,'')+'-chart.pdf';
     link.click();
     setTimeout(()=>URL.revokeObjectURL(url),60000);
     setPdfMessage(u.pdfReady);
     measure('export',{format:'pdf'});
   }catch(error){
     if(signal.aborted)return;
     setPdfMessage(u.pdfFailed);
     if(!(error instanceof TypeError||error instanceof RangeError||error instanceof DOMException))throw error;
   }finally{
     if(!signal.aborted)setPdf(false);
   }
 }

 async function editDraft(action:'get'|'put'|'delete'){
   if(busy||pdf)return;
   const signal=startOperation();
   try{
     if(action==='put'){
       if(!proof||!source)return;
       await draftStore('put',{proof,settings:s,file:source.file});
       hasSaved(true);
       if(!signal.aborted)say(u.savedDraft);
     }else if(action==='delete'){
       await draftStore('delete');
       hasSaved(false);
       if(!signal.aborted)say(u.deletedDraft);
     }else{
       const savedDraft=await draftStore('get');
       if(signal.aborted)return;
       if(!savedDraft?.proof?.chart?.cells?.length||!savedDraft.settings||
          !validSettings(savedDraft.settings)||
          savedDraft.proof.chart.w!==stitchWidth(savedDraft.settings)||
          savedDraft.proof.chart.count!==savedDraft.settings.count||
          (savedDraft.file!==null&&!(savedDraft.file instanceof File))||
          savedDraft.proof.name!==(savedDraft.file?.name??'Sunflower.png')){
         say(u.storageError);
         return;
       }
       await selectPhoto(savedDraft.file,savedDraft);
     }
   }catch(error){
     if(!storageFailure(error))throw error;
     if(!signal.aborted)say(u.storageError);
   }
 }

 const [sample,setSample]=useState<{chart:Chart;change:Change}|null>(null);
 useEffect(()=>{
   if(source)return;
   const ctrl=new AbortController(),image=new Image();
   image.src=exampleUrl;
   image.decode().then(()=>runJob(image,defaults,ctrl.signal,()=>{})).then(({chart,candidates})=>{
     const first=candidates[0];
     if(first&&!ctrl.signal.aborted)setSample({chart,change:first});
   }).catch(error=>{
     if(ctrl.signal.aborted)return;
     if(!(error instanceof DOMException)&&!(error instanceof Error&&['capacity','canvas','mapping'].includes(error.message)))throw error;
     console.warn('Example preview unavailable',error);
   });
   return()=>ctrl.abort();
 },[source]);
 return <section className={'instrument'+(pattern&&!busy?' has-proof':'')} data-capability="stitch-proof" data-operation="tool-spec" data-state={phase} aria-label={u.instrument}>
 <div className="setup">
 <div className={'dropzone'+(over?' is-over':'')+(source?' loaded':'')}
   onDragOver={e=>{e.preventDefault();drag(true)}} onDragLeave={()=>drag(false)}
   onDrop={e=>{e.preventDefault();drag(false);const f=e.dataTransfer.files[0];if(f)void selectPhoto(f)}}>
  {source?<div className="crop-photo" style={{aspectRatio:`${source.image.naturalWidth}/${source.image.naturalHeight}`}}><img src={source.url} alt={u.cropPreview} style={{transform:`scale(${s.zoom})`,transformOrigin:`${s.x}% ${s.y}%`}}/></div>:<svg aria-hidden="true" viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="9" width="38" height="30" rx="4"/><circle cx="16" cy="19" r="3"/><path d="m7 34 10-10 7 7 6-8 11 12"/></svg>}
  <strong>{source?source.name:u.dropPhoto}</strong>
  <label className="picker">{source?u.replacePhoto:u.choosePhoto}
   <input type="file" accept="image/jpeg,image/png,image/webp" aria-label={u.choosePhoto} data-tool-input="photo"
     onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value="";if(f)void selectPhoto(f)}}/>
  </label>
  {!source&&<><button type="button" className="quiet" data-shipsite-example="sunflower" aria-describedby="sunflower-credit" onClick={()=>selectPhoto(null)}>Try an example</button>{sample&&<CleanupDetail {...sample}/>}</>}
  {(!source||source.name==='Sunflower.png')&&<small id="sunflower-credit" data-shipsite-example-credit="sunflower"><a href="https://commons.wikimedia.org/wiki/File:Sunflower_as_PNG.png">Sunflower as PNG</a> · Uwe W. · Public domain</small>}
 </div>
 <div className="setup-controls">
  <div className="numbers">{(['width','count','colors'] as const).map(k=><label key={k}>{u[k]}<input disabled={phase==="reading"} type="number" value={s[k]||''} data-tool-input={k} min={k==='width'?0.1:1} step={k==='width'?0.1:1} max={k==='colors'?62:100} onChange={e=>change(k,Number(e.target.value))}/></label>)}</div>
  {source&&<div role="group" aria-label={u.adjustCrop}>{(['zoom','x','y'] as const).filter(k=>k==='zoom'||s.zoom>1).map(k=><label className="slide" key={k}>{u[k]} <output>{s[k]}{k==='zoom'?'×':'%'}</output><input disabled={phase==="reading"} type="range" aria-label={u[k]} min={k==='zoom'?1:0} max={k==='zoom'?4:100} step={k==='zoom'?0.1:1} value={s[k]} onChange={e=>change(k,Number(e.target.value))}/></label>)}</div>}
 {source&&<button className="primary" data-jtbd-action data-tool-primary disabled={busy||pdf} aria-disabled={!valid||busy||pdf} onClick={()=>build(source,s,false)}>{phase==='working'?u.working:u.makePattern}</button>}
 {phase==='working'?<div className="progress"><progress max="100" value={progress} aria-label={u.working}/><span>{progress<22?u.sampling:progress<80?u.matching:u.cleaning}</span> <button className="quiet" onClick={stop}>{u.cancel}</button></div>:<small>{source&&source.image.naturalWidth/s.zoom<s.width*s.count?u.lowRes:u.localHint}</small>}
 {msg&&<p className="status" role="status">{msg}</p>}
 {saved&&!proof&&!busy&&<button className="quiet" onClick={()=>editDraft('get')}>{u.restoreDraft}</button>}
 </div></div>
 {source&&pattern&&!current&&!busy&&<div className="answer">
   <section className="proof">
     <p role="status">{valid?u.rebuildHint:u.badSettings}</p>
     <button disabled={!valid} onClick={()=>build(source,s,true)}>{u.rebuildDownload}</button>
   </section>
 </div>}
 {proof&&<div className="answer" data-tool-output>
   <ProofView proof={proof} u={u} pdf={pdf} pdfMessage={pdfMessage} download={()=>pdf?stop():download(proof)}
     set={edited=>{interrupt();setPattern({proof:edited,settings:s})}}/>
   <div className="draft-actions">
     <button className="quiet" disabled={pdf} onClick={()=>editDraft('put')}>{u.saveDraft}</button>
     {saved&&<>
       <button className="quiet" disabled={pdf} onClick={()=>editDraft('get')}>{u.restoreDraft}</button>
       <button className="quiet" disabled={pdf} onClick={()=>editDraft('delete')}>{u.deleteDraft}</button>
     </>}
     <a href="/pricing/">{u.library}</a>
   </div>
 </div>}
 </section>
}
