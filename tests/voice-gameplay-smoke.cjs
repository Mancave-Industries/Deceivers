/* Launch a real game in a mobile-sized browser and verify that selected
   host audio starts at the opening and at the first generic handoff.
   No ElevenLabs calls, billing, real role data, or deployment. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript',
  '.css': 'text/css', '.json': 'application/json',
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.svg': 'image/svg+xml'
};
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/Gameshed/nav.js') { res.writeHead(200, { 'content-type': 'application/javascript' }); res.end(''); return; }
  if (pathname === '/') pathname = '/index.html';
  const file = path.resolve(root, '.' + pathname);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, bytes) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(bytes);
  });
});

async function run() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({headless:true});
  const page = await browser.newPage({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto('http://127.0.0.1:' + server.address().port + '/');
    assert.equal(await page.evaluate(() => state.settings.narratorHost), 'victor');
    assert.equal(await page.evaluate(() => Sound.getAudioStatus().host), 'victor');
    await page.click('[data-action="title-open-settings"]');
    await page.click('[data-action="toggle-playlist-mix"]');
    assert.equal(await page.evaluate(() => Sound.getAudioStatus().externalMusicMix), true);
    await page.click('[data-close-modal]');
    await page.reload();
    assert.equal(await page.evaluate(() => Sound.getAudioStatus().externalMusicMix), true);
    await page.click('[data-action="title-open-settings"]');
    await page.click('[data-action="toggle-playlist-mix"]');
    await page.click('[data-close-modal]');
    await page.evaluate(() => actions['open-playlist']());
    assert.equal(await page.evaluate(() => Sound.getAudioStatus().externalMusicMix), true);
    console.log('PASS: playlist mixing can be selected, restored, and enabled by the playlist link handler');
    await page.click('[data-action="title-open-settings"]');
    await page.click('[data-action="test-game-narration"]');
    await page.waitForFunction(() => document.getElementById('game-narration-status')?.textContent.includes('Playback started'), null, {timeout:20000});
    console.log('PASS: new session defaults to Victor and starts his real prerecorded audio');
    await page.evaluate(() => Sound.stopNarration());
    await page.click('[data-close-modal]');
    await page.evaluate(() => {
      window.__voiceEvents = [];
      Sound._onEvent((type, detail) => window.__voiceEvents.push({type, detail}));
    });
    await page.click('[data-action="title-open-settings"]');
    await page.click('[data-action="choose-narrator"][data-host="timothy"]');
    assert.equal(await page.evaluate(() => state.settings.narratorHost), 'timothy');
    assert.equal(await page.evaluate(() => state.settings.audio), 'full');
    await page.click('[data-action="test-game-narration"]');
    await page.waitForFunction(() => {
      const text = document.getElementById('game-narration-status')?.textContent || '';
      return text.includes('Playback started');
    }, null, { timeout: 20000 });
    console.log('PASS: Test narration button starts audible game clip and reports playback');
    await page.evaluate(() => Sound.stopNarration());
    await page.click('[data-close-modal]');
    await page.reload();
    assert.equal(await page.evaluate(() => state.settings.narratorHost), 'timothy');
    await page.evaluate(() => {
      window.__voiceEvents = [];
      Sound._onEvent((type, detail) => window.__voiceEvents.push({type, detail}));
    });
    console.log('PASS: narrator selection survives page reload');
    await page.click('.screen.active [data-action="new-game"]');
    const inputs = page.locator('.screen.active .name-input');
    assert.ok(await page.locator('.setup-row').first().evaluate(el=>getComputedStyle(el,'::before').borderImageSource.includes('spray-frame.png')));

    for (let i=0; i<await inputs.count(); i++) await inputs.nth(i).fill('Player' + (i+1));
    await page.evaluate(() => { window.__voiceEvents.length=0; });
    await page.click('.screen.active [data-action="start-game"]');
    await page.waitForFunction(() => window.__voiceEvents.some(e =>
      e.type === 'clip-start' && /^host:timothy:opening_/.test(e.detail.key)
    ), null, {timeout:20000});
    console.log('PASS: Timothy started speaking at game opening');
    await page.click('#interstitialOverlay');
    await page.waitForFunction(() => window.__voiceEvents.some(e =>
      e.type === 'clip-start' && /^host:timothy:anonymous_handoff_/.test(e.detail.key)
    ), null, {timeout:20000});
    console.log('PASS: Timothy started speaking at first pass-the-phone moment');
    assert.equal(await page.locator('.app-header-wordmark').textContent(),'Player1');
    assert.equal(await page.locator('.app-header-wordmark').getAttribute('aria-hidden'),'false');
    console.log('PASS: player name replaces the title, setup fields have paint texture');
    await page.click('#menuBtn');
    await page.click('[data-action="restore-game-audio"]');
    await page.waitForFunction(() =>
      document.getElementById('audio-recovery-status')?.textContent.includes('Audio reconnected')
    , null, {timeout:20000});
    assert.equal(await page.evaluate(() => state.phase), 'reveal');
    assert.equal(await page.evaluate(() => state.settings.narratorHost), 'timothy');
    await page.click('[data-action="test-game-narration"]');
    await page.waitForFunction(() =>
      document.getElementById('game-narration-status')?.textContent.includes('Playback started')
    , null, {timeout:20000});
    console.log('PASS: Restore Audio keeps the game state and narrator and recovers playback');
    // Test actual recorded assets for all six characters through the same
    // Web Audio pipeline used in play, including the neutral team result.
    await page.evaluate(() => Sound.stopNarration());
    const all = await page.evaluate(async () => {
      const result=[];
      const play=async (host,pool)=>{
        let started=null;
        const unsub=Sound._onEvent((type,data)=>{
          if(type==='clip-start') {started=data.key; Sound.stopNarration();}
        });
        await new Promise(resolve=>Sound.narrate([pool],resolve));
        unsub();
        result.push({host,pool,started});
      };
      for(const {id} of NarratorHosts.hosts){
        Sound.setNarratorHost(id);
        for(const pool of ['intro1','handoff','challengeOutcome']) await play(id,pool);
      }
      return result;
    });
    assert.equal(all.length,18);
    for(const entry of all) assert.ok(entry.started?.startsWith('host:'+entry.host+':'),JSON.stringify(entry));
    console.log('PASS: all six selected narrators decode and start opening, handoff and challenge result (18 real MP3s)');
    // An actual 404 must play an alternate in the same character's voice.
    assert.equal(errors.length,0, 'JavaScript errors: ' + errors.join('; '));
    const failurePage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await failurePage.route('**/assets/audio/hosts/victor/opening/opening_001.mp3', route=>route.fulfill({status:404,body:''}));
    await failurePage.goto('http://127.0.0.1:'+server.address().port+'/');
    // User gesture to unlock WebAudio, not autoplay assumptions.
    await failurePage.click('[data-action="title-open-settings"]');
    const actual=await failurePage.evaluate(async()=>{
      Sound.setEnabled(true);Sound.setNarrationLevel('full');await Sound.unlockAudio();
      Sound.setNarratorHost('victor');Sound._setRandom(()=>0);
      let key=null;const unsub=Sound._onEvent((type,data)=>{if(type==='clip-start'){key=data.key;Sound.stopNarration();}});
      await new Promise(resolve=>Sound.narrate(['intro1'],resolve));unsub();return key;
    });
    assert.equal(actual,'host:victor:opening_002');
    console.log('PASS: real missing MP3 uses a same-voice alternate, without changing character');
    await failurePage.close();
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
run().catch(e => { console.error(e); process.exitCode=1; server.close(); });
