const browserNames = new Set(['task_start','task_complete','export','input_readable','pricing_view','page_view','checkout','checkout_start','task_error','tool_job','price_view']);

export function eventInsert(db, name, path, props = {}, trusted = false, bytes = crypto.getRandomValues(new Uint8Array(8))) {
  const id = (trusted ? 'evs_' : 'evt_') + Array.from(bytes, n => n.toString(16).padStart(2,'0')).join('');
  return db.prepare('INSERT INTO shipsite_events (id,name,path,props,occurred_at) VALUES (?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(id,name,path,JSON.stringify(props),new Date().toISOString());
}

export async function collectEvent(request, db, reply, fail) {
  if (request.method !== 'POST') return fail('method_not_allowed',405);
  const reader = request.body?.getReader();
  if (!reader) return fail('invalid_event',400);
  let text = '', length = 0;
  const decoder = new TextDecoder();
  for (;;) {
    const {done,value} = await reader.read();
    if (done) break;
    if ((length += value.length) > 4096) { await reader.cancel(); return fail('event_too_large',413); }
    text += decoder.decode(value,{stream:true});
  }
  let e;
  try { e = JSON.parse(text + decoder.decode()); } catch { return fail('invalid_event',400); }
  if (!browserNames.has(e?.name) || typeof e.path !== 'string' || !/^\/(?!\/)[a-z0-9/_-]{0,240}$/i.test(e.path)) return fail('invalid_event',400);
  // Only coarse instrumentation fields; never store arbitrary user input.
  const props = {};
  if(e.name==='page_view' && e.props?.entrance===true) props.entrance=true;
  for (const key of ['format','tool','stage','reason']) {
    const v=e.props?.[key];
    if (typeof v === 'string' && /^[a-z0-9_-]{1,40}$/i.test(v)) props[key]=v;
  }
  await eventInsert(db,e.name,e.path,props).run();
  return reply({ok:true});
}

// A retry of the same provider transaction must not increase revenue twice.
export async function billingEvent(db,name,transaction,props) {
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(name+':'+transaction));
  await eventInsert(db,name,'/pricing/',props,true,new Uint8Array(hash,0,8)).run();
}
