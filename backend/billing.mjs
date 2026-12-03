import {billingEvent} from './events.mjs';
import Stripe from 'stripe';
import config from '../lib/site-config.json' with {type:'json'};
import tiers from '../lib/plan-tiers.json' with {type:'json'};
const products=tiers.filter(p=>['library','archive'].includes(p.annual_of||p.id));
const redirect=location=>new Response(null,{status:303,headers:{Location:location,'Cache-Control':'no-store'}});
export function selection(plan,cycle){return products.find(p=>(p.id===plan||p.annual_of===plan)&&p.billing_period===cycle)}
export function resume(q){if(q.get('action')==='portal')return '/api/pay/portal';const p=selection(q.get('tier'),q.get('cycle'));return p?`/api/pay/checkout?plan=${p.annual_of||p.id}&cycle=${p.billing_period}`:'/pricing/'}
function bindings(e){const prefix=e.SHIPSITE_ENVIRONMENT==='preview'?'PAYMENT_TEST_':'PAYMENT_';return key=>e[prefix+key]}
const priceKey=p=>'PRICE_'+p.id.replaceAll('-','_').toUpperCase();
export async function applyEvent(s,e,event){
  if (['refund.created','refund.updated'].includes(event.type)) {
    const refund=event.data.object;
    if(refund.status!=='succeeded'||refund.currency!=='usd'||!refund.charge)return;
    const charge=await s.charges.retrieve(refund.charge);
    if(!charge.customer)return;
    const plan=await e.DB.prepare('SELECT s.plan FROM stripe_subscriptions s JOIN billing_customers c ON c.owner=s.owner WHERE c.customer=? ORDER BY s.event_time DESC LIMIT 1').bind(charge.customer).first();
    if(plan)await billingEvent(e.DB,'refund',refund.id,{plan:plan.plan,amount_usd:refund.amount/100,test:!event.livemode});
    return;
  }
  if(!['checkout.session.completed','invoice.paid','invoice.payment_failed','customer.subscription.updated','customer.subscription.deleted'].includes(event.type))return;
  const o=event.data.object,id=event.type.startsWith('customer.subscription.')?o.id:o.subscription||o.parent?.subscription_details?.subscription;
  if(!id)return;
  // Reconcile the current provider record, never grant from browser parameters.
  const sub=await s.subscriptions.retrieve(id,{expand:['latest_invoice']});
  const customer=await e.DB.prepare('SELECT owner FROM billing_customers WHERE customer=?').bind(sub.customer).first();if(!customer)return;
  const line=sub.items.data[0],p=products.find(t=>bindings(e)(priceKey(t))===line?.price.id);if(!p||sub.items.data.length!==1)return;
  const end=line.current_period_end??sub.current_period_end;
  const until=['active','past_due'].includes(sub.status)&&sub.latest_invoice?.status==='paid'&&Number.isSafeInteger(end)?new Date(end*1000).toISOString():null;
  const owner=customer.owner;
  await e.DB.batch([e.DB.prepare('INSERT INTO stripe_subscriptions VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET plan=excluded.plan,paid_until=excluded.paid_until,event_time=excluded.event_time WHERE excluded.event_time>=event_time').bind(id,owner,p.id,until,event.created),e.DB.prepare(`UPDATE accounts SET (plan,paid_until)=(SELECT plan,paid_until FROM stripe_subscriptions WHERE owner=?1 AND paid_until IS NOT NULL ORDER BY paid_until DESC LIMIT 1),intro_used=MAX(intro_used,EXISTS(SELECT 1 FROM stripe_subscriptions WHERE owner=?1 AND paid_until IS NOT NULL)) WHERE id=?1`).bind(owner)]);
  if(event.type==='invoice.paid'&&until&&o.currency==='usd')
    await billingEvent(e.DB,'purchase',o.id,{plan:p.id,amount_usd:o.amount_paid/100,test:!event.livemode});
  if(event.type==='checkout.session.completed'&&o.payment_status==='paid'&&o.currency==='usd')
    await billingEvent(e.DB,'checkout_completed',o.id,{plan:p.id,amount_usd:o.amount_total/100,test:!event.livemode});
}
export async function billing(r,e,path,a,reply,fail){
  const url=new URL(r.url),q=url.searchParams,action=path.split('/').pop(),hook=action==='webhook';
  if(hook?r.method!=='POST':!['GET',...(action==='checkout'?['POST']:[])].includes(r.method))return fail('method_not_allowed',405);
  let p;
  if(action==='checkout'){
    let b=Object.fromEntries(q);if(r.method==='POST'){try{b=await r.json()}catch{return fail('invalid_selection',400)}}
    const cycle=b?.cycle??(typeof b?.plan==='string'&&b.plan.endsWith('-year')?'year':'month');
    p=selection(b?.plan,cycle);if(!p)return fail('invalid_selection',400);
    if(!config.publicSalesAllowed)return fail('sales_paused',409);
  }
  if(action==='return')return redirect('/pricing/');
  if(!hook&&!a){const params=action==='checkout'?new URLSearchParams({tier:p.annual_of||p.id,cycle:p.billing_period}):new URLSearchParams({action:'portal'});return redirect('/api/auth/google/start?'+params)}
  if(!e.PAYMENT_PROVIDER)return fail('payments_not_connected',503);
  if(e.PAYMENT_PROVIDER.toLowerCase()!=='stripe')return fail('unsupported_payment_provider',503);
  const get=bindings(e),key=get('SECRET_KEY');if(!key)return fail('payment_key_missing',503);
  const s=new Stripe(key,{httpClient:Stripe.createFetchHttpClient(),maxNetworkRetries:1});
  try{
    if(hook){const signing=e.STRIPE_WEBHOOK_SECRET||get('WEBHOOK_SECRET');if(!signing)return fail('webhook_not_configured',503);let event;try{event=await s.webhooks.constructEventAsync(await r.text(),r.headers.get('stripe-signature')||'',signing,300,Stripe.createSubtleCryptoProvider())}catch{return fail('invalid_signature',400)}
      if(event.livemode!==(e.SHIPSITE_ENVIRONMENT==='production'))return fail('invalid_mode',400);await applyEvent(s,e,event);return reply({received:true})}
    let row=await e.DB.prepare('SELECT customer FROM billing_customers WHERE owner=?').bind(a.id).first();
    if(action!=='checkout'){if(!row)return redirect('/pricing/');return redirect((await s.billingPortal.sessions.create({customer:row.customer,return_url:url.origin+'/pricing/'})).url)}
    const price=get(priceKey(p)),intro=p.intro_offer&&!a.intro_used;if(!price||intro&&!get('LIBRARY_YEAR_INTRO_COUPON'))return fail('price_not_configured',503);
    if(!row){const c=await s.customers.create({metadata:{account:a.id}},{idempotencyKey:'customer:'+a.id});await e.DB.prepare('INSERT OR IGNORE INTO billing_customers VALUES(?,?)').bind(a.id,c.id).run();row=await e.DB.prepare('SELECT customer FROM billing_customers WHERE owner=?').bind(a.id).first()}
    const checkout=await s.checkout.sessions.create({mode:'subscription',customer:row.customer,client_reference_id:a.id,line_items:[{price,quantity:1}],...(intro?{discounts:[{coupon:get('LIBRARY_YEAR_INTRO_COUPON')}]}:{}),subscription_data:{metadata:{account:a.id,plan:p.id}},success_url:url.origin+'/api/pay/return?session_id={CHECKOUT_SESSION_ID}',cancel_url:url.origin+'/pricing/'});await Promise.all(['checkout','checkout_start','checkout_started'].map(name=>billingEvent(e.DB,name,checkout.id,{plan:p.id,test:!checkout.livemode})));return redirect(checkout.url);
  }catch(err){if(err instanceof Stripe.errors.StripeError)return reply({error:'payment_provider_failed',upstream_status:err.statusCode??null},502);throw err}
}
