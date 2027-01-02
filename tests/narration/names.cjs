const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm');
const {DatabaseSync}=require('node:sqlite');
const {onRequestPost}=require('../../functions/api/premium.js');
const origin='https://game.example';
const receipt='cs_test_1234';
function setup(){
  const sql=new DatabaseSync(':memory:');
  sql.exec(fs.readFileSync('docs/premium.sql','utf8'));
  sql.exec('UPDATE voice_budget SET remaining=10');
  const DB={prepare(q){return{bind(...a){return{first:()=>sql.prepare(q).get(...a),run:()=>({meta:sql.prepare(q).run(...a)})}},first:()=>sql.prepare(q).get()}}};
  const env={DB,MODE:'test',STRIPE_SECRET:'sk_test_fake',GAME_URL:origin+'/',TEST_AUDIO:{get:async()=>new Uint8Array([1,2])},
    VOICES:JSON.stringify(Object.fromEntries(['victor','lily','timothy','cate','kay','penelope'].map(h=>[h,'1234567890'])))};
  const charge={paid:true,amount_refunded:0};
  const session={id:receipt,livemode:false,mode:'payment',metadata:{product:'deceivers120'},payment_status:'paid',currency:'gbp',amount_total:499,payment_intent:{latest_charge:charge}};
  const post=(action,data={})=>onRequestPost({env,request:new Request(origin+'/api/premium',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action,...data})})});
  global.fetch=async(url,init)=>{
    assert.ok(url.startsWith('https://api.stripe.com/'));
    if(init.method==='POST') {assert.equal(init.body.get('line_items[0][price_data][unit_amount]'),'499');return Response.json({url:'https://checkout.stripe.com/test'});}
    return Response.json(session);
  };
  return {post,env,sql,charge,session};
}
test('unconfigured service stays closed, client cannot alter price',async()=>{
  const {post,env}=setup();
  assert.equal((await post('checkout',{price:0})).status,200);
  env.MODE='live';assert.equal((await post('checkout')).status,503);
});
test('unpaid, forged and refunded purchases cannot generate audio',async()=>{
  const {post,session,charge}=setup();
  assert.equal((await post('line',{code:crypto.randomUUID()})).status,403);
  session.payment_status='unpaid';assert.equal((await post('claim',{receipt})).status,403);
  session.payment_status='paid';const {code}=await (await post('claim',{receipt})).json();
  charge.amount_refunded=499;assert.equal((await post('restore',{code})).status,403);
});
test('one allowance per purchase, invalid inputs rejected, both budgets enforced',async()=>{
  const {post,sql}=setup();
  const {code}=await (await post('claim',{receipt})).json();
  const data={code,host:'cate',name:'Ana',variant:1};
  assert.equal((await post('line',{...data,name:'<script>'})).status,400);
  assert.equal((await post('line',data)).status,200);
  assert.deepEqual(await (await post('claim',{receipt})).json(),{code,used:1});
  sql.exec('UPDATE voice_budget SET remaining=0');
  assert.equal((await post('line',data)).status,429);
  sql.exec('UPDATE voice_budget SET remaining=2;UPDATE passes SET used=120');
  assert.equal((await post('line',data)).status,429);
  assert.deepEqual(await (await post('restore',{code})).json(),{code,used:120});
});
test('failed audio restores purchased line',async()=>{
  const {post,env}=setup();delete env.TEST_AUDIO;
  const {code}=await (await post('claim',{receipt})).json();
  assert.equal((await post('line',{code,host:'cate',name:'Ana',variant:1})).status,502);
  assert.equal((await (await post('restore',{code})).json()).used,0);
});
test('free is offline, prepared lines alternate and are cached by narrator, bots excluded',async()=>{
  const cache=new Map(),calls=[];
  const p=vm.runInNewContext(fs.readFileSync('js/premium.js','utf8')+';Premium',{
    crypto,TextEncoder,Response,AbortSignal,location:{origin},localStorage:{getItem:()=> 'demo'},
    document:{getElementById:()=>({classList:{contains:()=>false}})},caches:{open:async()=>({match:k=>cache.get(k)?.clone(),put:(k,r)=>cache.set(k,r)})},
    state:{phase:'setup',settings:{narratorHost:'cate'}},PHASES:{SETUP:'setup'},NarratorHosts:{find:()=>true},
    Sound:{decodePersonal:async bytes=>new Uint8Array(bytes)[0]},setupNames:['Ada','Bot'],setupIsComputer:[false,true],
    fetch:async(url,o)=>{const b=JSON.parse(o.body);calls.push(b);return b.action==='restore'?Response.json({used:0}):new Response(new Uint8Array([b.variant+1]));}
  });
  assert.equal(p.has('cate','Ada'),false);assert.equal(calls.length,0);
  await p.actions['premium-prepare']();await p.actions['premium-prepare']();
  assert.equal(calls.filter(x=>x.action==='line').length,2);
  assert.equal(p.has('cate','Bot'),false);assert.equal(p.has('victor','Ada'),false);
  assert.deepEqual([p.pick('cate','Ada'),p.pick('cate','Ada')],[1,2]);
});
test('audio engine plays one prepared handover, skips it on mute and ignores role data',async()=>{
  const played=[],lookups=[];
  class AudioContext {
    state='running';
    createBufferSource(){return {connect(){return this;},start(){played.push(this.buffer);this.onended();}};}
    createGain(){return {gain:{},connect(){return this;}};}
  }
  const context=vm.createContext({
    window:{AudioContext,addEventListener(){}},document:{addEventListener(){}},setTimeout,clearTimeout,
    fetch:async()=>({ok:false,status:404}),
    Premium:{pick(...args){lookups.push(args);return {duration:1,personal:true};}}
  });
  for(const f of ['narration','narrator-hosts','sound']) vm.runInContext(fs.readFileSync('js/'+f+'.js','utf8'),context);
  const sound=vm.runInContext('Sound',context);
  sound.setNarrationLevel('full');sound.setEnabled(true);sound.setNarratorHost('cate');
  const run=()=>new Promise(resolve=>sound.narrate(['handoff'],resolve,{publicName:'Ada',role:'secret'}));
  await run();sound.setEnabled(false);await run();
  assert.deepEqual(lookups,[['cate','Ada']]);assert.equal(played.length,1);assert.ok(played[0].personal);
});

test('Plunder is advertised as Premium and enabled only after verification',async()=>{
  let modal='';
  const p=vm.runInNewContext(fs.readFileSync('js/premium.js','utf8')+';Premium',{
    UI:{showModal:(_,body)=>{modal=body;}},document:{getElementById:()=>null},
    AbortSignal,fetch:async()=>Response.json({available:false})
  });
  await p.actions.premium();
  assert.match(modal,/Plunder the Pot/);
  assert.match(modal,/Premium only.*verifying your purchase/);
  assert.ok(!p.gameplayVerified({}));
});
test('restoring an exhausted pass in setup immediately reveals gameplay activation',async()=>{
  let renders=0;
  const code='c0be83d0-13c4-48b3-a0db-585372672046';
  const s={phase:'setup',settings:{narratorHost:'cate'}};
  const p=vm.runInNewContext(fs.readFileSync('js/premium.js','utf8')+';Premium',{
    UI:{showModal(){}},state:s,PHASES:{SETUP:'setup'},NarratorHosts:{find:()=>({label:'Cate'})},
    document:{getElementById:()=>({value:code,classList:{contains:()=>false}}),querySelector:()=>null},
    localStorage:{getItem:()=>'',setItem(){}},AbortSignal,escapeHtml:x=>x,
    render:()=>{renders++},fetch:async()=>Response.json({code,used:120})
  });
  assert.equal(p.gameplayEntry(s),'');
  await p.actions['premium-restore']();
  assert.equal(renders,1);
  assert.match(p.gameplayEntry(s),/Enable Premium gameplay/);
  const btn={disabled:false,textContent:'',isConnected:true};
  await p.actions['premium-enable-gameplay'](btn);
  assert.equal(p.gameplayVerified(s),true);
  assert.equal(renders,2);
});

test('saved-game personalised handovers restore from local cache without any provider calls',async()=>{
  const cache=new Map(),storage=new Map([['deceivers-pass-v1','demo']]),calls=[];
  function runtime(){
    return vm.runInNewContext(fs.readFileSync('js/premium.js','utf8')+';Premium',{
      crypto,TextEncoder,Response,AbortSignal,location:{origin},
      localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
      document:{getElementById:()=>({classList:{contains:()=>false}})},UI:{hideModal(){}},
      caches:{open:async()=>({match:k=>cache.get(k)?.clone(),put:(k,r)=>cache.set(k,r),delete:k=>cache.delete(k)})},
      state:{phase:'setup',settings:{narratorHost:'cate'}},PHASES:{SETUP:'setup'},NarratorHosts:{find:()=>true},
      Sound:{decodePersonal:async bytes=>new Uint8Array(bytes)[0]},setupNames:['Ada','Bot'],setupIsComputer:[false,true],
      fetch:async(url,o)=>{const b=JSON.parse(o.body);calls.push(b);return b.action==='restore'?Response.json({used:0}):new Response(new Uint8Array([b.variant+1]));}
    });
  }
  let p=runtime();await p.actions['premium-prepare']();assert.equal(calls.filter(x=>x.action==='line').length,2);
  calls.length=0;p=runtime();
  await p.restoreCached('cate',[{name:'Ada'},{name:'Bot',isComputer:true}]);
  assert.equal(p.has('cate','Ada'),true);
  assert.deepEqual([p.pick('cate','Ada'),p.pick('cate','Ada')],[1,2]);
  assert.equal(p.has('cate','Bot'),false);assert.equal(calls.length,0);
  p.actions['premium-toggle']();assert.equal(p.pick('cate','Ada'),null);
  p=runtime();await p.restoreCached('cate',[{name:'Ada'}]);assert.equal(p.has('cate','Ada'),false);
  assert.equal(calls.length,0);
});
