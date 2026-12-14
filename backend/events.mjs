const routes = new Set(['/', '/pricing/', '/about/', '/privacy/', '/terms/', '/contact/', '/404/']);
const browserEvents = new Set(['page_view','task_start','input_readable','task_complete','task_error','export','pricing_view','checkout','tool_job']);
const options = {
  entry: ['photo','example'], format: ['pdf'], cycle: ['month','year'], where: ['pricing'],
  plan: ['library','archive','library-year','archive-year'], reason: ['unreadable_image','render_failed'],
  outcome: ['ok','error'], next: ['play','download','adjust','retry','another','leave'], lane: ['device'], fmt: ['jpg','png','webp','other']
};
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
const hash = text => crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));

// Browser counts use random ids. Verified payment facts use a repeatable id per
// fact and provider object, so concurrent deliveries cannot count an order twice.
export async function recordEvent(db,name,path,props,providerKey) {
  const id = providerKey ? (['purchase','refund','checkout_completed','checkout_started'].includes(name)?'evs_':'evt_')+hex(await hash(`${name}:${providerKey}`)).slice(0,16) : 'evt_'+hex(crypto.getRandomValues(new Uint8Array(8)));
  return db.prepare('INSERT INTO shipsite_events(id,name,path,props,occurred_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING')
    .bind(id,name,path,JSON.stringify(props),new Date().toISOString()).run();
}

export async function receiveEvent(req,env,reply,fail) {
  if (req.method !== 'POST') return fail('method_not_allowed',405);
  if (!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||'')) return fail('unsupported_media_type',415);
  const reader=req.body?.getReader(); if (!reader) return fail('invalid_event',400);
  let text='',size=0; const decoder=new TextDecoder();
  for (;;) { const {done,value}=await reader.read(); if(done) break;
    if ((size+=value.byteLength)>4096) {await reader.cancel();return fail('payload_too_large',413)}
    text+=decoder.decode(value,{stream:true});
  }
  let body; try {body=JSON.parse(text+decoder.decode())} catch {return fail('invalid_event',400)}
  if(!browserEvents.has(body?.name)||!routes.has(body.path)) return fail('invalid_event',400);
  const raw=body.props??{}; if(typeof raw!=='object'||Array.isArray(raw))return fail('invalid_props',400);
  const props={};
  for(const [k,v] of Object.entries(raw)) {
    if(Object.hasOwn(options,k)&&options[k].includes(v) || ['entrance','retry'].includes(k)&&typeof v==='boolean' ||
      k==='attempt_id'&&typeof v==='string'&&/^[a-f0-9]{16}$/.test(v) || k==='ms'&&Number.isSafeInteger(v)&&v>=0) props[k]=v;
  }
  const minute=Math.floor(Date.now()/60000);
  const visitor=(env.SHIPSITE_ENVIRONMENT==='preview'&&req.headers.get('x-shipsite-qa-visit'))||req.headers.get('cf-connecting-ip')||'unknown';
  const hit=await env.DB.prepare("INSERT INTO rate_windows VALUES('events',?,?,1,?) ON CONFLICT(scope,subject_hash,window_start) DO UPDATE SET n=n+1 WHERE n<120 RETURNING n")
    .bind(hex(await hash(`events:${minute}:${visitor}`)),minute,(minute+1)*60000).first();
  if(!hit)return fail('rate_limited',429);
  await recordEvent(env.DB,body.name,body.path,props);
  return reply({received:true});
}
