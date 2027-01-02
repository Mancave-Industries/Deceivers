// Cloudflare Pages. Never expose provider secrets to the browser.
const headers = {'Cache-Control':'private, no-store'};
const json = (data,status=200) => Response.json(data,{headers,status});
const hosts = ['victor','lily','timothy','cate','kay','penelope'];
const limit = 120;
async function stripe(env,path,form) {
  const response = await fetch('https://api.stripe.com/v1/'+path,{
    headers:{Authorization:'Bearer '+env.STRIPE_SECRET},
    method:form?'POST':'GET',body:form && new URLSearchParams(form),
    signal:AbortSignal.timeout(9000)
  });
  if (!response.ok) throw Error('Checkout unavailable');
  return response.json();
}
async function verified(env,id) {
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return false;
  const s = await stripe(env,'checkout/sessions/'+id+'?expand[]=payment_intent.latest_charge');
  const charge = s.payment_intent?.latest_charge;
  return s.id===id && s.livemode===(env.MODE==='live') && s.mode==='payment' &&
    s.metadata?.product==='deceivers120' && s.payment_status==='paid' &&
    s.currency==='gbp' && s.amount_total===499 && charge?.paid===true &&
    charge.amount_refunded===0 && !charge.disputed;
}
export async function onRequestPost({request,env}) {
  try {
    if (request.headers.get('Origin')!==new URL(request.url).origin ||
        !request.headers.get('Content-Type')?.startsWith('application/json')) return json({},403);
    const body = await request.text();
    if(body.length>1024) return json({},400);
    const {action,receipt,code,host,name,variant} = JSON.parse(body);
    const voices = JSON.parse(env.VOICES || '{}');
    const configured = !!(env.DB &&
      ((env.MODE==='test' && env.STRIPE_SECRET?.startsWith('sk_test_')) ||
       (env.MODE==='live' && env.STRIPE_SECRET?.startsWith('sk_live_') && env.ALLOW_LIVE==='yes')));
    if (!configured) return json({available:false},503);
    const db=env.DB;
    const budget = await db.prepare('SELECT remaining FROM voice_budget WHERE id=1').first();
    const available = budget?.remaining>0 && (env.MODE==='test' || !!env.ELEVEN_KEY) &&
      hosts.every(h=>/^[a-zA-Z0-9]{10,48}$/.test(voices[h]||''));
    if(action==='status') return json({available,test:env.MODE==='test'});
    if(action==='checkout'){
      if(!available) return json({},503);
      const back = new URL(env.GAME_URL);
      if(back.origin!==new URL(request.url).origin || back.protocol!=='https:') return json({},503);
      back.hash='';
      const session=await stripe(env,'checkout/sessions',{
        mode:'payment','metadata[product]':'deceivers120',
        'line_items[0][price_data][currency]':'gbp','line_items[0][price_data][unit_amount]':'499',
        'line_items[0][price_data][product_data][name]':'Deceivers Premium · Robin Hood and 120 personalised lines',
        'line_items[0][quantity]':'1',success_url:back.href+'#paid={CHECKOUT_SESSION_ID}',cancel_url:back.href+'#cancelled'
      });
      return json({url:session.url});
    }
    if(action==='claim'){
      if(!await verified(env,receipt)) return json({},403);
      await db.prepare('INSERT OR IGNORE INTO passes(id,recovery) VALUES(?,?)').bind(receipt,crypto.randomUUID()).run();
      return json(await db.prepare('SELECT recovery AS code,used FROM passes WHERE id=?').bind(receipt).first());
    }
    if(typeof code!=='string'||code.length!==36) return json({},403);
    const pass=await db.prepare('SELECT id,used FROM passes WHERE recovery=?').bind(code).first();
    if(!pass || !await verified(env,pass.id)) return json({},403);
    if(action==='restore') return json({code,used:pass.used});
    if(action!=='line'||!hosts.includes(host)||typeof name!=='string'||!/^\p{L}[\p{L}\p{M} ’'-]{0,17}$/u.test(name)||
       ![0,1].includes(variant)) return json({},400);
    if(!available || pass.used>=limit) return json({},429);
    const text=variant===0?'Pass the phone to '+name+'.':name+', you’re up next.';
    const reservation=await db.prepare('UPDATE passes SET used=used+1 WHERE id=? AND used<?').bind(pass.id,limit).run();
    if(!reservation.meta.changes) return json({},429);
    try {
      // Stripe test mode can never call a paid voice provider.
      if(env.MODE==='test' && !env.TEST_AUDIO) throw Error();
      const audio=env.MODE==='test'?await env.TEST_AUDIO.get('sample.mp3','arrayBuffer').then(bytes=>new Response(bytes,{headers:{'Content-Type':'audio/mpeg'}})):await fetch('https://api.elevenlabs.io/v1/text-to-speech/'+voices[host],{
        method:'POST',headers:{'xi-api-key':env.ELEVEN_KEY,'Content-Type':'application/json',Accept:'audio/mpeg'},
        body:JSON.stringify({text,model_id:env.VOICE_MODEL || 'eleven_multilingual_v2'}),
        signal:AbortSignal.timeout(12000)
      });
      if(!audio.ok || !audio.headers.get('content-type')?.startsWith('audio/')) throw Error();
      const bytes=await audio.arrayBuffer();
      if(!bytes.byteLength) throw Error();
      return new Response(bytes,{headers:{...headers,'Content-Type':'audio/mpeg'}});
    } catch {
      await db.prepare('UPDATE passes SET used=used-1 WHERE id=?').bind(pass.id).run();
      return json({},502);
    }
  } catch { return json({},503); }
}
