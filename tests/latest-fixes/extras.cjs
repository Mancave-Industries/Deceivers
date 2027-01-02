const test=require('node:test');
const assert=require('node:assert/strict');
const {loadEngine}=require('./fixture.cjs');
function game(extras={}) {
  const {run}=loadEngine();
  run(`var state=createInitialState();startNewSeries(state,['Al','Bea','Cal','Dee'],3,[false,false,false,false],'known',${JSON.stringify(extras)});`);
  return run;
}
function ready(run) {
  run("state.phase=PHASES.HAND;state.pendingQueue=[state.players[0].id];state.players[0].hand=[PLUNDER_DEF.id];state.prizePot=17.03;");
}
test('only verified Premium adds one Plunder, free deck probabilities unchanged',()=>{
  let free=game(), premium=game({verified:true});
  assert.equal(free("state.fortuneDeck.includes(PLUNDER_DEF.id)"),false);
  assert.equal(premium("state.fortuneDeck.filter(id=>id===PLUNDER_DEF.id).length"),1);
  assert.equal(free("state.fortuneDeck.length"),premium("state.fortuneDeck.length-1"));
  ready(free);assert.equal(free("queuePlunder(state,state.players[0].id)"),false);
});
test('private attempt cannot be queued by anyone except current card holder or repeated',()=>{
  const run=game({verified:true});ready(run);
  assert.equal(run("queuePlunder(state,state.players[1].id)"),false);
  assert.equal(run("queuePlunder(state,state.players[0].id)"),true);
  assert.equal(run("queuePlunder(state,state.players[0].id)"),false);
  assert.equal(run("resolvePlunder(state,()=>0.5)"),false);
  assert.equal(run("state.prizePot"),17.03);
  run("state.pendingQueue=[]");
  assert.equal(run("resolvePlunder(state,()=>0.25)"),true);
  assert.equal(run("state.plunderResolved.amount"),3.4);
  assert.equal(run("state.prizePot"),13.63);
  assert.equal(run("state.players[0].hand.includes(PLUNDER_DEF.id)"),true);
  assert.equal(run("resolvePlunder(state,()=>0.5)"),false);
});
test('caught attempt restores the entire pot without elimination',()=>{
  const run=game({verified:true});ready(run);
  run("queuePlunder(state,state.players[0].id);state.pendingQueue=[];resolvePlunder(state,()=>0.24999)");
  assert.equal(run("state.plunderResolved.caught"),true);
  assert.equal(run("state.players[0].alive"),true);
  assert.equal(run("state.prizePot"),17.03);
  assert.equal(run("state.history.at(-1).text.includes('Al was caught')"),true);
});
test('successful thief identity stays out of public log until results; payout conserves gold',()=>{
  const run=game({verified:true});ready(run);
  run("queuePlunder(state,state.players[0].id);state.pendingQueue=[];resolvePlunder(state,()=>0.5);state.players.forEach(p=>p.role='loyal');state.players[0].alive=false;finalizeGame(state,'loyal')");
  assert.equal(run("state.gamePayout.plunderAward.amount"),3.4);
  assert.equal(run("state.seriesScores.Al"),3.4);
  assert.equal(run("Math.round(Object.values(state.seriesScores).reduce((a,b)=>a+b,0)*100)"),1703);
  assert.equal(run("state.prizePot"),0);
  assert.equal(run("state.history.some(x=>x.text.includes('Al was caught'))"),false);
  run("startNextGameInSeries(state)");
  assert.equal(run("state.plunderResolved"),null);
  assert.equal(run("state.seriesScores.Al"),3.4);
});
test('detection rate and amount obey the 25%/20% rules across 4000 deterministic cases',()=>{
  const run=game({verified:true});ready(run);
  assert.equal(run(`(()=>{let catches=0;for(let i=0;i<4000;i++){state.plunderRequest={playerId:state.players[0].id};state.pendingQueue=[];state.plunderResolved=null;state.prizePot=i/100;resolvePlunder(state,()=>i%4/4);const t=state.plunderResolved;if(t.caught)catches++;if(Math.round((state.prizePot+(t.caught?0:t.amount))*100)!==i)throw Error('gold lost');}return catches})()`),1000);
});
test('bots can privately queue only on their active draw, without a new phase',()=>{
  const run=game({verified:true});ready(run);
  run("state.phase=PHASES.DRAW;state.players[0].isComputer=true");
  assert.equal(run("queuePlunder(state,state.players[0].id)"),true);
  assert.equal(run("state.phase"),'draw');
});
test('challenge bank has 60 unique case files, four distinct options and explanations',()=>{
  const run=game();
  assert.equal(run('TEAM_CHALLENGES.length'),60);
  assert.equal(run('new Set(TEAM_CHALLENGES.map(q=>q.id)).size'),60);
  assert.equal(run('TEAM_CHALLENGES.every(q=>q.choices.length===4 && new Set(q.choices).size===4 && q.choices.filter(x=>x===q.answer).length===1)'),true);
  assert.equal(run('TEAM_CHALLENGES.filter(q=>!q.premium).length'),24);
  assert.equal(run('TEAM_CHALLENGES.every(q=>q.explanation && q.durationMs>=45000 && q.durationMs<=60000)'),true);
});
test('challenge cadence public, optional, between rounds and never final-circle or private phase',()=>{
  const run=game({challenges:true});
  run("state.round=2;state.phase=PHASES.DRAW");
  assert.equal(run('prepareTeamChallenge(state,0)'),false);
  run("state.phase=PHASES.MAIN;state.finalCircleActive=true");
  assert.equal(run('prepareTeamChallenge(state,0)'),false);
  run("state.finalCircleActive=false;state.teamChallenges=false");
  assert.equal(run('prepareTeamChallenge(state,0)'),false);
  run("state.teamChallenges=true");
  assert.equal(run('prepareTeamChallenge(state,0)'),true);
  assert.equal(run('state.teamChallenge.deadline'),45000);
  assert.equal(run('prepareTeamChallenge(state,1)'),false);
});
test('correct answer pays once; incorrect, invalid and expired answers preserve gold',()=>{
  const run=game({challenges:true});
  run("state.phase=PHASES.MAIN;state.round=2;state.prizePot=5;prepareTeamChallenge(state,0)");
  assert.equal(run("resolveTeamChallenge(state,'injected answer',6000)"),false);
  assert.equal(run("resolveTeamChallenge(state,currentTeamPuzzle(state).answer,8000)"),true);
  assert.equal(run("state.prizePot"),8);
  assert.equal(run("resolveTeamChallenge(state,currentTeamPuzzle(state).answer,8001)"),false);
  run("advanceRound(state);advanceRound(state);prepareTeamChallenge(state,0)");
  assert.equal(run("resolveTeamChallenge(state,currentTeamPuzzle(state).choices.find(a=>a!==currentTeamPuzzle(state).answer),8000)"),true);
  assert.equal(run("state.prizePot"),8);
  run("advanceRound(state);advanceRound(state);prepareTeamChallenge(state,0);resolveTeamChallenge(state,currentTeamPuzzle(state).answer,45000)");
  assert.equal(run("state.prizePot"),8);
  assert.equal(run("state.teamChallenge.result"),'timeout');
});
test('memory question cannot be answered early; save and resume preserves deadline and choice order',()=>{
  const run=game({challenges:true});
  run("state.phase=PHASES.MAIN;state.round=2;state.challengeSeen=TEAM_CHALLENGES.filter(q=>q.id!=='tc2-19').map(q=>q.id);prepareTeamChallenge(state,1000)");
  assert.equal(run("resolveTeamChallenge(state,currentTeamPuzzle(state).answer,7999)"),false);
  run("state=JSON.parse(JSON.stringify(state))");
  assert.equal(run("state.teamChallenge.deadline"),46000);
  assert.equal(run("resolveTeamChallenge(state,currentTeamPuzzle(state).answer,8000)"),true);
  assert.equal(run("state.teamChallenge.reward"),3);
});
test('Premium library and Double or Nothing require a verified pass and never repeat across games',()=>{
  const run=game({challenges:true,verified:true});
  run("state.phase=PHASES.MAIN;state.round=2;state.challengeSeen=TEAM_CHALLENGES.filter(q=>q.kind!=='double').map(q=>q.id);prepareTeamChallenge(state,0)");
  assert.equal(run("currentTeamPuzzle(state).kind"),'double');
  run("resolveTeamChallenge(state,currentTeamPuzzle(state).answer,8000)");
  assert.equal(run("state.prizePot"),6);
  run("startNextGameInSeries(state);state.phase=PHASES.MAIN;state.round=2;prepareTeamChallenge(state,0)");
  assert.equal(run("state.challengeSeen.length"),58);
  assert.equal(run("state.teamChallenge.reward"),0);
  const free=game({challenges:true});
  run("state.phase=PHASES.MAIN");
  free("state.phase=PHASES.MAIN;state.round=2;state.challengeSeen=TEAM_CHALLENGES.filter(q=>!q.premium).map(q=>q.id)");
  assert.equal(free("prepareTeamChallenge(state,0)"),false);
});
test('60 complete bot series with optional challenges, plunder, and Robin Hood preserve progression and gold',()=>{
  let games=0, challenges=0, plunders=0, reversals=0;
  for(let seed=1;seed<=60;seed++){
    const {run}=loadEngine(seed);
    const r=JSON.parse(run(`JSON.stringify((()=>{
      const s=createInitialState(), n=3+(${seed}%6), names=Array.from({length:n},(_,i)=>'P'+i);
      const extras={verified:${seed}%2===0,challenges:true};
      startNewSeries(s,names,3,names.map(()=>true),${seed}%3?'known':'hidden',extras);
      let challenges=0,plunders=0,reversals=0;
      for(let game=1;game<=3;game++){
        let before=Object.values(s.seriesScores).reduce((a,b)=>a+b,0), max=0;
        while(s.phase!==PHASES.RESULTS && max++<1000){
          const p=currentQueuePlayer(s);
          switch(s.phase){
            case PHASES.REVEAL:confirmRevealCurrent(s);break;
            case PHASES.MAIN:
              if(prepareTeamChallenge(s,100)){resolveTeamChallenge(s,currentTeamPuzzle(s).answer,8100);challenges++;}
              if(!s.currentFateCard)startRound(s);
              if(s.finalCircleActive)beginFinalCircleDecision(s);
              else if(shouldTriggerRecruitment(s))beginRecruitment(s);
              else beginDrawPhase(s);
              break;
            case PHASES.DRAW:
              drawFortuneCard(s,p.id);
              if(canQueuePlunder(s,p.id))queuePlunder(s,p.id);
              if(finishDrawForCurrent(s))routeAfterDraw(s);
              break;
            case PHASES.NIGHT:beginMurderPhase(s);break;
            case PHASES.MURDER:{
              const step=currentMurderStep(s);
              if(step==='shortlist')recordMurderShortlist(s,botPickMurderShortlist(s));
              else if(step==='single'||step==='narrow'||step==='narrow-final'){
                const id=step==='single'?botPickMurderTarget(s):botPickFromMurderShortlist(s);
                if(id)recordMurderTarget(s,id,botShouldUseDeceiversChoice(s));
              }else if(step==='veto'){const d=botChooseMurderVeto();recordMurderVeto(s,d,d==='kill'&&botShouldUseDeceiversChoice(s));}
              advanceMurderQueue(s);break;
            }
            case PHASES.DISCUSS:beginVotePhase(s,s.finalBanishmentActive);break;
            case PHASES.VOTE:case PHASES.FINAL_BANISHMENT:
              if(castVote(s,p.id,botPickVoteTarget(s,p.id),botShouldUseDagger(s,p.id)))resolveBanishment(s);break;
            case PHASES.RECRUIT:
              if(currentRecruitStep(s)==='offer')recordRecruitTarget(s,botPickRecruitTarget(s));
              advanceRecruitQueue(s);break;
            case PHASES.RECRUIT_RESPONSE:
              if(currentRecruitResponseStep(s)==='response')recordRecruitResponse(s,botChooseRecruitResponse(s));
              advanceRecruitResponseQueue(s);break;
            case PHASES.FINAL_CIRCLE_DECISION:
              recordFinalCircleDecision(s,p.id,botChooseFinalCircleDecision());
              if(advanceFinalCircleQueue(s))resolveFinalCircleDecision(s);break;
            case PHASES.ELIMINATION:
              if(s.eliminationContext==='final')beginFinalCircleDecision(s);else continueAfterElimination(s);break;
            default:throw Error('unknown phase '+s.phase);
          }
          if(s.prizePot<0||!Number.isFinite(s.prizePot))throw Error('invalid pot');
        }
        if(s.phase!==PHASES.RESULTS)throw Error('game did not finish');
        if(s.plunderResolved)plunders++;
        const gained=Object.values(s.seriesScores).reduce((a,b)=>a+b,0)-before;
        const expected=s.gamePayout.pot+(s.gamePayout.plunderAward?.amount||0);
        if(Math.round(gained*100)!==Math.round(expected*100))throw Error('lost gold '+gained+' '+expected);
        if(game<3){
          const sum=Object.values(s.seriesScores).reduce((a,b)=>a+b,0);
          if(extras.verified && playRobinHood(s,true)){reversals++;if(Math.round(sum*100)!==Math.round(Object.values(s.seriesScores).reduce((a,b)=>a+b,0)*100))throw Error('hood lost gold');}
          startNextGameInSeries(s);
        }
      }
      return {games:3,challenges,plunders,reversals};
    })())`));
    games+=r.games;challenges+=r.challenges;plunders+=r.plunders;reversals+=r.reversals;
  }
  assert.equal(games,180);assert.ok(challenges>0&&plunders>0&&reversals>0);
  console.log(`Simulated ${games} games; ${challenges} challenges, ${plunders} Plunder attempts, ${reversals} reversals`);
});
test('UI markup renders challenge, private action, and only caught public disclosure',()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  const {run,context}=loadEngine();
  const elements=new Map();context.document={getElementById(id){if(!elements.has(id))elements.set(id,{innerHTML:'',insertAdjacentHTML(_,html){this.innerHTML=html+this.innerHTML;}});return elements.get(id);}};
  vm.runInContext(fs.readFileSync('js/ui.js','utf8'),context);
  run("var state=createInitialState();startNewSeries(state,['Al','Bea','Cal'],2,[], 'known',{verified:true,challenges:true});state.phase=PHASES.HAND;state.pendingQueue=[state.players[0].id];state.players[0].hand=[PLUNDER_DEF.id];UI.renderHand(state)");
  assert.match(elements.get('screen-hand').innerHTML,/data-action="queue-plunder"/);
  run("queuePlunder(state,state.players[0].id);UI.renderHand(state)");
  assert.doesNotMatch(elements.get('screen-hand').innerHTML,/data-action="queue-plunder"/);
  run("state.pendingQueue=[];state.prizePot=10;resolvePlunder(state,()=>0.5);state.phase=PHASES.NIGHT;UI.renderPlunderNotice(state)");
  assert.ok(!elements.has('screen-night'));
  run("state.plunderResolved.caught=true;UI.renderPlunderNotice(state)");
  assert.match(elements.get('screen-night').innerHTML,/Plunder exposed/);
  run("state.phase=PHASES.MAIN;state.round=2;state.currentFateCard=null;prepareTeamChallenge(state,0);UI.renderTeamChallenge(state,8000)");
  assert.equal((elements.get('screen-main').innerHTML.match(/data-action="team-answer"/g)||[]).length,4);
  assert.doesNotMatch(elements.get('screen-main').innerHTML,/data-action="begin-draw"/);
});

test('legacy saved challenges resolve the same answer and study window without entering the new bank',()=>{
  const run=game({challenges:true});
  run("state.phase=PHASES.MAIN;state.round=2;state.teamChallenge={id:'tc-7',round:2,started:1000,deadline:46000,choices:['R','M','T','K'],result:null,reward:0};");
  assert.equal(run("currentTeamPuzzle(state).answer"),'R');
  assert.equal(run("resolveTeamChallenge(state,'R',5999)"),false);
  assert.equal(run("resolveTeamChallenge(state,'R',6000)"),true);
  assert.equal(run("state.teamChallenge.reward"),3);
  run("advanceRound(state);advanceRound(state);prepareTeamChallenge(state,9000)");
  assert.match(run("currentTeamPuzzle(state).id"),/^tc2-/);
});
test('new case files vary by category and never repeat while another category remains',()=>{
  const run=game({challenges:true,verified:true});
  run("state.phase=PHASES.MAIN;state.round=2;");
  const results=JSON.parse(run(`JSON.stringify((()=>{
    const seen=[];for(let i=0;i<20;i++){prepareTeamChallenge(state,0);const q=currentTeamPuzzle(state);seen.push([q.id,q.kind]);resolveTeamChallenge(state,q.answer,8000);advanceRound(state);advanceRound(state);}
    return seen;
  })())`));
  assert.equal(new Set(results.map(r=>r[0])).size,20);
  assert.ok(results.every((r,i)=>i===0||r[1]!==results[i-1][1]));
});
