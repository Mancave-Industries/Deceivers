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

- Free: unlimited core games, Shield, standard narration. Do not alter existing deck probabilities.
- Premium only, deferred: Plunder the Pot (also called Steal the Pot). Secretly take in-game gold. Detection cannot automatically banish the player. Keep the card out of all deals until the amount, detection rule and consequence are agreed. On release check verified host entitlement before adding the card, keep private turns indistinguishable, and test pot conservation and series scoring.
- Additional special cards and enhanced presentation were proposed for Premium. Deceiver's Choice needs balance review before any change. No decision found to gate Dagger or Pariah.

- Robin Hood is a new Premium series option. After a game and before the final game, the host can preview and confirm one reversal of all cumulative scores. Pair first with last and continue inward. Seat order breaks ties. The middle score, game outcome and pot are unchanged. Requires a verified purchase, independent of the voice quota.
