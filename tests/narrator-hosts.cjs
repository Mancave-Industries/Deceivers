const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
function runtime(failHost = false, options = {}) {
 const requests = [], events = [], previews = [], contexts = [], sources = [], effects = [];
 const handler = {};
 const noop = () => {};
 class Context {
  constructor() { this.state='running'; this.currentTime=0; this.destination={}; this.sampleRate=44100; contexts.push(this); }
  addEventListener(type, fn) { if(type==='statechange') this.onStateChange=fn; }
  resume() { this.state='running'; this.onStateChange?.(); return Promise.resolve(); }
  close() { this.state='closed'; return Promise.resolve(); }
  createBuffer() { return {}; }
  decodeAudioData(bytes, ok) { const b={duration:0.001}; ok(b); return Promise.resolve(b); }
  createGain() { return {gain:{value:1,cancelScheduledValues:noop,setValueAtTime:noop,linearRampToValueAtTime:noop,exponentialRampToValueAtTime:noop},connect(){return this;},disconnect:noop}; }
  createBufferSource() {
   const source={connect(){return this;},start(){this.started=true; if(!options.manualEnd) setTimeout(()=>this.onended?.(),0);},stop(){this.stopped=true;this.onended?.();}};
   sources.push(source);return source;
  }
  createOscillator() {
   const osc={type:'',frequency:{setValueAtTime:noop,exponentialRampToValueAtTime:noop,linearRampToValueAtTime:noop},connect(){return this;},start(){effects.push(osc);},stop:noop};
   return osc;
  }
 }
 class Audio { constructor(url){this.url=url;this.paused=false;previews.push(this);} pause(){this.paused=true;} removeAttribute(){} load(){} play(){return Promise.resolve();} }
 const audioSession = options.audioSession || {type:'ambient'};
 const storage = options.storage || new Map();
 const sandbox={window:{addEventListener:noop,AudioContext:Context},document:{hidden:false,addEventListener:(type,fn)=>{(handler[type]??=[]).push(fn);}},navigator:{audioSession},localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},Audio,setTimeout:options.timer||setTimeout,clearTimeout,console,
  fetch:async url=>{requests.push(url); if((failHost && url.includes('/hosts/')) || options.fail?.(url)) throw Error('missing host'); if(options.fetch) return options.fetch(url);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};}};
 vm.createContext(sandbox);
 for(const f of ['narrator-hosts','narration','sound']) vm.runInContext(fs.readFileSync(`js/${f}.js`,'utf8'),sandbox);
 const api=vm.runInContext('({Sound,NarratorHosts,NARRATION})',sandbox);
 api.Sound._onEvent((type,data)=>events.push({type,...data}));
 api.Sound.setEnabled(true); api.Sound.setNarrationLevel('full');
 return {...api,requests,events,previews,audioSession,contexts,sources,effects,hide:()=>{sandbox.document.hidden=true;handler.visibilitychange?.forEach(fn=>fn());},show:()=>{sandbox.document.hidden=false;handler.visibilitychange?.forEach(fn=>fn());}};
}
async function speak(r,pools){await new Promise(resolve=>r.Sound.narrate(pools,resolve,{gapMs:0}));}
test('six static portraits and six opening MP3s are complete, local and distinct',()=>{
 const r=runtime();assert.equal(r.NarratorHosts.hosts.length,6);
 for(const h of r.NarratorHosts.hosts){assert.ok(fs.existsSync(h.avatar));assert.ok(fs.existsSync(h.opening));assert.ok(!h.opening.includes('://'));}
 assert.equal(r.NarratorHosts.openingKey('../victor'),null);
});
test('all 174 reviewed public clips exist for each of the six hosts',()=>{
 const r=runtime();const reviewed=JSON.parse(fs.readFileSync('voice-production/reviewed_production_script.json','utf8'));
 const clips=reviewed.clips.filter(c=>c.recording_status==='public_pool_candidate');assert.equal(clips.length,174);
 for(const host of r.NarratorHosts.hosts)for(const clip of clips){
  const key='host:'+host.id+':'+clip.id;
  assert.equal(r.NarratorHosts.clipUrl(key),`assets/audio/hosts/${host.id}/${clip.event}/${clip.id}.mp3`);
  assert.ok(fs.existsSync(r.NarratorHosts.clipUrl(key)),key);
 }
 assert.equal(r.NarratorHosts.clipUrl('host:timothy:recruit_001'),null);
 assert.equal(r.NarratorHosts.clipUrl('host:../../etc:opening_002'),null);
});
test('each host plays its own approved opening and two rule explanations',async()=>{
 for(const host of ['victor','lily','timothy','cate','kay','penelope']){
  const r=runtime();r.Sound._setRandom(()=>0);r.Sound.setNarratorHost(host);await speak(r,['intro1','intro2','intro3']);
  assert.ok(r.requests.some(url=>url.startsWith(`assets/audio/hosts/${host}/opening/opening_`)),host);
  for(const clip of ['rules_intro_001','rules_intro_002'])assert.ok(r.requests.includes(`assets/audio/hosts/${host}/rules_intro/${clip}.mp3`));
  assert.ok(!r.requests.some(url=>/0[123]_[ABC]\.m4a/.test(url)),host);
 }
});
test('missing selected-host clip tries an approved alternative in the same voice',async()=>{
 const r=runtime(false,{fail:url=>url.endsWith('opening_001.mp3')});
 r.Sound._setRandom(()=>0);r.Sound.setNarratorHost('timothy');await speak(r,['intro1']);
 assert.ok(r.requests.some(x=>x.endsWith('opening_001.mp3')));
 assert.ok(r.requests.some(x=>x.endsWith('opening_002.mp3')));
 assert.deepEqual(r.events.filter(x=>x.type==='clip-start').map(e=>e.key),['host:timothy:opening_002']);
 assert.ok(r.requests.every(x=>!x.includes('/narration/')));
});
test('all selected-host clips missing: silence and completion, no voice substitution',async()=>{
 const r=runtime(true);r.Sound.setNarratorHost('timothy');await speak(r,['intro1','intro2']);
 assert.ok(r.requests.every(x=>!x.includes('/narration/')));
 assert.equal(r.events.filter(x=>x.type==='clip-start').length,0);
 assert.equal(r.events.filter(x=>x.type==='clip-failed').length,2);
});
test('public handoffs and night lines are host-specific but never request held/private lines',async()=>{
 for(const host of ['victor','lily','timothy','cate','kay','penelope']){
  const r=runtime();r.Sound._setRandom(()=>0);r.Sound.setNarratorHost(host);await speak(r,['handoff','nightFalls']);
  assert.ok(r.requests.some(x=>x.startsWith(`assets/audio/hosts/${host}/anonymous_handoff/`)));
  assert.ok(r.requests.some(x=>x.startsWith(`assets/audio/hosts/${host}/night_falls/`)));
  assert.ok(r.requests.every(x=>!/(recruit|private|role_reveal)/.test(x)));
  assert.equal(r.events.filter(e=>e.type==='narrate').map(e=>e.pools.join(',')).join('|'),'handoff,nightFalls');
 }
});
test('repeated public events avoid immediate clip repeats where alternatives exist',()=>{
 const r=runtime();for(const pool of ['handoff','nightFalls','murderFirst']){
  let last=null;for(let i=0;i<50;i++){const key=r.NarratorHosts.pickPoolKey('timothy',pool,()=>0);assert.notEqual(key,last);last=key;}
 }
});
test('starting a new preview stops the previous one and stop clears the current audio',()=>{
 const r=runtime();r.NarratorHosts.previewHost('timothy',()=>{});r.NarratorHosts.previewHost('cate',()=>{});
 assert.equal(r.previews[0].paused,true);r.NarratorHosts.stopPreview();assert.equal(r.previews[1].paused,true);
});

test('unlockAudio requests Safari playback session instead of silent ambient',async()=>{
 const r=runtime();
 assert.equal(r.audioSession.type,'ambient');
 const unlocked=await r.Sound.unlockAudio();
 assert.equal(unlocked,true);
 assert.equal(r.audioSession.type,'playback');
});

test('audio interrupted halfway through resumes for the next public cue',async()=>{
 const r=runtime();r.Sound.setNarratorHost('timothy');await speak(r,['intro1']);
 const context=r.contexts.at(-1);
 context.state='interrupted';context.onStateChange?.();
 assert.equal(r.Sound.getAudioStatus().interrupted,true);
 assert.equal(await r.Sound.unlockAudio(),true);
 assert.equal(r.Sound.getAudioStatus().contextState,'running');
 await speak(r,['handoff']);
 assert.ok(r.events.some(e=>e.type==='clip-start' && /host:timothy:anonymous_handoff_/.test(e.key)));
});

test('Restore Audio recreates a stale context without changing the host',async()=>{
 const r=runtime();r.Sound.setNarratorHost('lily');
 await speak(r,['intro1']);
 const first=r.contexts.at(-1);
 first.state='interrupted';first.onStateChange?.();
 assert.equal(await r.Sound.recoverAudio(),true);
 assert.equal(first.state,'closed');
 assert.notEqual(r.contexts.at(-1),first);
 assert.equal(r.Sound.getAudioStatus().host,'lily');
 await speak(r,['handoff']);
 assert.ok(r.events.some(e=>e.type==='clip-start' && /host:lily:anonymous_handoff_/.test(e.key)));
});

const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn){ for(let i=0;i<100;i++){if(fn())return;await wait(5);}assert.fail('expected playback event');}
test('all public pools and challenge result play in all six selected voices',async()=>{
 for(const host of ['victor','lily','timothy','cate','kay','penelope']){
  const r=runtime();r.Sound.setNarratorHost(host);
  const pools=[...Object.keys(r.NARRATION.POOLS),...Object.keys(r.NARRATION.AUXILIARY_POOLS)];
  await speak(r,pools);
  const starts=r.events.filter(e=>e.type==='clip-start');
  assert.equal(starts.length,pools.length,host);
  assert.deepEqual(starts.map(e=>e.pool),pools);
  assert.ok(starts.every(e=>e.key.startsWith('host:'+host+':')),host);
  assert.ok(r.requests.every(url=>url.includes('/hosts/'+host+'/')),host);
 }
});
test('rapid host switch stops the old source and completes its sequence exactly once',async()=>{
 const r=runtime(false,{manualEnd:true});r.Sound.setNarratorHost('victor');
 let finished=0;
 r.Sound.narrate(['intro1','intro2'],()=>finished++);
 await until(()=>r.events.some(e=>e.type==='clip-start'));
 const old=r.sources.at(-1);
 r.Sound.setNarratorHost('lily');r.Sound.narrate(['intro1']);
 await until(()=>r.events.some(e=>e.type==='clip-start' && e.key.startsWith('host:lily:')));
 assert.ok(old.stopped);assert.equal(finished,1);
 const playback=r.events.filter(e=>e.type==='clip-start'||e.type==='clip-end');
 assert.deepEqual(playback.map(e=>e.type),['clip-start','clip-end','clip-start']);
 r.Sound.stopNarration();await wait(20);assert.equal(finished,1);
});
test('pending and active handoffs are dismissed; a phase cue is not cut by a tap',async()=>{
 const r=runtime(false,{manualEnd:true});r.Sound.setNarratorHost('cate');
 const pending=new Promise(resolve=>r.Sound.narrate(['handoff'],resolve,{delay:.03}));
 r.Sound.dismissHandoff();await pending;
 assert.equal(r.events.filter(e=>e.type==='clip-start').length,0);
 r.Sound.narrate(['handoff']);
 await until(()=>r.events.some(e=>e.type==='clip-start'));
 const handoff=r.sources.at(-1);r.Sound.dismissHandoff();assert.ok(handoff.stopped);
 r.Sound.narrate(['nightFalls','handoff']);
 await until(()=>r.events.some(e=>e.type==='clip-start'&&e.pool==='nightFalls'));
 const night=r.sources.at(-1);r.Sound.dismissHandoff();assert.ok(!night.stopped);
 night.onended();await wait(400);
 assert.equal(r.events.filter(e=>e.type==='clip-start'&&e.pool==='handoff').length,1);
});
test('mute and background stop active sources, suppress delayed effects and complete exactly once',async()=>{
 const r=runtime(false,{manualEnd:true});r.Sound.setNarratorHost('kay');
 let finished=0;r.Sound.narrate(['intro1'],()=>finished++);
 await until(()=>r.events.some(e=>e.type==='clip-start'));
 const clip=r.sources.at(-1);r.Sound.play('gold',.04);
 r.Sound.setEnabled(false);r.Sound.setEnabled(true);
 await wait(70);assert.ok(clip.stopped);assert.equal(finished,1);assert.equal(r.effects.length,0);
 r.Sound.narrate(['handoff']);await until(()=>r.events.some(e=>e.type==='clip-start'&&e.pool==='handoff'));
 const handoff=r.sources.at(-1);r.hide();assert.ok(handoff.stopped);
});
test('a late fetch after a host switch cannot announce the old player or narrator',async()=>{
 let release;
 const r=runtime(false,{fetch:url=>url.includes('/victor/')?new Promise(resolve=>{release=resolve;}):Promise.resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)})});
 r.Sound.setNarratorHost('victor');let finished=0;r.Sound.narrate(['intro1'],()=>finished++);
 await until(()=>release);
 r.Sound.setNarratorHost('penelope');await speak(r,['intro1']);
 release({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)});await wait(25);
 assert.equal(finished,1);
 assert.deepEqual(r.events.filter(e=>e.type==='clip-start').map(e=>e.key.split(':')[1]),['penelope']);
});
test('private and matched Draw/Recruit phases are never eligible for a personalised handoff',()=>{
 const source=fs.readFileSync('js/main.js','utf8');
 const fn=source.match(/function personalHandoffPhase\(phase\) \{[\s\S]*?\n\}/)[0];
 const phases=['REVEAL','DRAW','MURDER','VOTE','FINAL_BANISHMENT','FINAL_CIRCLE_DECISION','RECRUIT','RECRUIT_RESPONSE'];
 const PHASES=Object.fromEntries(phases.map(p=>[p,p]));
 const isPublic=vm.runInNewContext(fn+';personalHandoffPhase',{PHASES});
 assert.deepEqual(phases.filter(isPublic),['REVEAL','VOTE','FINAL_BANISHMENT']);
 assert.match(source,/const name = handoff && personalHandoffPhase\(state.phase\)/);
});

test('stalled downloads time out, and a later attempt can fetch and play again',async()=>{
 let stalled=true;
 const r=runtime(false,{timer:(fn,ms)=>setTimeout(fn,ms>=2500?35:ms),
  fetch:url=>stalled?new Promise(()=>{}):Promise.resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)})});
 r.Sound.setNarratorHost('victor');r.Sound._setRandom(()=>0);
 await speak(r,['intro2']);
 assert.equal(r.events.filter(e=>e.type==='clip-failed').length,1);
 stalled=false;await speak(r,['intro2']);
 assert.equal(r.events.filter(e=>e.type==='clip-start').length,1);
 assert.equal(r.requests.filter(url=>url.endsWith('rules_intro_001.mp3')).length,2);
});
test('watchdog stops a source with no ended event before the next clip begins',async()=>{
 const r=runtime(false,{manualEnd:true,timer:(fn,ms)=>setTimeout(fn,ms>=1000?30:ms)});
 r.Sound.setNarratorHost('kay');await speak(r,['intro1','intro2']);
 assert.equal(r.sources.filter(source=>source.started&&source.stopped).length,2);
 assert.deepEqual(r.events.filter(e=>e.type==='clip-start'||e.type==='clip-end').map(e=>e.type),
   ['clip-start','clip-end','clip-start','clip-end']);
});

test('default and unknown hosts play Victor; legacy audio requires explicit selection', async()=>{
 const r=runtime();r.Sound._setRandom(()=>0);
 assert.equal(r.Sound.getAudioStatus().host,'victor');
 await speak(r,['intro1']);
 r.Sound.setNarratorHost('invalid');await speak(r,['handoff']);
 assert.ok(r.events.filter(e=>e.type==='clip-start').every(e=>e.key.startsWith('host:victor:')));
 r.Sound.setNarratorHost('original');await speak(r,['intro1']);
 assert.equal(r.Sound.getAudioStatus().host,'original');
 assert.ok(r.requests.some(url=>url.includes('/narration/')));
});

test('playlist mode requests mixing, persists across reload and recovers after an app switch', async()=>{
 const storage=new Map(), r=runtime(false,{storage});
 r.Sound.setNarratorHost('lily'); await speak(r,['intro1']);
 const previous=r.contexts.at(-1);
 assert.equal(r.audioSession.type,'playback');
 r.Sound.setExternalMusicMix(true);
 assert.equal(r.audioSession.type,'transient');
 assert.equal(r.Sound.getAudioStatus().externalMusicMix,true);
 r.hide(); r.show();
 await until(()=>r.contexts.at(-1)!==previous && r.Sound.getAudioStatus().contextState==='running');
 assert.equal(previous.state,'closed');
 await speak(r,['handoff']);
 assert.ok(r.events.some(e=>e.type==='clip-start' && /host:lily:anonymous_handoff_/.test(e.key)));
 assert.equal(r.Sound.getAudioStatus().host,'lily');
 const reloaded=runtime(false,{storage});
 assert.equal(reloaded.Sound.getAudioStatus().externalMusicMix,true);
 await reloaded.Sound.unlockAudio();assert.equal(reloaded.audioSession.type,'transient');
 reloaded.Sound.setExternalMusicMix(false);await reloaded.Sound.unlockAudio();
 assert.equal(reloaded.audioSession.type,'playback');
});
test('mixing falls back to ambient, never exclusive playback, if transient is rejected',async()=>{
 let type='auto';const session={get type(){return type},set type(value){if(value==='transient')throw Error('unsupported');type=value}};
 const r=runtime(false,{audioSession:session});r.Sound.setExternalMusicMix(true);
 await r.Sound.unlockAudio();assert.equal(session.type,'ambient');
});
test('interruption while the music app is active rebuilds audio on the next play gesture', async()=>{
 const r=runtime();r.Sound.setNarratorHost('cate');r.Sound.setExternalMusicMix(true);
 await speak(r,['intro1']);const before=r.contexts.at(-1);
 before.state='interrupted';before.onStateChange();
 assert.equal(await r.Sound.unlockAudio(),true);
 assert.equal(before.state,'closed');
 await speak(r,['handoff']);
 assert.ok(r.events.some(e=>e.type==='clip-start' && /host:cate:anonymous_handoff_/.test(e.key)));
});
