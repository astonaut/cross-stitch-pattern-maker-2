import {receiveEvent} from './events.mjs';
import {billing} from './billing.mjs';
import {auth,session} from './account.mjs';
import {planInfo,library} from './library.mjs';
const reply=(data,status=200,headers={})=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Strict-Transport-Security':'max-age=31536000; includeSubDomains',...headers}});
const fail=(error,status)=>reply({error},status);
async function contact(req,db,preview){
  if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return fail('unsupported_media_type',415);
  const reader=req.body?.getReader(); if(!reader)return fail('invalid_message',400);
  let count=0,text='';const dec=new TextDecoder();
  for(;;){const {done,value}=await reader.read();if(done)break;count+=value.length;if(count>24576){await reader.cancel();return fail('payload_too_large',413)}text+=dec.decode(value,{stream:true})}text+=dec.decode();
  let body;try{body=JSON.parse(text)}catch{return fail('invalid_message',400)}
  if(!body||typeof body.email!=='string'||typeof body.message!=='string'||Object.keys(body).some(k=>!['email','message','name'].includes(k)))return fail('invalid_message',400);
  const email=body.email.trim(),message=body.message.trim(),name=typeof body.name==='string'?body.name.trim():'';
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!message||message.length>4000||name.length>120)return fail('invalid_message',400);
  const key=req.headers.get('Idempotency-Key')||crypto.randomUUID();if(!/^[A-Za-z0-9_-]{1,128}$/.test(key))return fail('invalid_key',400);
  const payload=JSON.stringify({name,email,message}),prior=await db.prepare('SELECT payload FROM shipsite_contact_messages WHERE submission_key=?').bind(key).first();
  if(prior)return prior.payload===payload?reply({received:true}):fail('submission_conflict',409);
  const hour=Math.floor(Date.now()/3600000),ip=(preview&&req.headers.get('x-shipsite-qa-visit'))||req.headers.get('CF-Connecting-IP')||'unknown';
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`${hour}:${ip}`));const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  const hit=await db.prepare("INSERT INTO rate_windows VALUES ('support',?,?,1,?) ON CONFLICT(scope,subject_hash,window_start) DO UPDATE SET n=n+1 WHERE n<5 RETURNING n").bind(hash,hour,(hour+1)*3600000).first();if(!hit)return fail('rate_limited',429);
  await db.prepare("INSERT INTO shipsite_contact_messages(id,path,payload,created_at,submission_key) VALUES(?, '/contact/', ?, ?, ?) ON CONFLICT(submission_key) DO NOTHING").bind('msg_'+crypto.randomUUID().replaceAll('-','').slice(-16),payload,new Date().toISOString(),key).run();
  const stored=await db.prepare('SELECT payload FROM shipsite_contact_messages WHERE submission_key=?').bind(key).first();return stored?.payload===payload?reply({received:true}):fail('submission_conflict',409);
}
export async function serveApi(request,env,path){
  const method=request.method,origin=request.headers.get('Origin');if(!['GET','HEAD'].includes(method)&&origin&&origin!==new URL(request.url).origin)return fail('invalid_origin',403);
  try{
    if(path==='/api/_site/events')return await receiveEvent(request,env.DB,reply,fail);
    if(path==='/api/_site/contact'&&method==='POST')return await contact(request,env.DB,env.SHIPSITE_ENVIRONMENT==='preview');
    if ((path==='/api/auth/logout'&&method==='POST')||(/^\/api\/auth\/google\/(start|callback)$/.test(path)&&method==='GET'))return await auth(request,env,path,reply,fail);
    if(/^\/api\/pay\/(checkout|return|webhook|portal|billing|cancel)$/.test(path))return await billing(request,env,path,path.endsWith('/webhook')?null:await session(request,env.DB),reply,fail);
    const account=await session(request,env.DB);
    if(['/api/auth/me','/api/pay/plan'].includes(path)&&method==='GET')return reply(await planInfo(account,env.DB));
    if(/^\/api\/(projects|project-bundles)(\/|$)/.test(path))return await library(request,env,path,account,reply,fail);
    return fail('not_found',404);
  }catch{return fail('store_unavailable',503)}
}
export async function cleanExpired(db){await db.batch([db.prepare('DELETE FROM shipsite_events WHERE occurred_at < ?').bind(new Date(Date.now()-90*86400000).toISOString()),db.prepare('DELETE FROM rate_windows WHERE expires_at < ?').bind(Date.now()),db.prepare("DELETE FROM shipsite_contact_messages WHERE closed_at IS NOT NULL AND closed_at < ? AND legal_hold=0").bind(new Date(Date.now()-90*86400000).toISOString())])}
