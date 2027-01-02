// No payment or voice requests during gameplay. Only prepare on an explicit tap.
const Premium = (() => {
  const storage='deceivers-pass-v1';
  let code='', ready=new Map(), busy=false, enabled=true, verifiedSetup=null;
  try { code=localStorage.getItem(storage)||''; enabled=localStorage.getItem(storage+'-names')!=='off'; } catch {}
  const button=(id,label,primary=false)=>'<button type="button" class="btn btn-block '+(primary?'btn-primary':'btn-ghost')+'" data-action="'+id+'" style="margin-top:10px">'+label+'</button>';
  const entry=()=>button('premium', code?'Premium · Prepare player names':'Explore Premium');
  const status=msg=>{const el=document.getElementById('premium-status');if(el) el.textContent=msg;};
  const foot='<p class="small-note" id="premium-status" role="status"></p>'+button('premium-close','Back to game');
  async function call(action,data={}) {
    const res=await fetch('/api/premium',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,...data}),signal:AbortSignal.timeout(20000)});
    if(!res.ok) throw Error(res.status===429?'Line allowance or service limit reached.':'Service unavailable or purchase unverified.');
    return action==='line'?res.arrayBuffer():res.json();
  }
  function save(pass){
    if(code!==pass.code) { ready.clear(); verifiedSetup=null; }
    code=pass.code;
    try {localStorage.setItem(storage,code);}catch{}
    refresh();
    // Restoring or claiming a pass while setup is open must immediately
    // expose gameplay activation, even if the host closes the modal.
    if (state.phase===PHASES.SETUP) render();
  }
  function refresh(){
    const el=document.querySelector('[data-action="premium"]');
    if(el) el.textContent=code?'Premium · Prepare player names':'Explore Premium';
  }
  const hood='<div class="panel" style="margin-top:12px"><div class="panel-title">Robin Hood</div>'+
    '<p>Reverse the series scores once between games. First trades points with last, second with second-last, and so on. No voice credits needed.</p></div>';
  const planned = '<div class="panel" style="margin-top:12px"><div class="panel-title">Plunder the Pot</div>'+
    '<p>Attempt to steal 20% of the prize pot. One chance in four of detection. No automatic banishment.</p>'+
    '<p class="small-note">Premium only. Includes expanded timed team challenges. Enable Premium gameplay in setup after verifying your purchase.</p></div>';
  function offer(){
    UI.showModal('Deceivers Premium','<div class="panel"><div class="panel-title">Free</div><p>Unlimited games and all six narrators. No interruptions.</p></div>'+
      '<div class="panel" style="margin-top:12px"><div class="panel-title">Personalised handovers</div><p>“Alex, you’re up next.” Your chosen narrator reads each player’s name.</p>'+
      '<strong>£4.99 once · 120 new lines</strong><p class="small-note">Two lines per name and narrator. Replay saved lines on this device for free. Clearing browser data removes recordings. The original Mancaveman voice is excluded.</p><div id="buy-slot"></div></div>'+
      hood+planned+button('premium-recover','Restore purchase')+foot);
    status('Checking availability…');
    call('status').then(r=>{
      const slot=document.getElementById('buy-slot');
      if(!slot) return;
      if(!r.available) throw Error();
      slot.innerHTML=button('premium-buy',r.test?'Test checkout · No payment':'Unlock for £4.99',true);
      status('');
    }).catch(()=>{if(document.getElementById('buy-slot'))status('Purchases are currently unavailable. You can still play free.');});
  }
  async function open(){
    if(busy) return;
    if(!code) return offer();
    UI.showModal('Personalised handovers','<p>Checking your purchase…</p>'+foot);
    try {
      const pass=await call('restore',{code});
      if(document.getElementById('modalOverlay').classList.contains('hidden') || !document.getElementById('premium-status')) return;
      const host=NarratorHosts.find(state.settings.narratorHost);
      const setup=state.phase===PHASES.SETUP;
      UI.showModal('Personalised handovers','<div class="panel-title">'+(120-pass.used)+' new lines left</div>'+
        '<p>Save this private restore code. Anyone with it can use your allowance.</p><code style="overflow-wrap:anywhere;user-select:all">'+escapeHtml(code)+'</code>'+
        (setup && host?'<p>Prepare two lines per human player with '+escapeHtml(host.label)+'. Only missing lines use your allowance. Use nicknames if preferred.</p>'+
        '<p class="small-note">With everyone’s permission, send their names to ElevenLabs. Audio is saved in this browser. No roles or votes are sent.</p>'+
        button('premium-prepare','Agree & prepare names',true):'<p>In New Game, enter names and choose one of the six narrators to prepare handovers.</p>')+
        button('premium-toggle',enabled?'Use standard handovers':'Enable prepared lines')+hood+planned+button('premium-recover','Restore another purchase')+foot);
    } catch {offer();status('Could not verify this purchase. Try restoring your code.');}
  }
  async function restore(receipt){
    try{
      const pass=receipt?await call('claim',{receipt}):await call('restore',{code:document.getElementById('pass-code').value.trim()});
      save(pass);
      if(receipt) history.replaceState(null,'',location.pathname+location.search);
      await open();
    }catch{status('Unable to verify. Check the code, or reload your payment return link to retry.');}
  }
  const key=(h,n)=>h+'|'+n.trim().normalize('NFC');
  async function cacheUrl(pass,id,variant) {
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode([pass,id,variant].join('|')));
    return location.origin+'/__voices/'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  }
  function remember(id,variant,buffer) {
    if(!ready.has(id)) ready.set(id,[]);
    ready.get(id)[variant]=buffer;
  }
  // Recover previously prepared names from device storage only. Never call
  // a purchase or generation endpoint from a saved or in-progress game.
  async function restoreCached(host,players) {
    if(!code || !enabled || !NarratorHosts.find(host)) return;
    const pass=code;
    try {
      const cache=await caches.open('deceivers-personal-v1');
      for(const player of players) {
        if(player.isComputer || !player.name || !enabled || code!==pass) continue;
        const id=key(host,player.name);
        for(const variant of [0,1]) {
          if(ready.get(id)?.[variant]) continue;
          const url=await cacheUrl(pass,id,variant);
          const hit=await cache.match(url);
          if(!hit) continue;
          try {
            const buffer=await Sound.decodePersonal(await hit.arrayBuffer());
            if(code===pass && enabled) remember(id,variant,buffer);
          } catch { if(cache.delete) await cache.delete(url); }
        }
      }
    } catch { /* standard handovers remain available */ }
  }
  async function prepare(){
    if(!code || busy || state.phase!==PHASES.SETUP) return;
    const host=state.settings.narratorHost, pass=code, selectedState=state;
    const stillPreparing=()=>state===selectedState && state.phase===PHASES.SETUP && state.settings.narratorHost===host && code===pass;
    const names=[...new Set(setupNames.filter((_,i)=>!setupIsComputer[i]).map(n=>n.trim().normalize('NFC')))];
    if(!NarratorHosts.find(host)||!names.length||names.some(n=>!/^\p{L}[\p{L}\p{M} ’'-]{0,17}$/u.test(n)))
      return status('Choose a cast narrator and enter a short first name for each human player.');
    busy=true;
    status('Checking saved recordings…');
    let count=0;
    try {
      const cache=await caches.open('deceivers-personal-v1');
      const jobs=[];
      for(const name of names) for(const variant of [0,1]){
        const id=key(host,name);
        const url=await cacheUrl(pass,id,variant);
        jobs.push({id,name,variant,url,existing:await cache.match(url)});
      }
      const missing=jobs.filter(j=>!j.existing).length;
      if(!stillPreparing()) return;
      if(missing && missing>120-(await call('restore',{code:pass})).used) throw Error('Too few lines left for these names. You can continue with standard narration.');
      for (const {id,name,variant,url,existing} of jobs) {
        if(!stillPreparing()||!document.getElementById('premium-status')||document.getElementById('modalOverlay').classList.contains('hidden')) break;
        status('Preparing '+(count+1)+' of '+jobs.length+'…');
        const bytes=existing?await existing.arrayBuffer():await call('line',{code:pass,host,name,variant});
        let buffer;
        try { buffer=await Sound.decodePersonal(bytes); }
        catch(e) { if(existing && cache.delete) await cache.delete(url); throw e; }
        if(!existing) await cache.put(url,new Response(bytes.slice(0)));
        if(!stillPreparing()) break;
        remember(id,variant,buffer);
        count++;
      }
      if(stillPreparing()) { enabled=true; try {localStorage.setItem(storage+'-names','on');} catch {} }
      status(count+' lines ready. Return to setup to play.');
    }catch(e){status(e.message+' Standard narration remains available.');}
    finally{busy=false;}
  }
  function pick(host,name){
    if(!enabled) return null;
    const pair=ready.get(key(host,name));
    if(!pair?.[0] || !pair?.[1]) return null;
    pair.next=1-(pair.next??1);
    return pair[pair.next];
  }
  let pending=null;
  function gameplayVerified(s) { return !!code && verifiedSetup?.state===s && verifiedSetup.code===code; }
  function gameplayEntry(s) {
    if (!code) return '';
    return gameplayVerified(s) ? '<p class="small-note" role="status">Premium gameplay enabled for this series.</p>' :
      button('premium-enable-gameplay','Enable Premium gameplay');
  }
  const actions={
    'premium-enable-gameplay':async btn=>{
      if(!code || state.phase!==PHASES.SETUP || btn.disabled)return;
      const selectedState=state, selectedCode=code;
      btn.disabled=true;
      btn.textContent='Verifying purchase…';
      try {
        const pass=await call('restore',{code:selectedCode});
        if(state!==selectedState || code!==selectedCode || state.phase!==PHASES.SETUP)return;
        if(pass.code!==selectedCode)throw Error();
        verifiedSetup={state:selectedState,code:selectedCode};
        render();
      } catch {
        if(btn.isConnected){btn.disabled=false;btn.textContent='Verification unavailable · Retry';}
      }
    },

    'robin-hood':()=>{
      pending=null;
      const rows=robinHoodPreview(state);
      if(!code || !rows.length) return;
      pending={series:state,game:state.seriesGame};
      UI.showModal('Robin Hood','<p>Swap cumulative scores once this series? Ties follow seating order. This game’s result stays the same.</p>'+
        rows.map(row=>'<div class="role-reveal-row"><span style="flex:1">'+escapeHtml(row.name)+'</span><strong>'+row.before+' → '+row.after+'</strong></div>').join('')+
        button('hood-confirm','Swap scores',true)+button('premium-close','Keep scores')+'<p class="small-note" id="premium-status" role="status"></p>');
    },
    'hood-confirm':async btn=>{
      const check=pending;
      if(!check || btn.disabled) return;
      btn.disabled=true;
      try {
        const pass=await call('restore',{code});
        if(!btn.isConnected || document.getElementById('modalOverlay').classList.contains('hidden') ||
            check!==pending || check.series!==state || check.game!==state.seriesGame) return;
        if(!pass.code || !playRobinHood(state,pass.code===code)) throw Error();
        pending=null;
        persist();
        UI.hideModal();
        UI.renderResults(state);
      } catch {btn.disabled=false;status('Could not verify Premium. Scores unchanged.');}
    },
    premium:open,
    'premium-toggle':()=>{enabled=!enabled;try {localStorage.setItem(storage+'-names',enabled?'on':'off');}catch{};UI.hideModal();},
    'premium-close':()=>UI.hideModal(),
    'premium-recover':()=>!busy && UI.showModal('Restore Premium','<label>Private restore code<span class="spray-input-frame"><input id="pass-code" class="name-input-premium" style="width:100%;padding:12px;font-size:16px" autocomplete="off"></span></label>'+button('premium-restore','Restore',true)+foot),
    'premium-restore':()=>restore(),
    'premium-prepare':prepare,
    'premium-buy':async btn=>{
      btn.disabled=true;
      try{
        sessionStorage.setItem('deceivers-setup',JSON.stringify({setupNames,setupIsComputer,seriesLength,setupDeceiverKnowledge,challenges:state.settings.teamChallenges===true,host:state.settings.narratorHost}));
        const {url}=await call('checkout');
        if(new URL(url).origin!=='https://checkout.stripe.com') throw Error();
        location.assign(url);
      }catch{btn.disabled=false;status('Checkout unavailable. No payment was taken.');}
    }
  };
  function returned(){
    if(!/^#(paid=cs_|cancelled)/.test(location.hash))return;
    try{
      const draft=JSON.parse(sessionStorage.getItem('deceivers-setup'));
      if(draft){
        ({setupNames,setupIsComputer,seriesLength,setupDeceiverKnowledge}=draft);
        state.settings.narratorHost=draft.host;state.settings.teamChallenges=draft.challenges===true;Sound.setNarratorHost(draft.host);
        state.phase=PHASES.SETUP;render();sessionStorage.removeItem('deceivers-setup');
      }
    }catch{}
    if(location.hash==='#cancelled'){history.replaceState(null,'',location.pathname+location.search);return;}
    UI.showModal('Premium','<p>Verifying purchase…</p>'+foot);
    restore(location.hash.slice(6));
  }
  function has(host,name){
    const pair=ready.get(key(host,name));
    return !!(enabled && pair?.[0] && pair?.[1]);
  }
  function seriesButton(s){
    if(!code) return '';
    if(s.robinHoodUsed) return '<p class="small-note">Robin Hood played after game '+s.robinHoodUsed+'.</p>';
    return robinHoodPreview(s).length ? button('robin-hood','Robin Hood · Preview swap') : '';
  }
  return {entry,actions,pick,has,restoreCached,returned,seriesButton,gameplayVerified,gameplayEntry};
})();
