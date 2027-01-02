/* Original, public team puzzles. All answers are single-choice. No roles,
   player identifiers, network calls or provider credits are involved. */
const TEAM_CHALLENGES = (() => {
  const rows = [
    // The basic bank is available to every host.
    ['riddle','I show roads and rivers on paper but contain neither cars nor water. What am I?','A map','A compass','A suitcase','A ticket'],
    ['number','Three sealed envelopes contain 4, 7 and 9 coins. How many coins are in all three?','20','18','21','19'],
    ['code','Every letter has moved one place forward in the alphabet. Decode DPEF.','CODE','COVE','DOVE','COLD'],
    ['logic','Ada reaches the gate before Ben. Ben reaches it before Cleo. Who arrives last?','Cleo','Ada','Ben','Cannot tell'],
    ['observation','Which pair is identical?','K7Q / K7Q','L8B / L8D','P2R / P2P','S5Z / S2Z'],
    ['cryptic','Rearrange DLOG to name a precious metal.','GOLD','DOGS','GLOW','COLD'],
    ['memory','Which letter was third in the seal?','R','M','T','K','M K R T V'],
    ['number','A lock opens when two identical numbers add to 18. Which number?','9','8','10','6'],
    ['code','Read the marked letters in order: s[A]fe, ri[N]g, [T]orch.','ANT','TAN','ART','AND'],
    ['logic','Four doors are numbered 1 to 4. The key is behind an even door greater than 2. Which door?','4','2','3','1'],
    ['observation','Which sequence has the same letter twice in a row?','HQQT','HQTR','QHTQ','THQR'],
    ['riddle','I have pages and a spine, but I cannot stand on my own two feet. What am I?','A book','A chair','A clock','A bell'],
    ['cryptic','Rearrange TONE to mean a short written message.','NOTE','TONE','NEST','TENT'],
    ['memory','Which number was immediately after 8?','3','5','1','9','5 8 3 1 9'],
    // The expanded Premium bank includes harder formats and double-or-nothing.
    ['number','A chest contains 36 coins. One third are silver and the rest are gold. How many are gold?','24','12','18','27'],
    ['code','Decode using A=1, B=2 and so on: 19-5-1-12.','SEAL','SALE','SALT','SAND'],
    ['logic','There are three boxes. Red is heavier than Blue. Green is lighter than Blue. Which is heaviest?','Red','Green','Blue','Cannot tell'],
    ['observation','Which set contains exactly two A letters?','AABC','ABACA','BCDA','ABCD'],
    ['cryptic','Find the hidden five-letter word meaning blessed in marBLE STatue.','BLEST','MARBL','STABL','BLESS'],
    ['memory','Which symbol was first?','Diamond','Star','Circle','Square','◆ ★ ● ■'],
    ['lateral','At a masked dinner, four guests each shake hands with themselves zero times and with every other guest once. How many handshakes happen?','6','12','4','8'],
    ['number','Five players each add 3 gold. Two gold are then removed. How many remain?','13','10','15','17'],
    ['code','Reverse the letters: TLUAV.','VAULT','VALUE','VALET','VITAL'],
    ['logic','A red token is to the left of a blue token. The blue token is to the left of a green token. Which token is in the middle?','Blue','Red','Green','Cannot tell'],
    ['observation','Which lock code contains three different digits?','731','733','171','337'],
    ['cryptic','Rearrange VEIL to mean to be alive.','LIVE','EVIL','VILE','VEIL'],
    ['memory','Which letter followed S?','F','H','N','P','H S F N P'],
    ['double','A chest has twelve coins. Three quarters are taken away. How many remain?','3','9','4','6'],
    ['lateral','A courier must deliver a key to the room directly across the corridor. Its door is locked, but both rooms share an open serving hatch. What can she do without unlocking the door?','Pass it through the hatch','Pick the lock','Wait for the owner','Break a window'],
    ['number','The first clue is worth 8 gold. The second is worth twice as much. What is the combined reward?','24','16','20','32'],
    ['code','Shift every letter back two places to decode NQEM.','LOCK','LOOK','ROCK','LACK'],
    ['logic','The lantern is on the shelf above the key, and the key is above the coin. Which is lowest?','Coin','Key','Lantern','Cannot tell'],
    ['observation','Which string reads the same forwards and backwards?','R4K4R','R4KR4','K4RR4','R44KR'],
    ['cryptic','Rearrange DUSTY to mean learning from books.','STUDY','STUDS','DUSTY','DUTYS'],
    ['memory','Which digit appeared twice?','6','2','4','9','2 6 4 9 6'],
    ['double','Using A=1, B=2 and so on, what is 7-1-20-5?','GATE','GAME','GOLD','GAIN'],
    ['number','A code uses the next number after 3, 6, 12, 24. What is it if every number doubles?','48','36','30','42'],
    ['logic','Two of the four doors are locked. One of the unlocked doors is open. How many unlocked doors are closed?','1','2','3','0'],
    ['observation','Which seal has alternating letters and digits throughout?','A3B8C2','AB38C2','A3B8CC','A33B8C'],
    ['cryptic','Rearrange HEART to mean the ground beneath us.','EARTH','HATER','HEART','HASTE'],
    ['memory','Which symbol appeared just before the square?','Circle','Star','Diamond','Triangle','★ ◆ ● ■ ▲'],
    ['lateral','Three sealed crates are labelled GOLD, SILVER and MIXED. All three labels are wrong. You may draw one coin from a single crate to identify all three. Which crate must you draw from?','MIXED','GOLD','SILVER','Any crate'],
    ['double','A total of 18 coins is shared equally between three players. Each then returns 2. How many does each keep?','4','2','6','8'],
  ];
  return Object.freeze(rows.map(([kind,question,answer,...rest],i) => Object.freeze({
    id:'tc-'+(i+1), kind, question, answer, choices:Object.freeze([answer,...rest.slice(0,3)]),
    memory:rest[3] || null, premium:i>=14,
  })));
})();
const TEAM_CHALLENGE_MS = 45000;
const TEAM_MEMORY_MS = 5000;

function prepareTeamChallenge(s, now = Date.now()) {
  // Public cadence only: no dependence on secret allegiances or recruitment.
  if (!s.teamChallenges || s.phase !== PHASES.MAIN || s.currentFateCard ||
      s.round < 2 || s.round % 2 !== 0 || s.finalCircleActive || s.teamChallenge) return false;
  const seen = s.challengeSeen || (s.challengeSeen = []);
  const eligible = TEAM_CHALLENGES.filter(q => (!q.premium || s.premiumGameplay === true) && !seen.includes(q.id));
  if (!eligible.length) return false; // no repeats within a series
  const q = shuffle(eligible)[0];
  seen.push(q.id);
  s.teamChallenge = {id:q.id, round:s.round, started:now, deadline:now+TEAM_CHALLENGE_MS,
    choices:shuffle(q.choices), result:null, reward:0};
  return true;
}
function currentTeamPuzzle(s) {
  return TEAM_CHALLENGES.find(q=>q.id===s.teamChallenge?.id);
}
function resolveTeamChallenge(s, choice, now = Date.now()) {
  const c=s.teamChallenge, q=currentTeamPuzzle(s);
  if (!q || !c || c.result !== null || s.phase!==PHASES.MAIN || c.round!==s.round || s.currentFateCard) return false;
  const timedOut=now>=c.deadline;
  if (!timedOut && (!c.choices.includes(choice) || (q.memory && now<c.started+TEAM_MEMORY_MS))) return false;
  const correct=!timedOut && choice===q.answer;
  c.result=timedOut?'timeout':correct?'correct':'incorrect';
  // Double or Nothing doubles the ordinary challenge reward. Wrong/late
  // answers never remove existing gold. Everything is fictional in-game gold.
  c.reward=correct?(q.kind==='double'?6:3):0;
  s.prizePot=Math.round((s.prizePot+c.reward)*100)/100;
  return true;
}
