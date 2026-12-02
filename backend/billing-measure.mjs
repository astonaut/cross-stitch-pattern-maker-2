import {recordEvent} from './events.mjs';

export function paymentEvent(env,name,plan,key,extra={}) {
  return recordEvent(env.DB,name,'/pricing/',{plan:plan.id,cycle:plan.billing_period,
    ...(env.SHIPSITE_ENVIRONMENT==='preview'?{test:true}:{}),...extra},key);
}

// Use the paid invoice's actual price, not a customer's possibly newer plan.
export async function paymentFact(stripe,env,event,planForPrice) {
  const object=event.data.object;
  let invoice,refund=false;
  if(event.type==='invoice.paid'&&object.status==='paid'&&object.amount_paid>0)invoice=object;
  else if(['refund.created','refund.updated','charge.refund.updated'].includes(event.type)&&object.status==='succeeded'&&object.payment_intent){
    refund=true;
    const payments=await stripe.invoicePayments.list({payment:{type:'payment_intent',payment_intent:object.payment_intent},expand:['data.invoice'],limit:1});
    invoice=payments.data[0]?.invoice;
  } else return;
  if(invoice?.currency!=='usd'||(refund&&object.currency!=='usd'))return;
  const plans=new Set((invoice.lines?.data||[]).map(line=>planForPrice(line.pricing?.price_details?.price||line.price?.id)).filter(Boolean));
  if(plans.size!==1)return;
  const [plan]=plans;
  if(refund){await paymentEvent(env,'refund',plan,object.id,{amount_usd:object.amount/100});return;}
  const offer=plan.intro_offer&&invoice.billing_reason==='subscription_create'&&invoice.total_discount_amounts?.length>0&&invoice.amount_paid===Math.round(plan.intro_offer.price_usd*100);
  await paymentEvent(env,'purchase',plan,invoice.id,{where:'pricing',amount_usd:invoice.amount_paid/100,...(offer?{offer:'first_period_price'}:{})});
}
