/* ==========================================================================
   THE DECEIVERS — Rendering
   Builds DOM for each screen from the current state. Never mutates game
   state directly — main.js calls engine functions, then calls a render
   function here. Every render function is pure w.r.t. its inputs.
   ========================================================================== */

const UI = {};

/* ---------- Small helpers ---------- */

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function initials(name) {
  const trimmed = String(name).trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/);
  return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
}

/* The new raster icon family (replacing these 4 specific inline-SVG
   symbols throughout the app — see the asset-processing note in
   PROJECT_PLAN.md's Interstitials section) is wired in centrally here
   rather than at each of iconUse's ~15 call sites, including the ones
   that go through passPrompt's shared template: every existing call that
   happens to reference one of these 4 icon ids automatically renders the
   new artwork with zero changes needed at the call site itself, and
   every other icon id keeps using the inline SVG sprite exactly as
   before. ICONS.compass is the one of these 4 not tied to a specific
   Fortune card — it's the ceremonial "Gather Everyone"/ready-bell icon. */
const RASTER_ICONS = {
  [ICONS.hoodedFigure]: 'assets/brand/icons/hooded-figure.png?v=202610072037',
  [ICONS.shield]: 'assets/brand/icons/shield.png?v=202610072037',
  [ICONS.dagger]: 'assets/brand/icons/dagger.png?v=202610072037',
  [ICONS.compass]: 'assets/brand/icons/compass-medallion.png?v=202610072037',
};

function iconUse(id, cls) {
  const raster = RASTER_ICONS[id];
  if (raster) {
    return `<img class="${cls || 'icon'}" src="${raster}" alt="" draggable="false">`;
  }
  return `<svg class="${cls || 'icon'}" aria-hidden="true"><use href="#${id}"></use></svg>`;
}

function cardStatic(symbolId, extraClass) {
  return `<div class="card ${extraClass || ''}"><svg viewBox="0 0 200 280" style="width:100%;height:100%;display:block;border-radius:14px;"><use href="#${symbolId}"></use></svg></div>`;
}

function cardFlip(backSymbol, frontSymbol, extraClass, cardId) {
  return `<div class="card ${extraClass || ''}" ${cardId ? `id="${cardId}"` : ''}>
    <div class="card-inner">
      <div class="card-face card-back-face"><svg viewBox="0 0 200 280"><use href="#${backSymbol}"></use></svg></div>
      <div class="card-face card-front-face"><svg viewBox="0 0 200 280"><use href="#${frontSymbol}"></use></svg></div>
    </div>
  </div>`;
}

function screen(name) {
  return document.getElementById(`screen-${name}`);
}

function triggerFlip(cardId) {
  requestAnimationFrame(() => {
    setTimeout(() => {
      const el = document.getElementById(cardId);
      if (el) el.classList.add('flipped');
    }, 60);
  });
}

function meaningBlock(text) {
  return `<div class="pass-overlay-eyebrow" style="margin-top:2px;">What This Means</div>
    <p class="reveal-body" style="font-size:13px;">${text}</p>`;
}

/* Explicit PRIVATE/PUBLIC labeling (issue #2 / audit #1, P0.2): every
   hand-off and announcement screen carries one of these, distinguished by
   icon + text, never colour alone. 'private' always uses passPrompt's own
   lock icon and crimson tone; 'public' always uses the group icon and
   gold tone — the same pairing on every screen that uses it, so the
   badge itself becomes a learned, trustworthy signal rather than one
   more thing to read carefully each time. */
function privacyBadge(kind, playerName) {
  const isPrivate = kind === 'private';
  return `<div class="privacy-badge ${isPrivate ? 'is-private' : 'is-public'}">
    ${iconUse(isPrivate ? ICONS.lock : ICONS.group, 'icon')}
    <span>${isPrivate ? `${escapeHtml(playerName || 'Player')}’s Eyes Only` : 'Public — Everyone Watch'}</span>
  </div>`;
}

function privateScreenHeader(state) {
  const player = currentQueuePlayer(state);
  if (!player) return '';
  let detail = '';
  if (player.role === ROLES.PARIAH.id) {
    detail = `<div class="private-role-note"><strong>You are now the Pariah.</strong><p>${escapeHtml(ROLES.PARIAH.description)}</p></div>`;
  } else if (player.role === ROLES.DECEIVER.id && state.settings.deceiverKnowledge !== 'hidden') {
    const fellows = fellowDeceivers(state, player.id);
    detail = `<div class="private-role-note"><strong>Your fellow Deceivers</strong><p>${fellows.length ? fellows.map(escapeHtml).join(', ') : 'You are the only remaining Deceiver.'}</p></div>`;
  }
  return privacyBadge('private', player.name) + detail;
}

function livingPlayerList(state) {
  return `<div class="living-player-panel"><div class="panel-title">Still in the circle</div><ul class="living-player-list">${livingPlayers(state).map((p) => `<li>${escapeHtml(p.name)}</li>`).join('')}</ul></div>`;
}

function passPrompt({ icon, name, instruction, action, btnLabel, btnClass, artworkKey }) {
  const art = artworkKey ? HANDOFF_ARTWORK[artworkKey] : null;
  return `
    <div class="handoff-screen">
      ${art ? `<div class="handoff-art" style="background-image:url('${art}')"></div>` : ''}
      <div class="reveal-stage fade-in">
        ${privacyBadge('private', name)}
        ${iconUse(icon, 'icon icon-lg')}
        <div class="handoff-text-panel">
          <div class="pass-overlay-eyebrow">Pass the phone to</div>
          <div class="pass-overlay-name">${escapeHtml(name)}</div>
          <p class="pass-overlay-instruction">${instruction}</p>
        </div>
        <button class="btn ${btnClass || 'btn-primary'}" data-action="${action}">${btnLabel}</button>
      </div>
    </div>`;
}

/* ---------- Header ---------- */

UI.updateHeader = function updateHeader(state, publicNight = false) {
  const roundLabel = document.getElementById('roundLabel');
  const phaseLabel = document.getElementById('phaseLabel');
  // The Title screen's approved artwork bakes its own menu/sound/help
  // icons into the image (see UI.renderTitle), so the real header is
  // collapsed to just its safe-area reservation there -- same icons,
  // same taps, just the printed ones instead of a second visible row.
  const header = document.querySelector('.app-header');
  header.classList.toggle('app-header--bare', state.phase === PHASES.TITLE);
  // All queued seats get identical public header treatment, even in secret
  // phases. No role, card, task or decision is ever used to choose the name.
  const privateTurn = !publicNight && [PHASES.REVEAL, PHASES.DRAW, PHASES.HAND,
    PHASES.MURDER, PHASES.VOTE, PHASES.RECRUIT, PHASES.RECRUIT_RESPONSE,
    PHASES.FINAL_CIRCLE_DECISION, PHASES.FINAL_BANISHMENT].includes(state.phase);
  const playerName = privateTurn ? currentQueuePlayer(state)?.name : null;
  const wordmark = header.querySelector('.app-header-wordmark');
  wordmark.textContent = playerName || 'The Deceivers';
  wordmark.classList.toggle('app-header-wordmark--player', !!playerName);
  wordmark.classList.toggle('app-header-wordmark--long', !!playerName && playerName.length > 12);
  wordmark.setAttribute('aria-hidden', playerName ? 'false' : 'true');
  if (state.phase === PHASES.TITLE || state.phase === PHASES.SETUP) {
    // The big .app-header-wordmark above already says "The Deceivers" --
    // repeating it here in the small label would just say it twice in
    // the same glance. Left blank rather than finding something else to
    // fill it with.
    roundLabel.textContent = '';
    phaseLabel.textContent = '';
  } else if (state.phase === PHASES.RESULTS) {
    roundLabel.textContent = 'The Circle Closes';
    phaseLabel.textContent = '';
  } else {
    roundLabel.textContent = `Round ${state.round}`;
    phaseLabel.textContent = PHASE_LABELS[state.phase] || '';
  }
};

/* ---------- 1. Title ---------- */

/* The approved poster (assets/brand/deceivers-title-poster-approved.jpg)
   has its own menu/sound/help icons and NEW GAME / HOW TO PLAY bars
   baked into the artwork itself -- so this renders exactly one visible
   set of controls: the printed ones, with invisible, accessibly-labelled
   hotspot buttons positioned over their printed positions (percentages
   of the 864x1536 source, safely inset from each graphic's own edges).
   The real header icons are hidden while this screen is active (see
   UI.updateHeader) so nothing is ever drawn twice.
   Continue Game has no printed graphic to reuse (the art predates the
   save/continue feature), so when a saved game exists it gets one real,
   clearly-labelled button of its own below the artwork rather than
   silently losing that functionality or mislabelling a printed button. */
UI.renderTitle = function renderTitle(hasSaved) {
  screen('title').innerHTML = `
    <div class="title-art-frame fade-in">
      <img class="title-art-img" src="assets/brand/deceivers-title-poster-approved.jpg?v=202610222100"
        alt="The Deceivers — Ceremony Of Trust And Betrayal. A Mancave Industries / Game Shed production."
        draggable="false">
      <button class="title-hotspot" style="left:1%;top:0.5%;width:11%;height:7.5%;" data-action="title-open-settings" aria-label="Settings menu"></button>
      <button class="title-hotspot" style="left:75%;top:0.5%;width:13%;height:7.5%;" data-action="title-toggle-sound" aria-label="Toggle sound"></button>
      <button class="title-hotspot" style="left:88%;top:0.5%;width:11%;height:7.5%;" data-action="open-help" aria-label="How to play"></button>
      <button class="title-hotspot" style="left:5%;top:78%;width:90%;height:8%;" data-action="new-game" aria-label="New game"></button>
      <button class="title-hotspot" style="left:5%;top:87%;width:90%;height:7.5%;" data-action="open-help" aria-label="How to play"></button>
    </div>
    ${hasSaved ? '<div class="title-continue-wrap"><button class="btn btn-primary btn-block" data-action="continue-game">Continue Game</button></div>' : ''}`;
};

/* ---------- 2. Setup ---------- */

UI.renderSetup = function renderSetup(names, seriesLength, isComputer, deceiverKnowledge, narratorHost = 'victor') {
  const roster = resolveSetupRoster(names, isComputer);
  const deceivers = deceiverCountForPlayers(names.length);
  const computerCount = isComputer.filter(Boolean).length;
  screen('setup').innerHTML = `
    <div class="screen-title-row">Gather the Circle</div>
    <div class="screen-subtitle">Enter a name for each player, or leave it blank to use the suggested name. One shared phone, ${CONFIG.minPlayers}–${CONFIG.maxPlayers} players. Mark a seat Computer to have it play itself with simple random logic.</div>
    <div class="setup-list">
      ${names.map((n, i) => `
        <div class="setup-player-block">
          <div class="setup-row">
            <span class="seat-index">${String(i + 1).padStart(2, '0')}</span>
            <input class="name-input" type="text" data-index="${i}" maxlength="18" placeholder="${escapeHtml(roster.names[i])}" aria-label="Player ${i + 1} name" value="${escapeHtml(n)}" autocomplete="off">
            ${names.length > CONFIG.minPlayers ? `<button class="remove-player-btn" data-action="remove-player" data-index="${i}" aria-label="Remove player">&times;</button>` : ''}
          </div>
          <p class="setup-name-error" id="setup-name-error-${i}" hidden>Use a different name for this player.</p>
          <div class="seat-mode-row">
            <button type="button" class="seat-mode-btn ${!isComputer[i] ? 'active' : ''}" data-action="set-seat-mode" data-index="${i}" data-mode="human">${iconUse(ICONS.person, 'icon-sm')} Human</button>
            <button type="button" class="seat-mode-btn ${isComputer[i] ? 'active' : ''}" data-action="set-seat-mode" data-index="${i}" data-mode="computer">${iconUse(ICONS.settings, 'icon-sm')} Computer</button>
          </div>
        </div>`).join('')}
    </div>
    ${computerCount ? `<p class="setup-hint">${computerCount} computer seat${computerCount > 1 ? 's' : ''} — the phone skips straight past ${computerCount > 1 ? 'them' : 'it'} on ${computerCount > 1 ? 'their' : 'its'} turn.</p>` : ''}
    ${names.length < CONFIG.maxPlayers ? `<button class="add-player-btn" data-action="add-player">${iconUse(ICONS.hoodedFigure, 'icon-sm')} Add Player</button>` : ''}
    <p class="setup-hint">${names.length} players — ${deceivers} Deceiver${deceivers > 1 ? 's' : ''} will be chosen in secret.</p>
    <div class="panel" style="margin-top:6px;">
      <div class="panel-title">How Many Games?</div>
      <div style="display:flex; align-items:center; justify-content:center; gap:20px;">
        <button class="stepper-btn" data-action="dec-series-length" aria-label="Fewer games">−</button>
        <div style="text-align:center;">
          <div class="prize-pot-value" style="font-size:26px;">${seriesLength}</div>
          <div class="prize-pot-label">${seriesLength > 1 ? 'games in the series' : 'game'}</div>
        </div>
        <button class="stepper-btn" data-action="inc-series-length" aria-label="More games">+</button>
      </div>
      ${seriesLength > 1 ? '<p class="small-note" style="margin-top:8px;">Points carry across every game — the Prize Pot is paid out to the winning side each game.</p>' : ''}
    </div>
    <div class="panel" style="margin-top:10px;">
      <div class="panel-title">Deceiver Knowledge</div>
      <div class="seat-mode-row" style="padding-left:0;">
        <button type="button" class="seat-mode-btn ${deceiverKnowledge !== 'hidden' ? 'active' : ''}" data-action="set-deceiver-knowledge" data-mode="known">Known</button>
        <button type="button" class="seat-mode-btn ${deceiverKnowledge === 'hidden' ? 'active' : ''}" data-action="set-deceiver-knowledge" data-mode="hidden">Hidden</button>
      </div>
      <p class="small-note" style="text-align:left; margin-top:8px;">${deceiverKnowledge === 'hidden'
        ? "Deceivers begin without knowing who the others are — only a successful recruitment pact introduces two Deceivers to each other."
        : 'Deceivers privately see their fellow Deceivers (if more than one) during the role reveal.'}</p>
    </div>
    <div class="panel" style="margin-top:10px;">
      <div class="panel-title">Your Narrator</div>
      <p class="small-note">Selected: ${narratorHost === 'original' ? 'Original Mancaveman' : (NarratorHosts.find(narratorHost)?.label || 'Victor')}</p>
      <button type="button" class="btn btn-ghost btn-block" data-action="open-narrator-settings">Choose narrator &amp; test audio</button>
      ${Premium.entry()}
      ${Premium.gameplayEntry(state)}
    </div>
    <div class="panel" style="margin-top:10px;">
      <div class="panel-title">Team Challenges</div>
      <button type="button" class="btn btn-ghost btn-block" aria-pressed="${state.settings.teamChallenges === true}" data-action="toggle-team-challenges">Team challenges: ${state.settings.teamChallenges === true ? 'On' : 'Off'}</button>
      <p class="small-note">Optional 45–60-second case files: crack codes, solve mysteries and test your memory together. Premium adds harder puzzles and Double or Nothing.</p>
    </div>
    <div class="spacer"></div>
    <p id="setup-start-status" class="setup-start-status" role="status" aria-live="polite"></p>
    <button class="btn btn-primary btn-block" data-action="start-game" aria-describedby="setup-start-status">Seal The Roles &amp; Begin</button>`;
  UI.updateSetupValidation(names, isComputer);
};

UI.updateSetupValidation = function updateSetupValidation(names, isComputer) {
  const roster = resolveSetupRoster(names, isComputer);
  const duplicates = new Set(roster.duplicateIndices);
  const status = document.getElementById('setup-start-status');
  if(status) {
    status.classList.toggle('has-error', duplicates.size > 0);
    status.textContent = duplicates.size
      ? 'Players ' + roster.duplicateIndices.map(i => i + 1).join(', ') + ' have duplicate names. Tap Begin to edit them.'
      : roster.emptyCount
        ? 'Blank names use the suggested Player or Computer names when you begin.'
        : 'All players ready. Seal the roles to start.';
  }
  for(const field of document.querySelectorAll('#screen-setup .name-input')) {
    const i = Number(field.dataset.index);
    if(i < 0 || i >= names.length) continue;
    const invalid = duplicates.has(i);
    field.setAttribute('aria-invalid', String(invalid));
    if(invalid) field.setAttribute('aria-describedby', 'setup-name-error-' + i);
    else field.removeAttribute('aria-describedby');
    if(!names[i].trim()) field.placeholder = roster.names[i];
    const hint = document.getElementById('setup-name-error-' + i);
    if(hint) hint.hidden = !invalid;
  }
};

/* ---------- Computer seat auto-turn ----------
   One shared screen for every queue-based phase (Reveal/Draw/Murder/Vote)
   when the current seat is a computer. Content depends only on the player's
   name — never on their secret role or on what the bot decided — so it
   looks identical for the acting Deceiver's computer turn as for any other
   computer seat's turn, matching the human decoy-screen pattern. */
UI.renderComputerTurn = function renderComputerTurn(state, player) {
  screen(state.phase).innerHTML = `
    <div class="reveal-stage fade-in">
      ${iconUse(ICONS.settings, 'icon icon-lg')}
      <div class="pass-overlay-eyebrow">Computer Seat</div>
      <div class="pass-overlay-name">${escapeHtml(player.name)}</div>
      <p class="reveal-body">Taking its turn — no phone needed.</p>
    </div>`;
};

/* ---------- 3. Private Role Reveal ---------- */

UI.renderReveal = function renderReveal(state, tapped) {
  const player = currentQueuePlayer(state);
  if (!player) return;
  const role = Object.values(ROLES).find((r) => r.id === player.role) || ROLES.LOYAL;

  if (!tapped) {
    screen('reveal').innerHTML = passPrompt({
      icon: ICONS.hoodedFigure,
      name: player.name,
      instruction: `Hand the phone to <strong>${escapeHtml(player.name)}</strong> now and look away — no one else should see this screen. Once it's in their hands, they tap below.`,
      action: 'tap-reveal',
      btnLabel: 'Reveal My Role',
      artworkKey: 'reveal',
    });
    return;
  }

  screen('reveal').innerHTML = `
    <div class="reveal-stage">
      ${privateScreenHeader(state)}
      ${cardFlip(CARD_FRAMES.back, role.symbol, 'card-lg', 'revealCard')}
      ${meaningBlock(role.description)}
      <button class="btn btn-confirm btn-block" data-action="confirm-reveal">Hide My Role &amp; Pass The Phone</button>
    </div>`;
  triggerFlip('revealCard');
};

/* ---------- 4. Main hub ---------- */

UI.renderMain = function renderMain(state) {
  const living = livingPlayers(state);
  const seriesNote = state.seriesLength > 1 ? `Game ${state.seriesGame} of ${state.seriesLength} — ` : '';
  const completedPuzzle = state.teamChallenge?.result ? currentTeamPuzzle(state) : null;
  screen('main').innerHTML = `
    ${privacyBadge('public')}
    <div class="screen-title-row">${state.finalCircleActive ? 'The Final Circle' : `Round ${state.round}`}</div>
    <div class="screen-subtitle">${seriesNote}${living.length} remain in the circle.</div>
    <div class="prize-pot-panel">
      ${iconUse(ICONS.coin, 'icon icon-lg')}
      <div><div class="prize-pot-value">${state.prizePot}</div><div class="prize-pot-label">Prize Pot</div></div>
      ${iconUse(ICONS.coin, 'icon icon-lg')}
    </div>
    ${state.teamChallenge?.result ? `<div class="panel" role="status"><div class="panel-title">Team Challenge — ${state.teamChallenge.result === 'correct' ? '+'+state.teamChallenge.reward+' gold' : state.teamChallenge.result === 'timeout' ? 'Time expired' : 'Incorrect'}</div><p class="small-note">Answer: <strong>${escapeHtml(completedPuzzle?.answer || '')}</strong>. ${state.teamChallenge.reward ? 'The pot grows.' : 'The pot is unchanged.'}</p>${completedPuzzle?.explanation ? `<p class="challenge-solution">${escapeHtml(completedPuzzle.explanation)}</p>` : ''}</div>` : ''}
    <div class="player-list">
      ${state.players.map((p) => `
        <div class="player-row ${p.alive ? '' : 'eliminated'}">
          <div class="player-avatar">${initials(p.name)}</div>
          <div class="player-name">${escapeHtml(p.name)}${p.isComputer ? ' <span class="small-note">(Computer)</span>' : ''}</div>
          <div class="player-meta">${p.alive ? (p.hand.length ? `${p.hand.length} card${p.hand.length > 1 ? 's' : ''}` : '') : 'Out'}</div>
          ${!p.alive ? iconUse(ICONS.skull, 'player-badge') : ''}
        </div>`).join('')}
    </div>
    <div class="spacer"></div>
    ${state.finalCircleActive ? `
      <div class="panel">
        <div class="panel-title">The Final Circle</div>
        <p class="small-note" style="text-align:left;">Few enough remain that every round from here is private: each of you secretly chooses End Game or Banish Again. It takes just one Banish Again to force another vote, and no one's allegiance is revealed again until only two remain.</p>
      </div>` : ''}
    <button class="btn btn-primary btn-block" data-action="${state.finalCircleActive ? 'begin-final-circle' : 'begin-draw'}" style="margin-top:14px;">${state.finalCircleActive ? 'Enter The Final Circle' : 'Begin Draw Phase'}</button>`;
};

/* ---------- 6.5. Final Circle: End Game / Banish Again (secret per-player decision) ---------- */

UI.renderFinalCircleDecision = function renderFinalCircleDecision(state, tapped) {
  const player = currentQueuePlayer(state);
  if (!player) return;

  if (!tapped) {
    screen('finalCircleDecision').innerHTML = passPrompt({
      icon: ICONS.compass,
      name: player.name,
      instruction: `Hand the phone to <strong>${escapeHtml(player.name)}</strong> now and look away — this choice is private. Once ready, they tap below.`,
      action: 'tap-final-circle-decision',
      btnLabel: "I'm Ready To Decide",
      btnClass: 'btn-danger',
      artworkKey: 'finalCircleDecision',
    });
    return;
  }

  const living = livingPlayers(state).length;
  screen('finalCircleDecision').innerHTML = `
    ${privateScreenHeader(state)}
    <div class="screen-title-row">The Final Circle</div>
    <div class="screen-subtitle">${living} remain. ${escapeHtml(player.name)}, decide in silence.</div>
    <p class="reveal-body">Choose <strong>End Game</strong> to stop here and reveal every role now, or <strong>Banish Again</strong> to force one more vote. It only takes one Banish Again among the circle to force a vote — no one will ever know who chose what.</p>
    <div class="spacer"></div>
    <button class="btn btn-confirm btn-block" data-action="choose-end-game" style="margin-bottom:10px;">End Game</button>
    <button class="btn btn-danger btn-block" data-action="choose-banish-again">Banish Again</button>
    <p class="small-note" style="margin-top:14px;">After deciding, hide your choice and pass the phone to the next player.</p>`;
};

/* ---------- 5. Card Draw ---------- */

UI.renderDraw = function renderDraw(state, tapped) {
  const player = currentQueuePlayer(state);
  if (!player) return;

  if (!tapped) {
    screen('draw').innerHTML = passPrompt({
      icon: ICONS.hourglass,
      name: player.name,
      instruction: `Hand the phone to <strong>${escapeHtml(player.name)}</strong> now and look away — their card is their own business. Once it's in their hands, they tap below to draw.`,
      action: 'tap-draw',
      btnLabel: 'Draw A Card',
      artworkKey: 'draw',
    });
    return;
  }

  const result = state.lastDrawResult;
  const def = result.def;
  screen('draw').innerHTML = `
    <div class="reveal-stage">
      ${privateScreenHeader(state)}
      ${cardFlip(CARD_FRAMES.back, def.symbol, 'card-lg', 'drawCard')}
      <p class="reveal-body">${result.wentToPot
        ? `<strong>${escapeHtml(player.name)}</strong> drew ${def.name} — <strong>${def.value} gold</strong> added to the Prize Pot!`
        : `<strong>${escapeHtml(player.name)}</strong> drew ${def.name} and keeps it.`}</p>
      ${result.wentToPot ? '' : meaningBlock(def.description)}
      <button class="btn btn-confirm btn-block" data-action="confirm-draw">Continue To My Hand</button>
    </div>`;
  triggerFlip('drawCard');
};

/* ---------- 6. Hand Selection ---------- */

UI.renderHand = function renderHand(state) {
  const player = currentQueuePlayer(state);
  if (!player) return;

  screen('hand').innerHTML = `
    ${privateScreenHeader(state)}
    <div class="screen-title-row">${escapeHtml(player.name)}'s Hand</div>
    <div class="screen-subtitle">Your held cards — what each one means:</div>
    <p class="small-note">Still just for you — keep the screen down until you're ready to pass it on.</p>
    <div class="hand-scroll">
      ${player.hand.length === 0 ? '<div class="hand-empty">No cards held.</div>' : player.hand.map((cardId) => {
        const def = cardDefById(cardId);
        return `<div class="hand-card-wrap">
          ${cardStatic(def.symbol)}
          <span class="hand-card-name">${def.name}</span>
          <span class="hand-card-desc">${def.description}</span>
          ${cardId===PLUNDER_DEF.id ? (canQueuePlunder(state,player.id) ?
            '<button type="button" class="btn btn-ghost btn-block" data-action="queue-plunder">Secretly attempt Plunder</button>' :
            '<p class="small-note">Attempt committed or card spent.</p>') : ''}
        </div>`;
      }).join('')}
    </div>
    <div class="spacer"></div>
    <button class="btn btn-primary btn-block" data-action="continue-from-hand">Done — Pass The Phone</button>`;
};

/* ---------- 7. Night ---------- */

UI.renderNight = function renderNight(state, defOverride) {
  // defOverride: Recruit or Die shows this same screen with the Murder
  // card's text (see main.js render) so the round looks ordinary.
  const def = defOverride || cardDefById(state.currentFateCard);
  screen('night').innerHTML = `
    <div class="reveal-stage fade-in">
      ${privacyBadge('public')}
      ${iconUse(ICONS.skull, 'icon icon-lg flicker')}
      <div class="pass-overlay-eyebrow">Tonight's Fate</div>
      <h2 class="reveal-headline">Murder</h2>
      <p class="reveal-body">${def.description} The phone will now pass to every living player, one at a time. Almost everyone will see an empty screen with nothing to do — that's normal and expected, not a glitch; it's what keeps the Deceiver hidden. Stay silent and don't react either way, whether you had a task or not.</p>
      <button class="btn btn-danger btn-block" data-action="proceed-to-murder">Begin The Night</button>
    </div>`;
};

/* ---------- Open Discussion (before every Banishment Vote) ---------- */

UI.renderDiscuss = function renderDiscuss(state, announced, secondsLeft) {
  const isFinal = state.finalBanishmentActive;

  // Closing beat once the clock runs out: the crescendo/voice line (if
  // sound is on) plays under this, then main.js moves on once it's done.
  // No button here on purpose — it's a timed ceremony beat, not something
  // to tap through, so the line never gets cut off mid-sentence.
  if (announced) {
    screen('discuss').innerHTML = `
      <div class="reveal-stage fade-in">
        ${privacyBadge('public')}
        ${iconUse(ICONS.skull, 'icon icon-lg flicker')}
        <h2 class="reveal-headline">The Time For Talk Is Over</h2>
        <p class="reveal-body">Voting begins now.</p>
      </div>`;
    return;
  }

  const mins = Math.floor(Math.max(0, secondsLeft) / 60);
  const secs = Math.max(0, secondsLeft) % 60;
  const clock = `${mins}:${String(secs).padStart(2, '0')}`;

  screen('discuss').innerHTML = `
    <div class="reveal-stage fade-in">
      ${privacyBadge('public')}
      ${iconUse(ICONS.vote, 'icon icon-lg')}
      <div class="pass-overlay-eyebrow">${isFinal ? 'The Final Circle' : "Tonight's Fate"}</div>
      <h2 class="reveal-headline">${isFinal ? 'The Final Circle Vote' : 'Banishment Vote'}</h2>
      <p class="reveal-body">Put the phone down in the middle of the table. This is the part where you all talk — accuse, defend, point fingers, ask questions, out loud, as a group. Nothing on this screen is private.${isFinal ? " No one's allegiance will be revealed once this vote is cast — only when the Final Circle itself ends." : ''}</p>
      <div class="prize-pot-panel" style="margin-top:6px;">
        <div><div class="prize-pot-value">${clock}</div><div class="prize-pot-label">Time Left To Discuss</div></div>
      </div>
      ${livingPlayerList(state)}
      <p class="small-note">Voting begins automatically when the clock runs out.</p>
      <button class="btn btn-ghost btn-sm" data-action="begin-vote-now" style="margin-top:4px;">Everyone's Ready — Skip Ahead</button>
      <a href="${CONFIG.spotifyPlaylistUrl}" data-action="open-playlist" target="_blank" rel="noopener noreferrer" style="display:block; margin-top:10px; border-radius:10px; overflow:hidden; line-height:0;">
        <img src="assets/brand/listen-on-spotify.jpg" alt="Listen to our Deceitful playlist on Spotify" style="width:100%; height:auto; display:block;">
      </a>
      <p class="small-note" style="margin-top:6px;">Playlist mode mixes narration with your music. Keep the music low enough to hear the narrator.</p>
    </div>`;
};

/* ---------- 8. Murder Selection (every player takes a turn) ---------- */

/* Shared by the 'single', 'narrow', and 'narrow-final' steps below — a
   target grid plus (where offered) the Deceiver's Choice checkbox, over
   whichever candidate list and confirm action the step calls for. */
function murderTargetGrid(state, { targets, selectedId, subtitle, canUseChoice, useChoice, confirmAction, confirmLabel, selectAction }) {
  return `
    ${privateScreenHeader(state)}
    <div class="screen-title-row">Choose A Victim</div>
    <div class="screen-subtitle">${subtitle}</div>
    <div class="target-grid">
      ${targets.map((p) => `
        <button class="target-card ${selectedId === p.id ? 'selected' : ''}" data-action="${selectAction}" data-id="${p.id}">
          <div class="player-avatar">${initials(p.name)}</div>
          <span>${escapeHtml(p.name)}</span>
        </button>`).join('')}
    </div>
    ${canUseChoice ? `
      <label class="rule-row" style="margin-top:16px;">
        <input type="checkbox" id="dcToggle" ${useChoice ? 'checked' : ''}>
        <span>Play Deceiver's Choice — cancel a Shield in play</span>
      </label>` : ''}
    <p class="small-note" style="margin-top:14px;">Once confirmed, hide the screen and pass the phone to the next player like everyone else.</p>
    <div class="spacer"></div>
    <button class="btn btn-danger btn-block" data-action="${confirmAction}" ${selectedId ? '' : 'disabled'}>${confirmLabel}</button>`;
}

UI.renderMurder = function renderMurder(state, tapped, selectedId, useChoice, shortlistSelection) {
  const player = currentQueuePlayer(state);
  if (!player) return;

  if (!tapped) {
    screen('murder').innerHTML = passPrompt({
      icon: ICONS.candle,
      name: player.name,
      instruction: `Hand the phone to <strong>${escapeHtml(player.name)}</strong> now. No talking. Once ready, they tap below.`,
      action: 'tap-murder-turn',
      btnLabel: 'My Turn',
      btnClass: 'btn-danger',
      artworkKey: 'murder',
    });
    return;
  }

  const step = currentMurderStep(state);

  if (!step) {
    screen('murder').innerHTML = `
      <div class="reveal-stage">
        ${privateScreenHeader(state)}
        ${iconUse(ICONS.candle, 'icon icon-lg flicker')}
        <h2 class="reveal-headline">Nothing To Do</h2>
        <p class="reveal-body">There's no task for you this turn. Hide the screen and pass the phone to the next player.</p>
        <button class="btn btn-confirm btn-block" data-action="confirm-murder-turn">Continue</button>
      </div>`;
      return;
  }

  if (step === 'single') {
    const canUseChoice = currentMurderDeciderHoldsChoiceCard(state);
    screen('murder').innerHTML = murderTargetGrid(state, {
      targets: eligibleMurderTargets(state),
      selectedId,
      subtitle: "Deceivers, select tonight's target in silence.",
      canUseChoice, useChoice,
      confirmAction: 'confirm-murder-turn', confirmLabel: 'Confirm Target',
      selectAction: 'select-murder-target',
    });
    if (canUseChoice) {
      document.getElementById('dcToggle').addEventListener('change', (e) => {
        main_onToggleDeceiversChoice(e.target.checked);
      });
    }
    return;
  }

  if (step === 'shortlist') {
    const targets = eligibleMurderTargets(state);
    const selection = shortlistSelection || [];
    screen('murder').innerHTML = `
      ${privateScreenHeader(state)}
      <div class="screen-title-row">Shortlist Two Victims</div>
      <div class="screen-subtitle">Choose two players. Your fellow Deceiver will decide between them.</div>
      <div class="target-grid">
        ${targets.map((p) => `
          <button class="target-card ${selection.includes(p.id) ? 'selected' : ''}" data-action="select-murder-shortlist-target" data-id="${p.id}">
            <div class="player-avatar">${initials(p.name)}</div>
            <span>${escapeHtml(p.name)}</span>
          </button>`).join('')}
      </div>
      <p class="small-note" style="margin-top:14px;">Once confirmed, hide the screen and pass the phone to the next player like everyone else.</p>
      <div class="spacer"></div>
      <button class="btn btn-danger btn-block" data-action="confirm-murder-shortlist" ${selection.length === 2 ? '' : 'disabled'}>Confirm Shortlist</button>`;
    return;
  }

  if (step === 'narrow' || step === 'narrow-final') {
    const canUseChoice = step === 'narrow-final' && currentMurderDeciderHoldsChoiceCard(state);
    screen('murder').innerHTML = murderTargetGrid(state, {
      targets: shortlistedMurderTargets(state),
      selectedId,
      subtitle: "Your fellow Deceiver has shortlisted two players. Choose who it will be.",
      canUseChoice, useChoice,
      confirmAction: 'confirm-murder-narrow', confirmLabel: 'Confirm Target',
      selectAction: 'select-murder-narrow-target',
    });
    if (canUseChoice) {
      document.getElementById('dcToggle').addEventListener('change', (e) => {
        main_onToggleDeceiversChoice(e.target.checked);
      });
    }
    return;
  }

  if (step === 'veto') {
    const target = findPlayer(state, state.murderDecision.narrowedTargetId);
    const canUseChoice = currentMurderDeciderHoldsChoiceCard(state);
    screen('murder').innerHTML = `
      <div class="reveal-stage">
        ${privateScreenHeader(state)}
        ${iconUse(ICONS.candle, 'icon icon-lg flicker')}
        <h2 class="reveal-headline">Your Fellow Deceiver Has Chosen</h2>
        <p class="reveal-body">They want to kill <strong>${escapeHtml(target ? target.name : '')}</strong>. Confirm the kill, or save them instead.</p>
        ${canUseChoice ? `
          <label class="rule-row" style="margin-top:4px; text-align:left;">
            <input type="checkbox" id="dcToggle" ${useChoice ? 'checked' : ''}>
            <span>Play Deceiver's Choice — cancel a Shield in play</span>
          </label>` : ''}
        <div class="spacer"></div>
        <button class="btn btn-danger btn-block" data-action="murder-veto-kill" style="margin-bottom:10px;">Kill Them</button>
        <button class="btn btn-confirm btn-block" data-action="murder-veto-save">Save Them</button>
      </div>`;
    if (canUseChoice) {
      document.getElementById('dcToggle').addEventListener('change', (e) => {
        main_onToggleDeceiversChoice(e.target.checked);
      });
    }
  }
};

/* ---------- 8.5. Recruit or Die (a private two-player exchange, never a
   public event — see engine.js's "Recruit or Die" section) ---------- */

UI.renderRecruit = function renderRecruit(state, tapped, selectedId, confirmed) {
  const player = currentQueuePlayer(state);
  if (!player) return;

  // Third step of every turn, mirroring the Draw pass's Hand screen so the
  // pass takes the same three taps as a Draw pass (secrecy fix).
  if (tapped && confirmed) {
    screen('recruit').innerHTML = `
      ${privateScreenHeader(state)}
      <div class="screen-title-row">${escapeHtml(player.name)}'s Hand</div>
      <div class="screen-subtitle">Your held cards — what each one means:</div>
      <p class="small-note">Still just for you — keep the screen down until you're ready to pass it on.</p>
      <div class="hand-scroll">
        ${player.hand.length === 0 ? '<div class="hand-empty">No cards held.</div>' : player.hand.map((cardId) => {
          const def = cardDefById(cardId);
          return `<div class="hand-card-wrap">
            ${cardStatic(def.symbol)}
            <span class="hand-card-name">${def.name}</span>
            <span class="hand-card-desc">${def.description}</span>
          </div>`;
        }).join('')}
      </div>
      <div class="spacer"></div>
      <button class="btn btn-primary btn-block" data-action="recruit-pass-on">Done — Pass The Phone</button>`;
    return;
  }

  if (!tapped) {
    screen('recruit').innerHTML = passPrompt({
      icon: ICONS.hoodedFigure,
      name: player.name,
      instruction: `Hand the phone to <strong>${escapeHtml(player.name)}</strong> now. No talking. Once ready, they tap below.`,
      action: 'tap-recruit',
      btnLabel: 'My Turn',
      btnClass: 'btn-danger',
      artworkKey: 'recruit',
    });
    return;
  }

  // Full-table queue pass, mirroring Murder: only the recruiting
  // Deceiver's turn (currentRecruitStep === 'offer') shows real content —
  // every other living player sees the identical content-free turn Murder
  // already uses, so the phone's path around the table never shows who
  // the recruiter is.
  if (currentRecruitStep(state) !== 'offer') {
    screen('recruit').innerHTML = `
      <div class="reveal-stage">
        ${privateScreenHeader(state)}
        ${iconUse(ICONS.hoodedFigure, 'icon icon-lg flicker')}
        <h2 class="reveal-headline">Nothing To Do</h2>
        <p class="reveal-body">There's no task for you this turn. Hide the screen and pass the phone to the next player.</p>
        <button class="btn btn-confirm btn-block" data-action="confirm-recruit-turn">Continue</button>
      </div>`;
    return;
  }

  const targets = eligibleRecruitTargets(state);
  screen('recruit').innerHTML = `
    ${privateScreenHeader(state)}
    <div class="screen-title-row">Recruit Or Die</div>
    <div class="screen-subtitle">Choose one Loyal player to secretly approach.</div>
    <div class="target-grid">
      ${targets.map((p) => `
        <button class="target-card ${selectedId === p.id ? 'selected' : ''}" data-action="select-recruit-target" data-id="${p.id}">
          <div class="player-avatar">${initials(p.name)}</div>
          <span>${escapeHtml(p.name)}</span>
        </button>`).join('')}
    </div>
    <p class="small-note" style="margin-top:14px;">If they refuse without a Shield, they will not survive the night. Once confirmed, hide the screen and pass the phone to the next player like everyone else.</p>
    <div class="spacer"></div>
    <button class="btn btn-danger btn-block" data-action="confirm-recruit-turn" ${selectedId ? '' : 'disabled'}>Confirm Choice</button>`;
};

UI.renderRecruitResponse = function renderRecruitResponse(state, tapped, joinConfirmed, pendingResponse) {
  const player = currentQueuePlayer(state);
  if (!player) return;

  if (!tapped) {
    screen('recruitResponse').innerHTML = passPrompt({
      icon: ICONS.hoodedFigure,
      name: player.name,
      instruction: `Hand the phone to <strong>${escapeHtml(player.name)}</strong> now and look away — no one else should see this screen. Once it's in their hands, they tap below.`,
      action: 'tap-recruit-response',
      btnLabel: 'My Turn',
      artworkKey: 'recruitResponse',
    });
    return;
  }

  // Full-table queue pass, mirroring Murder: only the chosen target's
  // turn (currentRecruitResponseStep === 'response') shows real content —
  // every other living player, including the recruiter, sees the
  // identical content-free turn.
  if (currentRecruitResponseStep(state) !== 'response') {
    screen('recruitResponse').innerHTML = `
      <div class="reveal-stage">
        ${privateScreenHeader(state)}
        ${iconUse(ICONS.hoodedFigure, 'icon icon-lg flicker')}
        <h2 class="reveal-headline">Nothing To Do</h2>
        <p class="reveal-body">There's no task for you this turn. Hide the screen and pass the phone to the next player.</p>
        <button class="btn btn-confirm btn-block" data-action="confirm-recruit-response-turn">Continue</button>
      </div>`;
    return;
  }

  if (joinConfirmed) {
    // A played Deceiver's Choice removes the recruiter from the team in this
    // same resolution, so they're never a "fellow Deceiver" here even
    // though their role field hasn't actually flipped yet at this
    // pre-confirm point (same anticipatory-UI timing an ordinary join
    // already relies on below) -- an ordinary join is the only path
    // where the recruiter is still truly a fellow Deceiver afterward.
    const fellows = pendingResponse === 'swap' ? [] : fellowDeceivers(state, player.id);
    const fellowText = fellows.length
      ? `<br><br>Your fellow Deceiver${fellows.length > 1 ? 's' : ''}: <strong>${fellows.map(escapeHtml).join(', ')}</strong>`
      : '';
    screen('recruitResponse').innerHTML = `
      <div class="reveal-stage">
        ${privateScreenHeader(state)}
        ${iconUse(ICONS.hoodedFigure, 'icon icon-lg')}
        <h2 class="reveal-headline">You Are Now A Deceiver</h2>
        ${meaningBlock(`${ROLES.DECEIVER.description}${fellowText}`)}
        <div class="spacer"></div>
        <button class="btn btn-confirm btn-block" data-action="confirm-recruit-join">Hide This &amp; Pass The Phone On</button>
      </div>`;
    return;
  }

  const canPlayChoice = currentRecruitTargetHoldsChoiceCard(state);
  screen('recruitResponse').innerHTML = `
    <div class="reveal-stage">
      ${privateScreenHeader(state)}
      ${iconUse(ICONS.hoodedFigure, 'icon icon-lg')}
      <h2 class="reveal-headline">A Deceiver Has Approached You</h2>
      <p class="reveal-body">In secret, one of the Deceivers offers you a place among them. Choose now — no one else will ever know this moment happened.</p>
      ${meaningBlock(`<strong>Join Us:</strong> you become a Deceiver yourself, starting tonight — hidden among the table, working to help the Deceivers win. No one dies tonight. <strong>Refuse:</strong> you are murdered tonight instead, unless you're holding a Shield.${canPlayChoice ? " <strong>Play Deceiver's Choice:</strong> you take the Deceiver role. You both survive, and the card is spent." : ''}`)}
      <div class="spacer"></div>
      <button class="btn btn-confirm btn-block" data-action="recruit-join" style="margin-bottom:10px;">Join Us</button>
      <button class="btn btn-danger btn-block" data-action="recruit-refuse" ${canPlayChoice ? 'style="margin-bottom:10px;"' : ''}>Refuse</button>
      ${canPlayChoice ? `<button class="btn btn-ghost btn-block" data-action="recruit-play-choice">Play Deceiver's Choice</button>` : ''}
      <p class="small-note" style="margin-top:14px;">Hide the screen and pass the phone to the next player once you've chosen, same as everyone else.</p>
    </div>`;
};

/* ---------- 9. Banishment Vote / Final Banishment ---------- */

UI.renderVote = function renderVote(state, tapped, selectedId, useDagger) {
  const isFinal = state.finalBanishmentActive;
  const voter = currentQueuePlayer(state);
  if (!voter) return;
  const container = isFinal ? screen('finalBanishment') : screen('vote');

  if (!tapped) {
    container.innerHTML = passPrompt({
      icon: ICONS.vote,
      name: voter.name,
      instruction: `Hand the phone to <strong>${escapeHtml(voter.name)}</strong> now and look away — votes are private. ${isFinal ? "No one's allegiance will be revealed when this vote is cast; once ready, they tap below." : 'Once ready, they tap below to vote.'}`,
      action: 'tap-vote',
      btnLabel: "I'm Ready To Vote",
      btnClass: isFinal ? 'btn-danger' : 'btn-primary',
      artworkKey: 'vote',
    });
    return;
  }

  const targets = eligibleVoteTargets(state, voter.id);
  const hasDagger = voter.hand.includes('dagger');
  container.innerHTML = `
    ${privateScreenHeader(state)}
    <div class="screen-title-row">${isFinal ? 'The Final Circle Vote' : 'Banishment Vote'}</div>
    <div class="screen-subtitle">${escapeHtml(voter.name)}, choose who to banish.</div>
    ${livingPlayerList(state)}
    <div class="target-grid">
      ${targets.map((p) => `
        <button class="target-card ${selectedId === p.id ? 'selected' : ''}" data-action="select-vote-target" data-id="${p.id}">
          <div class="player-avatar">${initials(p.name)}</div>
          <span>${escapeHtml(p.name)}</span>
        </button>`).join('')}
    </div>
    ${hasDagger ? `
      <label class="rule-row" style="margin-top:16px;">
        <input type="checkbox" id="daggerToggle" ${useDagger ? 'checked' : ''}>
        <span>Play Dagger — +1 vote weight</span>
      </label>` : ''}
    <p class="small-note" style="margin-top:14px;">After casting, hide your choice and pass the phone to the next voter.</p>
    <div class="spacer"></div>
    <button class="btn ${isFinal ? 'btn-danger' : 'btn-confirm'} btn-block" data-action="confirm-vote" ${selectedId ? '' : 'disabled'}>Cast Vote</button>`;

  if (hasDagger) {
    document.getElementById('daggerToggle').addEventListener('change', (e) => {
      main_onToggleDagger(e.target.checked);
    });
  }
};

/* ---------- 10. Elimination Reveal ---------- */

UI.renderElimination = function renderElimination(state, revealed) {
  const context = state.eliminationContext;

  // Stage 1: an unmissable, unambiguous "everyone needs to see this" beat —
  // distinct from every private per-player turn that came before it — before
  // the actual outcome is shown.
  if (!revealed) {
    const eventLabel = context === 'quiet' ? 'the night' : context === 'night' ? 'the night' : 'the vote';
    screen('elimination').innerHTML = `
      <div class="reveal-stage fade-in">
        ${privacyBadge('public')}
        ${iconUse(ICONS.compass, 'icon icon-lg')}
        <div class="pass-overlay-eyebrow">Gather Everyone</div>
        <h2 class="reveal-headline">The Circle Must See This</h2>
        <p class="reveal-body">Bring the phone to the middle of the table. Everyone should be watching — no side conversations, no looking away — before ${eventLabel}'s outcome is shown.</p>
        <button class="btn btn-confirm btn-block" data-action="reveal-elimination">Reveal What Happened</button>
      </div>`;
    return;
  }

  let body = '';

  if (context === 'quiet') {
    body = `
      <div class="reveal-stage">
        ${iconUse(ICONS.candle, 'icon icon-lg flicker')}
        <h2 class="reveal-headline">A Quiet Night</h2>
        <p class="reveal-body">No blade was drawn. The circle wakes unharmed.</p>
        <button class="btn btn-confirm btn-block" data-action="continue-elimination">Continue</button>
      </div>`;
  } else if (context === 'night') {
    const r = state.nightResult;
    if (r.protected) {
      body = `
        <div class="reveal-stage">
          ${iconUse(ICONS.shield, 'icon icon-lg')}
          <h2 class="reveal-headline">${escapeHtml(r.name)} Was Targeted</h2>
          <p class="reveal-body">A Shield protected them. They survive the night.</p>
          <button class="btn btn-confirm btn-block" data-action="continue-elimination">Continue</button>
        </div>`;
    } else {
      const victim = findPlayer(state, r.targetId);
      const role = victim.role === ROLES.DECEIVER.id ? ROLES.DECEIVER : ROLES.LOYAL;
      body = `
        <div class="reveal-stage">
          ${iconUse(ICONS.skull, 'icon icon-lg')}
          <h2 class="reveal-headline">${escapeHtml(r.name)} Was Murdered</h2>
          ${cardFlip(CARD_FRAMES.back, role.symbol, '', 'elimCard')}
          <p class="reveal-body">They were... <strong>${role.label}</strong>.</p>
          <button class="btn btn-confirm btn-block" data-action="continue-elimination">Continue</button>
        </div>`;
    }
  } else if (context === 'final') {
    // Final Circle banishment: same ceremony, but allegiance stays hidden
    // — see engine.js's "Final Circle" section. No cardFlip, no role line.
    const v = state.voteResult;
    if (v.tie || !v.banishedId) {
      body = `
        <div class="reveal-stage">
          ${iconUse(ICONS.vote, 'icon icon-lg')}
          <h2 class="reveal-headline">The Vote Is Tied</h2>
          <p class="reveal-body">No one is banished this round.</p>
          <button class="btn btn-confirm btn-block" data-action="continue-elimination">Continue</button>
        </div>`;
    } else {
      const banished = findPlayer(state, v.banishedId);
      body = `
        <div class="reveal-stage">
          ${iconUse(ICONS.vote, 'icon icon-lg')}
          <h2 class="reveal-headline">${escapeHtml(banished.name)} Is Banished</h2>
          <p class="reveal-body">Their allegiance stays hidden — for now.</p>
          <button class="btn btn-confirm btn-block" data-action="continue-elimination">Continue</button>
        </div>`;
    }
  } else {
    const v = state.voteResult;
    if (v.tie || !v.banishedId) {
      body = `
        <div class="reveal-stage">
          ${iconUse(ICONS.vote, 'icon icon-lg')}
          <h2 class="reveal-headline">The Vote Is Tied</h2>
          <p class="reveal-body">No one is banished this round.</p>
          <button class="btn btn-confirm btn-block" data-action="continue-elimination">Continue</button>
        </div>`;
    } else {
      const banished = findPlayer(state, v.banishedId);
      // Public eliminations disclose only active Deceiver vs non-Deceiver;
      // the Pariah's special status stays private until final results.
      const role = banished.role === ROLES.DECEIVER.id ? ROLES.DECEIVER : ROLES.LOYAL;
      body = `
        <div class="reveal-stage">
          ${iconUse(ICONS.vote, 'icon icon-lg')}
          <h2 class="reveal-headline">${escapeHtml(banished.name)} Is Banished</h2>
          ${cardFlip(CARD_FRAMES.back, role.symbol, '', 'elimCard')}
          <p class="reveal-body">They were... <strong>${role.label}</strong>.</p>
          <button class="btn btn-confirm btn-block" data-action="continue-elimination">Continue</button>
        </div>`;
    }
  }

  screen('elimination').innerHTML = privacyBadge('public') + body;
  triggerFlip('elimCard');
};

/* ---------- 12. Results ---------- */

UI.renderResults = function renderResults(state) {
  const winnerRole = state.winner === ROLES.DECEIVER.id ? ROLES.DECEIVER : ROLES.LOYAL;
  const payout = state.gamePayout || { pot: 0, share: 0, recipients: [] };
  const isLastGame = state.seriesGame >= state.seriesLength;
  const seriesActive = state.seriesLength > 1;

  const payoutLine = payout.allocations
    ? payout.allocations.map((p) => `<strong>${escapeHtml(p.name)}</strong> gets <strong>${p.amount} gold</strong>${p.role === ROLES.PARIAH.id ? ' — the Pariah’s quarter share.' : '.'}`).join('<br>')
    : payout.recipients.length
      ? `<strong>${payout.recipients.map(escapeHtml).join(', ')}</strong> ${payout.recipients.length > 1 ? 'each get' : 'gets'} <strong>${payout.share} gold</strong>.`
      : 'No one survived to claim the pot.';

  const leaderboard = Object.entries(state.seriesScores).sort((a, b) => b[1] - a[1]);

  screen('results').innerHTML = `
    ${privacyBadge('public')}
    <div class="winner-banner scale-in">
      <h2>${winnerRole === ROLES.DECEIVER ? 'The Deceivers Win' : 'The Loyal Prevail'}</h2>
      <p class="small-note">${winnerRole === ROLES.DECEIVER
        ? 'A Deceiver was hiding among the survivors all along. The circle is theirs.'
        : 'Every Deceiver has been cast out. The circle is safe.'}</p>
    </div>
    <div class="prize-pot-panel">
      ${iconUse(ICONS.coin, 'icon icon-lg')}
      <div><div class="prize-pot-value">${payout.pot}</div><div class="prize-pot-label">This Game's Prize Pot</div></div>
      ${iconUse(ICONS.coin, 'icon icon-lg')}
    </div>
    <p class="small-note" style="margin-top:10px;">${payoutLine}</p>
    ${payout.plunderAward ? `<div class="panel"><div class="panel-title">Plunder revealed</div><p>${escapeHtml(payout.plunderAward.name)} secretly banked ${payout.plunderAward.amount} gold. This is included in the series score.</p></div>` : ''}
    ${livingPlayers(state).length === 2 ? '<button class="btn btn-ghost btn-block" data-action="replay-winner-reveal">Replay The Final Two Reveal</button>' : ''}
    <button class="btn btn-ghost btn-block" style="margin-top:14px;" data-action="share-result">Share My Result</button>
    <div class="panel-title" style="margin-top:16px;">Every Role Revealed</div>
    <div class="role-reveal-list">
      ${state.players.map((p) => `
        <div class="role-reveal-row ${p.role}">
          <div class="player-avatar">${initials(p.name)}</div>
          <div style="flex:1;">
            <div>${escapeHtml(p.name)} ${p.isComputer ? '<span class="small-note">(Computer)</span>' : ''} ${!p.alive ? '<span class="small-note">(eliminated)</span>' : ''}</div>
            <div class="player-meta">${(Object.values(ROLES).find((r) => r.id === p.role) || ROLES.LOYAL).label}</div>
          </div>
        </div>`).join('')}
    </div>
    ${seriesActive ? `
      <div class="panel-title" style="margin-top:16px;">Series Standings — Game ${state.seriesGame} of ${state.seriesLength}</div>
      <div class="role-reveal-list">
        ${leaderboard.map(([name, score], i) => `
          <div class="role-reveal-row" style="border-left-color:${i === 0 ? 'var(--gold-400)' : 'var(--gold-700)'};">
            <div class="player-avatar">${initials(name)}</div>
            <div style="flex:1;">${escapeHtml(name)}</div>
            <strong style="color:var(--gold-300);">${score}</strong>
          </div>`).join('')}
      </div>` : ''}
    ${seriesActive ? Premium.seriesButton(state) : ''}
    ${isLastGame ? `
    <a href="${CONFIG.tiktokAdUrl}" target="_blank" rel="noopener noreferrer" style="display:block; margin-top:16px; border-radius:10px; overflow:hidden; line-height:0;">
      <img src="assets/brand/watch-our-ad.jpg" alt="Watch our ad on TikTok" style="width:100%; height:auto; display:block;">
    </a>
    <a href="${CONFIG.tipUrl}" target="_blank" rel="noopener noreferrer" style="display:block; margin-top:10px; border-radius:10px; overflow:hidden; line-height:0;">
      <img src="assets/brand/send-a-tip.jpg" alt="Send a tip to MANCAVEMAN" style="width:100%; height:auto; display:block;">
    </a>` : ''}
    <div class="spacer"></div>
    ${isLastGame
      ? `${seriesActive ? '<p class="small-note" style="margin-bottom:10px;">The series is complete.</p>' : ''}<button class="btn btn-primary btn-block" data-action="play-again">${seriesActive ? 'New Series' : 'Play Again'}</button>`
      : `<button class="btn btn-primary btn-block" data-action="next-game-in-series">Next Game (${state.seriesGame + 1} of ${state.seriesLength})</button>`}`;
};

/* ---------- Modal (Help / Settings) ---------- */

UI.showModal = function showModal(title, bodyHtml) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = bodyHtml;
  document.getElementById('modalOverlay').classList.remove('hidden');
};

UI.hideModal = function hideModal() {
  NarratorHosts.stopPreview();
  document.getElementById('modalOverlay').classList.add('hidden');
};

// This replaces the old Final Two still. It is presentation only: the
// engine has already paid the pot, so skipping or replaying cannot score
// twice. All narration waits until this ceremony is dismissed.
let cancelWinnerReveal = null;

UI.hideWinnerReveal = function hideWinnerReveal() {
  if (cancelWinnerReveal) cancelWinnerReveal();
};

UI.showWinnerReveal = function showWinnerReveal(state, onComplete) {
  UI.hideWinnerReveal();
  UI.hideModal();
  Sound.stopNarration();
  const overlay = document.getElementById('winnerRevealOverlay');
  const body = document.getElementById('winnerRevealBody');
  const skip = document.getElementById('skipWinnerReveal');
  const survivors = livingPlayers(state);
  const winners = (state.gamePayout && state.gamePayout.recipients) || [];
  const heading = state.winner === ROLES.DECEIVER.id ? 'The Deceivers Win' : 'The Loyal Prevail';
  const roles = survivors.map((p) => ({
    name: p.name,
    role: (Object.values(ROLES).find((r) => r.id === p.role) || ROLES.LOYAL).label,
  }));
  const previousFocus = document.activeElement;
  let done = false;
  const timers = [];
  const finish = (complete) => {
    if (done) return;
    done = true;
    timers.forEach(clearTimeout);
    skip.removeEventListener('click', dismiss);
    document.removeEventListener('keydown', onKey);
    overlay.classList.add('hidden');
    document.getElementById('screens').inert = false;
    document.querySelector('.app-header').inert = false;
    cancelWinnerReveal = null;
    if (complete && onComplete) onComplete();
    const replay = document.querySelector('.screen.active [data-action="replay-winner-reveal"]');
    if (replay) replay.focus({ preventScroll: true });
    else if (previousFocus && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
  };
  const dismiss = () => finish(true);
  const onKey = (event) => {
    if (event.key === 'Escape') dismiss();
    if (event.key === 'Tab') { event.preventDefault(); skip.focus(); }
  };
  cancelWinnerReveal = () => finish(false);
  const show = (eyebrow, title, detail) => {
    body.innerHTML = `<div class="winner-reveal-copy scale-in"><div class="pass-overlay-eyebrow">${eyebrow}</div><h2>${title}</h2><div class="winner-reveal-detail">${detail}</div></div>`;
  };
  show('The Final Two', 'The circle falls silent.', survivors.map((p) => `<span>${escapeHtml(p.name)}</span>`).join(''));
  overlay.classList.remove('hidden');
  document.getElementById('screens').inert = true;
  document.querySelector('.app-header').inert = true;
  skip.addEventListener('click', dismiss);
  document.addEventListener('keydown', onKey);
  skip.focus({ preventScroll: true });
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) {
    show('Every secret is revealed', heading, winners.map((name) => `<span>${escapeHtml(name)}</span>`).join(''));
  } else {
    timers.push(setTimeout(() => show('The truth', 'Their masks fall.', roles.map((p) => `<span>${escapeHtml(p.name)} — ${p.role}</span>`).join('')), 1500));
    timers.push(setTimeout(() => show('The winners', heading, winners.map((name) => `<span>${escapeHtml(name)}</span>`).join('')), 3000));
  }
  timers.push(setTimeout(dismiss, reducedMotion ? 1500 : 4800));
};

/* ---------- Interstitials (brief fullscreen transition cards) ----------
   Shown between major phases — see main.js's interstitialPending for the
   full list of trigger points. Deliberately NOT used for Recruit or Die
   (a strictly private, two-player event with no public announcement of
   any kind) or for a Quiet Night (no asset exists for it; an uneventful
   night is meant to read as uneventful, not get its own title card).

   Each entry can point at either a still (.jpg) or a short looping clip
   (.mp4) — decided per-key by the file extension, no separate "is this a
   video" flag to keep in sync. A still is shown for a fixed
   INTERSTITIAL_DURATION_MS; a video is shown for its own real duration
   (dismissed on the browser's 'ended' event) rather than a hardcoded
   timer, so it isn't tied to exactly how long any particular clip turns
   out to be — a future re-export at a different length just works,
   nothing here needs updating to match. */
// Each path can carry a cache-bust query string (bumped whenever that
// specific file is swapped) so a reskinned interstitial can't get stuck
// showing a stale cached image on a phone the way the game logic once did.
const INTERSTITIAL_IMAGES = {
  reveal: 'assets/brand/interstitials/reveal.jpg?v=202610071550',
  draw: 'assets/brand/interstitials/draw.jpg?v=202610072020',
  'night-falls': 'assets/brand/interstitials/night-falls.jpg?v=202610072020',
  murder: 'assets/brand/interstitials/murder.jpg?v=202610072020',
  banishment: 'assets/brand/interstitials/banishment.jpg?v=202610072020',
  'final-circle': 'assets/brand/interstitials/final-circle.jpg?v=202610072020',
  'end-game': 'assets/brand/interstitials/end-game.jpg?v=202610072020',
  'banish-again': 'assets/brand/interstitials/banish-again.jpg?v=202610072020',
  'final-two': 'assets/brand/interstitials/final-two.jpg?v=202610072020',
  'loyal-win': 'assets/brand/interstitials/loyal-win.jpg?v=202610072020',
  'deceiver-win': 'assets/brand/interstitials/deceiver-win.jpg?v=202610072020',
};
const INTERSTITIAL_DURATION_MS = 1700;

// Murder Queue and Recruit-or-Die (including the Recruit response step,
// which mirrors Murder's full-table queue pass) must be visually
// indistinguishable -- every living player passes through one of these
// uniformly, real task or not, so a single shared constant is used for
// all three rather than three keys independently set to the same path.
// That makes the artwork drift apart under future edits structurally
// impossible instead of just unlikely.
const MURDER_RECRUIT_ARTWORK = INTERSTITIAL_IMAGES['night-falls'];
const HANDOFF_ARTWORK = {
  reveal: INTERSTITIAL_IMAGES.reveal,
  draw: INTERSTITIAL_IMAGES.draw,
  murder: MURDER_RECRUIT_ARTWORK,
  recruit: MURDER_RECRUIT_ARTWORK,
  recruitResponse: MURDER_RECRUIT_ARTWORK,
  vote: INTERSTITIAL_IMAGES.banishment,
  finalCircleDecision: 'assets/brand/night-skyline.png?v=202610081216',
};
// Safety net only, not the normal path: if a video somehow never fires
// 'ended' (autoplay blocked, a corrupt file, a very long future export),
// this guarantees the game still moves on rather than ever getting stuck
// on a frozen fullscreen overlay.
const INTERSTITIAL_VIDEO_FALLBACK_MS = 12000;
// Ceiling for a held still (see `hold`, below) — the opening narration is
// ~20 s; this only matters if audio somehow never reports finishing.
const INTERSTITIAL_HOLD_MAX_MS = 40000;
let interstitialDismissTimer = null;

/* Shows the named interstitial, then calls onComplete once it's done --
   for a still, once the timer elapses or the moment it's tapped
   (whichever comes first); for a video, once it finishes playing (or the
   fallback timer above, or a tap) -- a cinematic beat the game waits on,
   but never indefinitely. If the key is unrecognized, resolves
   immediately with no visual at all rather than risk ever getting stuck
   on a blank overlay.

   Optional `hold(release)`: for a still, keeps it up past the normal
   duration until release() is called (the opening narration uses this so
   lines 01-03 play over the Reveal card, before anyone sees a private
   role). A tap still dismisses it immediately, and it never stays longer
   than INTERSTITIAL_HOLD_MAX_MS. */
UI.showInterstitial = function showInterstitial(key, onComplete, hold) {
  const src = INTERSTITIAL_IMAGES[key];
  const overlay = document.getElementById('interstitialOverlay');
  const img = document.getElementById('interstitialImg');
  const video = document.getElementById('interstitialVideo');
  if (!src || !overlay || !img || !video) {
    if (onComplete) onComplete();
    return;
  }
  const isVideo = /\.mp4(\?|$)/.test(src);
  const skipIntro = document.getElementById('skipIntro');
  if(skipIntro) skipIntro.classList.toggle('hidden', typeof hold !== 'function');

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(interstitialDismissTimer);
    overlay.removeEventListener('click', finish);
    video.removeEventListener('ended', finish);
    video.removeEventListener('error', finish);
    video.pause();
    // A tap (or the hold-max ceiling) can dismiss this before a held
    // narration sequence (narrateIntro) finishes on its own -- without
    // this, that audio keeps playing underneath whatever onComplete
    // shows next, overlapping its own narration. Harmless when nothing
    // is actually still speaking.
    Sound.stopNarration();
    overlay.classList.add('hidden');
    if(skipIntro) skipIntro.classList.add('hidden');
    if (onComplete) onComplete();
  };
  overlay.addEventListener('click', finish, { once: true });

  if (isVideo) {
    img.classList.add('hidden');
    video.classList.remove('hidden');
    video.addEventListener('ended', finish, { once: true });
    // A decode/load failure is just as final as 'ended' -- dismiss right
    // away rather than silently waiting out the full fallback timer below.
    video.addEventListener('error', finish, { once: true });
    video.src = src;
    video.currentTime = 0;
    video.play().catch(() => {}); // autoplay can be blocked; the fallback timer below still dismisses it either way
    interstitialDismissTimer = setTimeout(finish, INTERSTITIAL_VIDEO_FALLBACK_MS);
  } else {
    video.classList.add('hidden');
    img.classList.remove('hidden');
    img.src = src;
    if (typeof hold === 'function') {
      let minElapsed = false;
      let released = false;
      const tryFinish = () => { if (minElapsed && released) finish(); };
      interstitialDismissTimer = setTimeout(() => { minElapsed = true; tryFinish(); }, INTERSTITIAL_DURATION_MS);
      setTimeout(finish, INTERSTITIAL_HOLD_MAX_MS);
      try { hold(() => { released = true; tryFinish(); }); }
      catch { released = true; tryFinish(); }
    } else {
      interstitialDismissTimer = setTimeout(finish, INTERSTITIAL_DURATION_MS);
    }
  }
  overlay.classList.remove('hidden');
};

UI.helpContent = function helpContent() {
  return `
    <p><strong>One phone, a group of friends — some of you are secretly Deceivers.</strong> Everyone else is Loyal. Loyal wins by rooting out every Deceiver before the game's final reckoning; Deceivers win by staying hidden long enough to survive it — see The Final Circle, below.</p>
    <p>${CONFIG.minPlayers}–${CONFIG.maxPlayers} players, one shared phone passed hand to hand, no app to install. A game runs about 15–25 minutes, start to finish.</p>
    <p>Each round, everyone draws a card, then something happens — a quiet night, a secret murder, or a vote to banish someone — and the whole table gathers to watch the outcome together. Play continues round after round until one side wins.</p>
    <p>Every game is decided at the Final Circle (see below): the Loyal win only if every Deceiver has already been cast out by then, and the Deceivers win if even one of them is still standing when it concludes. Whoever wins splits that game's Prize Pot among themselves — if the Loyal win, the surviving Loyal split it; if the Deceivers win, the surviving Deceivers take the whole thing. Anyone already eliminated gets nothing.</p>
    <div class="panel-title" style="margin-top:4px;">The Final Circle</div>
    <p>Once only ${CONFIG.finalCircleThreshold} players remain — and at least one ordinary round has already been played — the game shifts into its endgame: every round becomes a private ballot where each survivor secretly chooses End Game or Banish Again. If everyone chooses End Game, or once only two players are left, the game ends outright — and at that point any surviving Deceiver wins, even a single one facing two Loyal.</p>
    <div class="panel-title" style="margin-top:4px;">Recruit or Die</div>
    <p>If a game starts with more than one Deceiver and every one of them but a single survivor is eliminated, that lone Deceiver gets one private chance to recruit instead of murdering — secretly asking a Loyal player to join them. Accept, and no one dies that night; refuse, and that player is murdered instead, unless they're holding a Shield, in which case it's spent and they survive. If the approached player is holding a Deceiver's Choice of their own, they alone may play it instead of answering — they become the Deceiver and both survive. The former Deceiver privately learns their new status. Nobody else at the table ever learns any of this happened.</p>
    <div class="panel-title" style="margin-top:4px;">The Pariah</div>
    <p>A Deceiver displaced by Deceiver's Choice becomes the Pariah. Only that player is privately told; there is no public announcement and they no longer join Deceiver decisions. They still vote, can be murdered or banished, and do not prevent a Loyal victory. If they survive, whichever side wins, they receive one quarter of the equal share they would have received alongside the winners. The remaining three quarters of that share goes to the other winners. Eliminated players get nothing.</p>
    <div class="panel-title" style="margin-top:4px;">What the cards do</div>
    <div class="rule-row">${iconUse(ICONS.coin, 'icon')}<span>Gold cards fill the shared Prize Pot.</span></div>
    <div class="rule-row">${iconUse(ICONS.shield, 'icon')}<span>A held Shield protects you automatically if targeted — in a Murder, or a Recruit or Die refusal — no action needed, then it's spent.</span></div>
    <div class="rule-row">${iconUse(ICONS.dagger, 'icon')}<span>Dagger adds +1 weight to your Banishment vote.</span></div>
    <div class="rule-row">${iconUse(ICONS.hoodedFigure, 'icon')}<span>Deceiver's Choice cancels a Shield at Night (Deceivers only), or — if you're the one approached during Recruit or Die — lets you force the swap instead of answering.</span></div>
    <div class="rule-row">${iconUse(ICONS.skull, 'icon')}<span>On a Murder round, the Deceivers pick a victim in secret.</span></div>
    <div class="rule-row">${iconUse(ICONS.vote, 'icon')}<span>Every living player votes to banish a suspect.</span></div>
    <p>Play a series of several games back to back and points carry across every game — set how many on the setup screen. Setup also lets you choose whether Deceivers learn each other's identities at the reveal, or play completely in the dark from one another.</p>
    <div class="panel-title" style="margin-top:4px;">Optional Team Challenges</div>
    <p>Enable them in setup for a shared 45–60-second case file every other round before the Final Circle. One answer earns 3 gold if correct; the solution is revealed afterwards. Wrong or late answers leave the pot unchanged. Premium adds harder puzzles, including Double or Nothing for 6 gold.</p>
    <div class="panel-title" style="margin-top:4px;">Premium Extras</div>
    <p>Verify the host purchase in setup (no voice credits needed). A single Plunder card can secretly attempt to bank 20% of the pot after all draws; detection has a 25% chance and returns all gold without banishment. Successful stolen gold is revealed and credited at game end, even if the thief was eliminated. Robin Hood reverses cumulative scores once between games.</p>
    <p>Pass the phone honestly and don't peek — the ceremony depends on trust.</p>`;
};

UI.settingsContent = function settingsContent(state) {
  const audio = state.settings.audio || 'full';
  const hostId = state.settings.narratorHost || 'victor';
  return `
    <div class="panel" style="margin-top:0;">
      <div class="panel-title">Narration & Sound</div>
      <div class="seat-mode-row" style="padding-left:0;">
        <button type="button" class="seat-mode-btn ${audio === 'off' ? 'active' : ''}" data-action="set-audio-level" data-mode="off">Off</button>
        <button type="button" class="seat-mode-btn ${audio !== 'off' ? 'active' : ''}" data-action="set-audio-level" data-mode="full">On · Full Narration</button>
      </div>
      <p class="small-note" style="text-align:left; margin-top:8px;">${audio === 'off'
        ? 'Audio is muted. Narrators and sound effects will not play.'
        : 'Narration is on, including public game instructions and every pass-the-phone prompt.'}</p>
      <button type="button" class="btn btn-ghost btn-block" data-action="toggle-playlist-mix" aria-pressed="${Sound.getAudioStatus().externalMusicMix}">Playlist mixing: ${Sound.getAudioStatus().externalMusicMix ? 'On' : 'Off'}</button>
      <p class="small-note" style="text-align:left; margin-top:6px;">Switch on when playing music on this phone. Opening our Spotify playlist turns it on automatically.</p>
    </div>
    <section class="panel narrator-panel"  aria-labelledby="narrator-heading">
      <h2 class="panel-title" id="narrator-heading">Choose Your Narrator</h2>
      <p class="small-note">One voice throughout the game. Tap Hear to preview; your choice is saved.</p>
      <div class="narrator-grid">
      ${NarratorHosts.hosts.map(h => `<div class="narrator-card">
        <button type="button" class="narrator-select ${hostId === h.id ? 'selected' : ''}" data-action="choose-narrator" data-host="${h.id}" aria-label="Choose ${h.label}" aria-pressed="${hostId === h.id}">
          <img src="${h.avatar}" width="512" height="512" alt="${h.label}" loading="lazy">
          <span class="narrator-selected">${hostId === h.id ? 'Selected' : 'Choose ' + h.label}</span>
        </button>
        <button type="button" class="narrator-hear" data-action="preview-narrator" data-host="${h.id}" aria-label="Hear ${h.label}'s voice">▶ Hear ${h.label}</button>
      </div>`).join('')}
      </div>
      <button type="button" class="seat-mode-btn narrator-original ${hostId === 'original' ? 'active' : ''}" data-action="choose-narrator" data-host="original" aria-pressed="${hostId === 'original'}">Original Mancaveman (legacy)</button>
      <button type="button" class="narrator-hear" data-action="stop-narrator-preview">■ Stop preview</button>
      <p class="small-note" id="narrator-preview-status" role="status" aria-live="polite"></p>
      <button type="button" class="btn btn-ghost btn-block" data-action="test-game-narration" style="margin-top:8px;">▶ Test in-game narration</button>
      <p class="small-note" id="game-narration-status" role="status" aria-live="polite"></p>
      <button type="button" class="btn btn-ghost btn-block" data-action="restore-game-audio" style="margin-top:10px;">Restore Audio</button>
      <p class="small-note" style="margin-top:4px;">If voices stopped partway through, restore sound without restarting your game.</p>
      <p class="small-note" id="audio-recovery-status" role="status" aria-live="polite"></p>
    </section>
    <a href="${CONFIG.tipUrl}" target="_blank" rel="noopener noreferrer" style="display:block; margin-top:14px; border-radius:10px; overflow:hidden; line-height:0;">
      <img src="assets/brand/send-a-tip.jpg" alt="Send a tip to MANCAVEMAN" style="width:100%; height:auto; display:block;">
    </a>
    <button class="btn btn-danger btn-block" data-action="reset-game" style="margin-top:14px;">Reset Game</button>`;
};

/* ---------- Toast ---------- */

UI.showToast = function showToast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.remove('hidden');
  void el.offsetWidth;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  setTimeout(() => el.classList.add('hidden'), 2200);
};


/* Shared challenge replaces the public round board for at most 60 seconds. */
UI.renderTeamChallenge = function(s, now) {
  const c=s.teamChallenge, q=currentTeamPuzzle(s);
  if (!q) return;
  const memorising=!!q.memory && now<teamMemoryDeadline(s,q);
  const kinds={riddle:'Word Riddle',cryptic:'Cryptic Clue',code:'Codebreaking',number:'The Numbers',logic:'Deduction',observation:'Examine the Evidence',memory:'Memory Seal',lateral:'Lateral Thinking',double:'Double or Nothing'};
  const title=q.title || (q.kind==='double'?'Double or Nothing':'Team Challenge');
  const seconds=Math.max(0,Math.ceil((c.deadline-now)/1000));
  const memorySeconds=q.memoryMs ? q.memoryMs/1000 : TEAM_MEMORY_MS/1000;
  screen('main').innerHTML=`
    ${privacyBadge('public')}
    <div class="screen-subtitle challenge-category">Team Challenge · ${kinds[q.kind] || 'Case File'}</div>
    <div class="screen-title-row challenge-title">${escapeHtml(title)}</div>
    <div class="challenge-clock">
      <div><div class="prize-pot-value" id="team-time" aria-label="Seconds remaining">${seconds}</div><div class="prize-pot-label">Seconds</div></div>
      <div><div class="prize-pot-value">+${q.kind==='double'?6:3}</div><div class="prize-pot-label">Gold if correct</div></div>
    </div>
    <div class="panel challenge-case">
      <p class="challenge-question">${memorising?`Memorise the seal for ${memorySeconds} seconds. The question appears afterwards.`:escapeHtml(q.question)}</p>
      ${memorising?`<div class="challenge-seal" aria-label="Memory seal, read left to right">${q.memory.split(/\s+/).map(token=>`<span>${escapeHtml(token)}</span>`).join('')}</div>`:
        `<div class="challenge-choices">${c.choices.map((a,i)=>`<button type="button" class="btn btn-ghost btn-block challenge-choice" data-action="team-answer" data-index="${i}">${escapeHtml(a)}</button>`).join('')}</div>`}
    </div>
    <p class="small-note challenge-note">Solve together. One shared answer. Existing gold is safe if you miss.</p>`;
};
UI.renderPlunderNotice = function(s) {
  const theft=s.plunderResolved;
  if(!theft?.caught || theft.round!==s.round || ![PHASES.NIGHT,PHASES.DISCUSS,PHASES.ELIMINATION].includes(s.phase))return;
  const thief=findPlayer(s,theft.playerId);
  if(!thief)return;
  screen(s.phase).insertAdjacentHTML('afterbegin',`<div class="panel" role="status"><div class="panel-title">Plunder exposed</div><p><strong>${escapeHtml(thief.name)}</strong> tried to steal ${theft.amount} gold. The gold remains in the pot. No banishment.</p></div>`);
};
