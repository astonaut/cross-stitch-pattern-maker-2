export function eventRow(db,name,path,props={}){
 const id='evt_'+crypto.randomUUID().replaceAll('-','').slice(-16);
 return db.prepare('INSERT INTO shipsite_events(id,name,path,props,occurred_at,sid) VALUES(?,?,?,?,?,?)').bind(id,name,path,JSON.stringify(props),new Date().toISOString(),'');
}
export async function receiveEvent(req,db,reply,fail){
 if(req.method!=='POST')return fail('method_not_allowed',405);
 if(!/^application\/json\b/i.test(req.headers.get('content-type')||''))return fail('unsupported_media_type',415);
 if(Number(req.headers.get('content-length'))>4096)return fail('payload_too_large',413);
 const reader=req.body?.getReader();if(!reader)return fail('invalid_event',400);
 const decoder=new TextDecoder();let text='',size=0;for(;;){const {done,value}=await reader.read();if(done)break;if((size+=value.length)>4096){await reader.cancel();return fail('payload_too_large',413)}text+=decoder.decode(value,{stream:true})}
 let body;try{body=JSON.parse(text+decoder.decode())}catch{return fail('invalid_event',400)}
 if(!body||typeof body.name!=='string'||!(/^[a-z][a-z0-9_]{1,39}$/).test(body.name)||['purchase','refund'].includes(body.name)||typeof body.path!=='string'||!(/^\/(?:[a-z0-9-]+\/?)?$/).test(body.path)||body.path.length>100)return fail('invalid_event',400);
 const props={};if(body.name==='task_error'&&body.props?.reason==='conversion_failed')props.reason='conversion_failed';if(body.name==='page_view'&&body.props?.entrance===true)props.entrance=true;if(body.props?.format==='pdf')props.format='pdf';
 await eventRow(db,body.name,body.path,props).run();return reply({ok:true});
}
