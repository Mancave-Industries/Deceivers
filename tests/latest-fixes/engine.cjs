const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, swapFixture } = require('./fixture.cjs');

test('the approached Loyal spends their own card; the recruiter becomes Pariah', () => {
  const { run } = swapFixture();
  assert.equal(run('state.players[0].role'), 'pariah');
  assert.equal(run('state.players[1].role'), 'deceiver');
  assert.equal(run('state.players[0].alive && state.players[1].alive'), true);
  assert.equal(run("state.fortuneDiscard.filter(c => c === 'deceivers-choice').length"), 1);
  assert.equal(run("state.players[1].hand.includes('deceivers-choice')"), false);
  assert.equal(run('state.nightResult.quiet'), true);
  assert.equal(run('state.phase'), 'elimination');
  assert.equal(run('resolveRecruitmentSwap(state)'), false, 'a repeated stale resolution cannot convert the Pariah again');
});

test('Pariah has no murder or recruitment power, but is a valid murder target', () => {
  const { run } = swapFixture();
  run('beginMurderPhase(state)');
  assert.equal(run('murderStepFor(state, state.players[0].id)'), null);
  assert.equal(run('murderStepFor(state, state.players[1].id)'), 'single');
  assert.equal(run('eligibleMurderTargets(state).some(p => p.id === state.players[0].id)'), true);
  assert.equal(run('eligibleRecruitTargets(state).some(p => p.id === state.players[0].id)'), false);
  assert.equal(run('shouldTriggerRecruitment(state)'), false);
  run("state.currentFateCard = 'murder'; resolveMurder(state, state.players[0].id, false)");
  assert.equal(run('state.players[0].alive'), false);
});

test('Pariah retains a normal banishment vote and can be banished', () => {
  const { run } = swapFixture();
  run('beginVotePhase(state, false)');
  assert.equal(run('state.pendingQueue.includes(state.players[0].id)'), true);
  run('castVote(state, state.players[0].id, state.players[1].id, false)');
  assert.equal(run('state.voteResult.tally[state.players[1].id]'), 1);
  run('state.voteResult.tally = { [state.players[0].id]: 4 }; resolveBanishment(state)');
  assert.equal(run('state.players[0].alive'), false);
});

for (const winner of ['loyal', 'deceiver']) {
  test(`${winner} winners: £100-style pot pays 12.5 to Pariah and 87.5 to the winner`, () => {
    const { run } = swapFixture();
    run(`state.players.forEach((p, i) => { p.alive = i < 2; }); state.players[1].role = '${winner}'; state.prizePot = 100; finalizeGame(state, checkFinalCircleWinner(state))`);
    assert.equal(run('state.winner'), winner);
    assert.equal(run('state.gamePayout.pariahShare'), 12.5);
    assert.equal(run('state.gamePayout.share'), 87.5);
    assert.equal(run('state.seriesScores.Avery'), 12.5);
    assert.equal(run('state.seriesScores.Blake'), 87.5);
    assert.equal(run('state.prizePot'), 0);
  });
}

test('Loyal victory does not require eliminating a surviving Pariah', () => {
  const { run } = swapFixture();
  run("state.players.forEach((p, i) => { if (i !== 0) p.role = 'loyal'; }); state.finalCircleActive = true;");
  assert.equal(run('checkFinalCircleWinner(state)'), 'loyal');
  run("beginFinalCircleDecision(state); livingPlayers(state).forEach(p => recordFinalCircleDecision(state, p.id, 'end')); resolveFinalCircleDecision(state)");
  assert.equal(run('state.phase'), 'results');
  assert.equal(run('state.winner'), 'loyal');
});

test('an eliminated Pariah receives nothing and ordinary equal splits stay unchanged', () => {
  const { run } = swapFixture();
  run("state.players.forEach((p, i) => { p.alive = i === 2 || i === 4; }); state.prizePot = 101; finalizeGame(state, 'loyal')");
  assert.equal(run('state.gamePayout.share'), 50);
  assert.equal(run('state.seriesScores.Avery'), 0);
  assert.equal(run('state.gamePayout.recipients.length'), 2);
});

test('Pariah payout conserves every hundredth of gold across pots and winner counts', () => {
  const { run } = loadEngine();
  assert.equal(run(`(() => {
    for (let count = 1; count <= 8; count++) for (let pot = 0; pot <= 301; pot++) {
      const s = createInitialState();
      s.players = Array.from({length: count + 1}, (_, i) => ({...createPlayer('p'+i, 'P'+i), role: i === count ? 'pariah' : 'loyal'}));
      s.prizePot = pot;
      const paid = payoutPrizePot(s, 'loyal');
      if (Math.round(paid.allocations.reduce((sum, p) => sum + p.amount, 0) * 100) !== pot * 100) return false;
      if (paid.pariahShare > pot / (count + 1) / 4 + 1e-9) return false;
    }
    return true;
  })()`), true);
});

test('the next series game clears Pariah roles and prior payout, and rotates only the Instigator', () => {
  const { run } = swapFixture();
  run("state.gamePayout = {pot:100}; var previousInstigator = state.lastInstigatorIndex; startNextGameInSeries(state)");
  assert.equal(run("state.players.some(p => p.role === 'pariah')"), false);
  assert.equal(run('state.gamePayout'), null);
  assert.equal(run('state.lastInstigatorIndex !== previousInstigator'), true);
  assert.equal(run('state.recruitmentAttempted'), false);
});

test('Shield still saves a refused recruit and Deceiver’s Choice still counters a Shield at Night', () => {
  const { run } = swapFixture();
  run("state.players[2].hand = ['shield']; state.recruitment.targetId = state.players[2].id; resolveRecruitmentRefusal(state)");
  assert.equal(run('state.players[2].alive'), true);
  assert.equal(run('state.nightResult.protected'), true);
  run("beginMurderPhase(state); state.players[1].hand = ['deceivers-choice']; state.players[2].hand = ['shield']; state.murderDecision.deciderId = state.players[1].id; resolveMurder(state, state.players[2].id, true)");
  assert.equal(run('state.players[2].alive'), false);
  assert.equal(run('state.players[1].hand.length'), 0);
});


test('Robin Hood reverses all ranks once and keeps the middle and payout intact',()=>{
  const {run}=loadEngine();
  run("const s={phase:'results',seriesGame:1,seriesLength:3,rosterNames:['A','B','C','D','E'],seriesScores:{A:20,B:6,C:12.5,D:0,E:2},gamePayout:{pot:8}}");
  assert.equal(run('playRobinHood(s,false)'),false);
  assert.equal(run('playRobinHood(s,true)'),true);
  assert.equal(run('s.rosterNames.map(n=>s.seriesScores[n]).join()'),'0,6,2,20,12.5');
  assert.equal(run('s.gamePayout.pot'),8);
  assert.equal(run('++s.seriesGame;playRobinHood(s,true)'),false);
});
test('Robin Hood uses seat order for ties and blocks equal, final and in-game scores',()=>{
  const {run}=loadEngine();
  run("const s={phase:'results',seriesGame:1,seriesLength:2,rosterNames:['A','B','C','D'],seriesScores:{A:0,B:0,C:0,D:0}}");
  assert.equal(run('playRobinHood(s,true)'),false);
  assert.equal(run("s.seriesScores={A:10,B:10,C:7,D:2};s.seriesGame=2;playRobinHood(s,true)"),false);
  assert.equal(run("s.seriesGame=1;s.phase='draw';playRobinHood(s,true)"),false);
  assert.equal(run("s.phase='results';playRobinHood(s,true);s.rosterNames.map(n=>s.seriesScores[n]).join()"),'2,7,10,10');
});

test('new games and legacy saves default to Victor, explicit narrator choices persist', () => {
  const { run } = loadEngine();
  run(`var storage = new Map(); var localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key,value),
    removeItem: key => storage.delete(key)
  }; var saved = createInitialState();`);
  assert.equal(run('saved.settings.narratorHost'), 'victor');
  run(`saved.settings.narratorHost = 'original'; delete saved.settings.narratorExplicit;
    saved.round = 4; saved.prizePot = 27; saved.players = [{role:"deceiver"}]; saveState(saved);`);
  assert.equal(run('loadState().settings.narratorHost'), 'victor');
  assert.equal(run('loadState().round'), 4);
  assert.equal(run('loadState().prizePot'), 27);
  assert.equal(run('loadState().players[0].role'), 'deceiver');
  assert.equal(run('createInitialState().settings.narratorHost'), 'victor');
  run("rememberNarratorChoice(saved, 'cate'); saveState(saved);");
  assert.equal(run('createInitialState().settings.narratorHost'), 'cate');
  assert.equal(run('loadState().settings.narratorHost'), 'cate');
  run("rememberNarratorChoice(saved, 'original'); saveState(saved);");
  assert.equal(run('createInitialState().settings.narratorHost'), 'original');
  assert.equal(run('loadState().settings.narratorHost'), 'original');
  run("rememberNarratorChoice(saved, 'unknown'); saveState(saved);");
  assert.equal(run('createInitialState().settings.narratorHost'), 'victor');
});

test('seven-plus Fate opening allows at least two Murder opportunities and preserves four Banishments', () => {
  const {run} = loadEngine(20270102);
  assert.equal(run(`(() => {
    const seen=new Set();
    for(let count=3;count<=16;count++)for(let i=0;i<200;i++){
      const s=createInitialState();
      startNewSeries(s,Array.from({length:count},(_,j)=>'P'+j),1);
      const deck=s.fateDeck;
      const murders=deck.filter(id=>id==='murder').length;
      const quiet=deck.filter(id=>id==='quiet-night').length;
      if(deck.length!==12 || deck.filter(id=>id==='banishment').length!==4 ||
          murders!==(count>=7?6:5) || quiet!==(count>=7?2:3)) return false;
      if(count>=7){
        const opening=deck.slice().reverse().filter(id=>id!=='quiet-night').slice(0,3);
        if(opening[0]!=='murder'||opening.filter(id=>id==='murder').length<2) return false;
        seen.add(opening.join(','));
      } else if(deck.at(-1)==='banishment')return false;
    }
    return seen.size>=2;
  })()`),true);
});

test('active-player wordmark uses only the public queue seat, including private decoy turns', () => {
  const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
  const {context,run}=loadEngine();
  const element=()=>({textContent:'',attrs:{},classList:{toggle(){}},setAttribute(key,value){this.attrs[key]=value}});
  const wordmark=element(),header=element(),round=element(),phase=element();
  header.querySelector=selector=>selector==='.app-header-wordmark'?wordmark:null;
  context.document={getElementById:id=>id==='roundLabel'?round:phase,querySelector:()=>header};
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../../js/ui.js'),'utf8'),context);
  run(`var hstate=createInitialState();startNewSeries(hstate,['Avery','<img src=x>','Casey'],1);
    hstate.pendingQueue=[hstate.players[1].id];`);
  for(const name of ['REVEAL','DRAW','HAND','MURDER','VOTE','RECRUIT','RECRUIT_RESPONSE','FINAL_CIRCLE_DECISION','FINAL_BANISHMENT']){
    run(`hstate.phase=PHASES.${name};hstate.players[1].role='loyal';UI.updateHeader(hstate)`);
    assert.equal(wordmark.textContent,'<img src=x>');
    assert.equal(wordmark.attrs['aria-hidden'],'false');
    run("hstate.players[1].role='deceiver';UI.updateHeader(hstate)");
    assert.equal(wordmark.textContent,'<img src=x>');
  }
  run("hstate.phase=PHASES.RECRUIT_RESPONSE;UI.updateHeader(hstate,true)");
  assert.equal(wordmark.textContent,'The Deceivers');
  for(const name of ['TITLE','SETUP','MAIN','NIGHT','DISCUSS','ELIMINATION','RESULTS']){
    run(`hstate.phase=PHASES.${name};UI.updateHeader(hstate)`);
    assert.equal(wordmark.textContent,'The Deceivers');
  }
});

test('setup resolves unnamed human and computer seats while preserving entered names',()=>{
  const {run}=loadEngine();
  const actual=JSON.parse(run("JSON.stringify(resolveSetupRoster(['Mark','','   ',' Ada '],[false,true,false,false]))"));
  assert.deepEqual(actual,{names:['Mark','Computer 2','Player 3','Ada'],duplicateIndices:[],emptyCount:2});
});
test('setup skips generated-name collisions with all explicitly named seats',()=>{
  const {run}=loadEngine();
  const actual=JSON.parse(run("JSON.stringify(resolveSetupRoster(['','Player 1','Computer 3',''],[false,false,true,true]))"));
  assert.deepEqual(actual.names,['Player 1 (2)','Player 1','Computer 3','Computer 4']);
  assert.deepEqual(actual.duplicateIndices,[]);
});
test('setup flags case, whitespace and Unicode-equivalent duplicate names without overwriting them',()=>{
  const {run}=loadEngine();
  const actual=JSON.parse(run("JSON.stringify(resolveSetupRoster([' Mark ','MARK','Éva','E\\u0301va',''],[]))"));
  assert.deepEqual(actual.duplicateIndices,[0,1,2,3]);
  assert.deepEqual(actual.names,['Mark','MARK','Éva','E\u0301va','Player 5']);
});
test('unnamed seven-player Premium roster reaches role reveal with unique scores and Plunder',()=>{
  const {run}=loadEngine();
  const actual=JSON.parse(run(`JSON.stringify((()=>{
    const s=createInitialState(), flags=[false,true,true,true,true,true,true];
    const roster=resolveSetupRoster(['Mark','','','','','',''],flags);
    startNewSeries(s,roster.names,1,flags,'known',{verified:true,challenges:true});
    return {phase:s.phase,names:s.players.map(p=>p.name),bots:s.players.filter(p=>p.isComputer).length,scoreCount:Object.keys(s.seriesScores).length,premium:s.premiumGameplay,plunder:s.fortuneDeck.includes(PLUNDER_DEF.id),challenges:s.teamChallenges};
  })())`));
  assert.deepEqual(actual,{phase:'reveal',names:['Mark','Computer 2','Computer 3','Computer 4','Computer 5','Computer 6','Computer 7'],bots:6,scoreCount:7,premium:true,plunder:true,challenges:true});
});
