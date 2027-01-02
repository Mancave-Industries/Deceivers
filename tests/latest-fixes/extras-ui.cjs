/* Mobile DOM and state regression. No external provider or paid audio calls.
   Media 404 mode deliberately tests the silent fallback. */
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,runGame}=require('../narration/harness.cjs');
const launch={headless:true,args:['--no-sandbox']};
if(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE)launch.executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
const pass='c0be83d0-13c4-48b3-a0db-585372672046';
(async()=>{
  const server=await startServer('404');
  const browser=await chromium.launch(launch).catch(async err=>{await new Promise(r=>server.close(r));throw err;});
  const url='http://127.0.0.1:'+server.address().port;
  const checks=[];
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  let allowPass=false, restores=0;
  await page.route('**/*',async route=>{
    const u=route.request().url();
    if(u===url+'/api/premium'){
      const req=route.request().postDataJSON();
      if(req.action==='restore'){
        restores++;
        return route.fulfill({status:allowPass?200:403,contentType:'application/json',body:JSON.stringify(allowPass?{code:pass,used:120}:{})});
      }
      return route.fulfill({status:503,body:'{}'});
    }
    return u.startsWith(url)?route.continue():route.abort();
  });
  async function click(action){await page.locator('.screen.active [data-action="'+action+'"]').first().click();}
  async function check(name,fn){await fn();checks.push(name);console.log('PASS '+name);}
  try{
    await page.goto(url);
    await page.evaluate(code=>{localStorage.setItem('deceivers-pass-v1',code)},pass);
    await page.reload();
    await click('new-game');
    await check('blank names can start and duplicate names give actionable feedback',async()=>{
      assert.equal(await page.locator('[data-action="start-game"]').isEnabled(),true);
      await page.locator('.screen.active .name-input').nth(0).fill('Ada');
      await page.locator('.screen.active .name-input').nth(1).fill(' ada ');
      assert.equal(await page.locator('.name-input[aria-invalid="true"]').count(),2);
      await click('start-game');
      assert.equal(await page.evaluate(()=>state.phase),'setup');
      assert.equal(await page.locator('.name-input').nth(0).evaluate(el=>document.activeElement===el),true);
      await page.locator('.screen.active .name-input').nth(1).fill('');
      assert.equal(await page.locator('.name-input[aria-invalid="true"]').count(),0);
    });
    for(let i=0;i<3;i++)await page.locator('.screen.active .name-input').nth(i).fill(['Ada','Ben','Cal'][i]);
    await check('failed verification remains Free; later verified pass with zero voice lines enables Premium',async()=>{
      await click('premium-enable-gameplay');
      await page.getByText('Verification unavailable · Retry').waitFor();
      assert.equal(await page.evaluate(()=>Premium.gameplayVerified(state)),false);
      allowPass=true;
      await click('premium-enable-gameplay');
      await page.getByText('Premium gameplay enabled for this series.').waitFor();
      assert.equal(await page.evaluate(()=>Premium.gameplayVerified(state)),true);
      assert.equal(restores,2);
    });
    await check('challenge option persists into game and Premium adds one Plunder',async()=>{
      await click('toggle-team-challenges');
      assert.equal(await page.locator('[data-action="toggle-team-challenges"]').getAttribute('aria-pressed'),'true');
      await click('start-game');
      assert.deepEqual(await page.evaluate(()=>[state.premiumGameplay,state.teamChallenges,state.fortuneDeck.filter(x=>x===PLUNDER_DEF.id).length]),[true,true,1]);
      await page.locator('#skipIntro').click();
      await page.locator('#screen-reveal.active').waitFor();
      assert.equal(await page.locator('#skipIntro').isVisible(),false);
    });
    await check('private hand offers Plunder only to its holder; action remains in existing turn',async()=>{
      await page.evaluate(()=>{
        state.phase=PHASES.HAND;state.pendingQueue=[state.players[0].id];
        state.players[0].hand=[PLUNDER_DEF.id];state.prizePot=25;state.currentFateCard='quiet-night';render();
      });
      await click('queue-plunder');
      assert.equal(await page.locator('.screen.active [data-action="queue-plunder"]').count(),0);
      assert.deepEqual(await page.evaluate(()=>[state.phase,state.prizePot,!!state.plunderRequest]),['hand',25,true]);
      await page.evaluate(()=>{Math.random=()=>0.1});
      await click('continue-from-hand');
      await page.getByText('Plunder exposed').waitFor();
      assert.equal(await page.evaluate(()=>state.prizePot),25);
      assert.equal(await page.evaluate(()=>state.players[0].alive),true);
    });
    await check('public challenge replaces draw controls, one shared answer and reward return to round',async()=>{
      await page.evaluate(()=>{
        state.phase=PHASES.MAIN;state.round=2;state.currentFateCard=null;state.finalCircleActive=false;
        state.teamChallenge=null;state.challengeSeen=TEAM_CHALLENGES.filter(q=>q.id!=='tc2-10').map(q=>q.id);
        render();
      });
      assert.equal(await page.locator('.screen.active [data-action="begin-draw"]').count(),0);
      assert.equal(await page.locator('.screen.active [data-action="team-answer"]').count(),4);
      const idx=await page.evaluate(()=>state.teamChallenge.choices.indexOf(currentTeamPuzzle(state).answer));
      await page.locator('.screen.active [data-action="team-answer"][data-index="'+idx+'"]').click();
      await page.getByText('Team Challenge — +3 gold').waitFor();
      await page.locator('.challenge-solution').waitFor();
      assert.match(await page.locator('.challenge-solution').innerText(),/Silver 6, copper 12 and gold 11/);
      assert.equal(await page.evaluate(()=>state.prizePot),28);
      assert.equal(await page.locator('.screen.active [data-action="team-answer"]').count(),0);
    });
    await check('deadline expires after reload and restores ordinary play without adding gold',async()=>{
      await page.evaluate(()=>{
        advanceRound(state);advanceRound(state);
        state.finalCircleActive=false;state.challengeSeen=TEAM_CHALLENGES.filter(q=>q.id!=='tc2-7').map(q=>q.id);
        prepareTeamChallenge(state,Date.now()-46000);persist();
      });
      await page.reload();await click('continue-game');
      await page.getByText('Team Challenge — Time expired').waitFor();
      assert.equal(await page.evaluate(()=>state.prizePot),28);
    });
    await check('Robin Hood on a verified zero-line pass reverses scores and leaves game pot intact',async()=>{
      await page.evaluate(()=>{
        state.phase=PHASES.RESULTS;state.seriesLength=3;state.seriesGame=1;state.robinHoodUsed=null;
        state.seriesScores={Ada:20,Ben:8,Cal:3};state.winner='loyal';state.gamePayout={pot:12,share:6,recipients:['Ada','Ben']};render();
      });
      await click('robin-hood');
      await page.locator('[data-action="hood-confirm"]').click();
      await page.getByText('Robin Hood played after game 1.').waitFor();
      assert.deepEqual(await page.evaluate(()=>[state.seriesScores.Ada,state.seriesScores.Ben,state.seriesScores.Cal,state.gamePayout.pot]),[3,8,20,12]);
    });
    assert.deepEqual(errors,[]);
    const isolatedBrowser={newContext:async()=>{
      const ctx=await browser.newContext();
      await ctx.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
      return ctx;
    }};
    const free=await runGame(isolatedBrowser,server.address().port,{name:'free-complete-game-muted',players:4,seed:42,mode:'fast',sound:false,timeoutMs:90000});
    assert.equal(free.reachedResults,true,JSON.stringify(free.phases));
    assert.deepEqual(free.errors,[]);
    console.log('PASS full Free game through Results ('+free.steps+' steps)');
    console.log('PASS '+(checks.length+1)+' mobile/gameplay checks');
  } finally {await context.close();await browser.close();await new Promise(r=>server.close(r));}
})().catch(err=>{console.error(err);process.exitCode=1;});
