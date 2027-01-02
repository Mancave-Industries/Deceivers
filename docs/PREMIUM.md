# Deceivers Premium — staged integration

The free game runs statically. Open New Game → Premium to see availability. Only explicit preparation requests generate audio. Existing games and narrator choices remain free. For each human name the selected host reads two complete handovers. Standard lines cover unavailable audio. Names and recordings may remain in browser storage. Clear site data to remove them after saving the private recovery code.

## Staging
Serve this repo at the root of a Cloudflare Pages project with Functions. Bind an isolated D1 database as DB and apply docs/premium.sql. Set GAME_URL to the exact HTTPS game URL on that origin. Default budget is zero. For a test only, run UPDATE voice_budget SET remaining=120 WHERE id=1 in the test DB. Set MODE=test and a Stripe test STRIPE_SECRET. VOICES is a JSON object keyed victor, lily, timothy, cate, kay and penelope with corresponding ElevenLabs IDs. Bind a test KV namespace TEST_AUDIO containing an authorised MP3 at sample.mp3. Test mode plays that fixture and cannot generate paid speech. No live credentials in source, static files or client code.

Test a cancelled checkout and a successful test purchase, then restore with the code on another browser. Check mute, rapid pass, returning from background, setup recovery and cached replay on a physical iPhone. Local tests use Node 24 with node --test tests/latest-fixes/engine.cjs tests/narration/names.cjs.

## Before any public activation
The draft offer is GBP 4.99 once for 120 generated lines. Confirm terms, pricing, limits, refunds, receipt recovery and player privacy notice. Use separate live DB and secrets. Verify all six voice IDs, commercial permissions, original model and pronunciation against recordings. VOICE_MODEL defaults to eleven_multilingual_v2. Configure provider spend controls and request limits. The database budget caps generation attempts, not currency. Test with authorised samples first. Production requires MODE=live, ALLOW_LIVE=yes, live STRIPE_SECRET, ELEVEN_KEY and funded line budget. No live configuration is included.

The private restore code is a bearer credential. The server checks Stripe before generation. Cached files remain playable after refunds. Recovery restores remaining allowance only. Clearing storage, switching devices or losing a response after generation can require new credits. The total budget does not replenish automatically. No subscription, automatic top-up or email collection by the game. Stripe handles billing information. No provider calls for gameplay, hidden choices, roles or votes.

## Gameplay entitlements
The £4.99 one-time host purchase covers Premium gameplay independently of the personalised speech allowance. Exhausting voice lines must never withdraw gameplay access. Only the host needs a pass.

- Free: unlimited core games, all existing action cards and six cast narrators, unchanged Fortune deck probabilities. Optional basic Team Challenges (14 puzzles).
- Premium only: Plunder the Pot (also called Steal the Pot). After a verified host enables Premium in setup, one additional card is shuffled into each game. A holder can secretly request one attempt during their normal Hand screen; a bot may attempt on its draw. Settlement is deferred until the Draw queue ends, 20% of the pot rounded down to hundredths and a 25% detection chance. Caught attempts leave the pot intact and publicly identify the thief without banishment. Success banks the stolen gold regardless of later elimination, with individual credit revealed only at Results. The spent card keeps its public hand count and cannot be reused or reshuffled.
- Team Challenges: opt in during setup. Every second round before the Final Circle, one public 45-second multiple-choice puzzle, including a 5-second memory reveal where applicable. Correct answers add 3 gold; Premium Double or Nothing gives 6 gold or nothing. No existing gold is risked, individual turns are unchanged, and there are no repeats within a series. Premium has 43 total puzzles. Existing narrator gather lines introduce puzzles; reward/timeout audio uses existing sound effects and explicit on-screen outcomes. Stage 3 reuses the selected character’s existing neutral truth-reveal cue on correct, incorrect and timed-out challenges. The screen and existing effects distinguish the result; exact outcome-specific narration still needs approved recordings. No new paid generation.
- Premium gameplay is verified on request via the existing server restore endpoint before starting a series. Verification is independent of remaining voice lines; the verified series continues locally, including offline saved-game recovery. Like all pass-the-phone rules this client-side game state is not tamper-proof. A fresh series needs a fresh verification.
- Existing cards including Deceiver's Choice, Dagger and Shield remain available in Free.

- Robin Hood is a new Premium series option. After a game and before the final game, the host can preview and confirm one reversal of all cumulative scores. Pair first with last and continue inward. Seat order breaks ties. The middle score, game outcome and pot are unchanged. Requires a verified purchase, independent of the voice quota.


## Stage 3 audio reliability

- Each selected character stays the same throughout. A missing recording tries another approved public line from that character in the same pool; if none is available, play proceeds with visible instructions. Never use a different character or device-generated speech.
- Private phases (including the indistinguishable Draw/Recruit passes) always use anonymous handovers; prepared names are eligible only in Reveal and public vote queues.
- Rapid taps, host changes, mute, backgrounding and audio-context recovery stop stale voice sources; delayed audio has bounded loading and an exactly-once completion callback. Cached recordings are decoded before being saved; saved games recover local prepared buffers without a provider call.
- Automated checks cover every narration pool for all six characters with mocked playback, actual browser decoding of each character’s opening, handoff and challenge-result recordings, and a real missing-MP3 fallback. Physical iPhone Safari listening/route-interruption and live-provider voice quality remain release-gate checks, not claimed by Chromium or local mocks.
