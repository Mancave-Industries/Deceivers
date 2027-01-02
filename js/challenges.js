/* Original, public team puzzles. All answers are single-choice. No roles,
   player identifiers, network calls or provider credits are involved. */
const LEGACY_TEAM_CHALLENGES = (() => {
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
/* Revised challenge format for host playtesting: written as short, solvable case
   files rather than trivia. Every option is plausible without doing the
   deduction. Explanations establish the solution after the single answer.
   IDs are versioned so older saved challenges retain their original answer. */
const TEAM_CHALLENGES = (() => {
  const rows = [];
  const add = (kind, title, question, answer, wrong, explanation, memory = null) => {
    const premium = rows.length >= 24;
    rows.push(Object.freeze({
      id: 'tc2-' + (rows.length + 1), kind, title, question, answer,
      choices: Object.freeze([answer, ...wrong]), explanation, memory, premium,
      durationMs: kind === 'double' ? 60000 : premium ? 55000 : 45000,
      memoryMs: memory ? 7000 : 0
    }));
  };

  // FREE — 24 complete, varied and genuinely deductive puzzles.
  // Word riddles.
  add('riddle', 'The Unseen Verdict', 'I can be hung without a rope, split without a knife and unanimous without one voice. I am a group of people, not a decision. What am I?', 'A jury', ['A verdict', 'A witness', 'An alibi'], 'A jury may be hung, split or unanimous; the jury is the group that decides.');
  add('riddle', 'The Missing Link', 'One word completes all three phrases:\n___ of command\n___ reaction\nA gold ___', 'CHAIN', ['RING', 'LINE', 'BOND'], 'Chain of command, chain reaction and gold chain all use CHAIN.');
  add('riddle', 'Elsewhere', 'I do not name the guilty person. Instead I put a suspect somewhere else at the time in question. I am strongest if an independent witness backs me up. What am I?', 'An alibi', ['A motive', 'A confession', 'A verdict'], 'An alibi is evidence that a suspect was elsewhere when the event occurred.');
  // Proper cryptic wordplay: reversal, charade, hidden word.
  add('cryptic', 'The Stolen Goods', 'Stolen goods from tool overturned (4)', 'LOOT', ['HAUL', 'SWAG', 'TAKE'], '“Overturned” tells you to reverse TOOL, giving LOOT, meaning stolen goods.');
  add('cryptic', 'The Gatekeeper', 'Guard, first of suspects at entry (6)', 'SENTRY', ['WARDER', 'KEEPER', 'PICKET'], 'The first letter of Suspects is S; add ENTRY to get SENTRY, a guard.');
  add('cryptic', 'Hidden Treasure', 'Metal hidden in “the log old guards left” (4)', 'GOLD', ['LEAD', 'IRON', 'ZINC'], 'Read across the word boundary: loG OLD guards. GOLD is the hidden metal.');
  // Ciphers require an actual decoding operation.
  add('code', 'The Shifted Lock', 'The same shift has encoded GOLD as IQNF. Apply the reverse shift to decode this inscription:\nXCWNV', 'VAULT', ['VALET', 'VOUCH', 'VITAL'], 'Each letter moved forward two places. Shift X C W N V back two to get V A U L T.');
  add('code', 'The Decoy Message', 'Keep the 1st, 3rd, 5th and 7th characters, then read those four backwards:\nK Z C Y O X L Q', 'LOCK', ['COLD', 'GOLD', 'LOOK'], 'The odd-position letters are K C O L; reversing them gives LOCK.');
  add('code', 'The Tarnished Seal', 'Subtract 3 from each number, then decode with A=1, B=2 … Z=26:\n22 – 8 – 4 – 15', 'SEAL', ['SALE', 'SEAT', 'SAGE'], 'After subtracting 3: 19, 5, 1, 12. These spell SEAL.');
  // Multi-step quantities.
  add('number', 'Three Metals', 'There are 29 coins. There are twice as many copper coins as silver coins, and 5 more gold than silver. How many are gold?', '11', ['9', '12', '14'], 'Silver 6, copper 12 and gold 11 total 29; gold is 5 more than silver.');
  add('number', 'The Candle Merchant', 'Two identical keys cost the same as three identical candles. One key costs 9 gold. How much do five candles cost?', '30 gold', ['27 gold', '36 gold', '45 gold'], 'Two keys cost 18, so three candles cost 18 and one costs 6. Five cost 30.');
  add('number', 'The Restored Hoard', 'The vault holds 48 gold. A quarter is removed. A reward equal to half of what remains is then added. What is the new total?', '54', ['48', '60', '66'], '48 − 12 = 36. Half of 36 is 18, so the total becomes 54.');
  // Deduction, not just ordering two items.
  add('logic', 'Three Testimonies', 'Exactly one witness tells the truth. A coin is in a red, blue or green chest.\nAda: “Red.”\nBen: “Red or green.”\nCleo: “Blue or green.”\nWhich chest?', 'Blue', ['Red', 'Green', 'Cannot be determined'], 'Red makes Ada and Ben truthful; green makes Ben and Cleo truthful. Only blue makes exactly one statement true.');
  add('logic', 'The Gate Queue', 'Ada, Ben, Cleo and Dax arrived in a line. Dax arrived before Ada. Ben arrived immediately after Ada. Cleo was not last. Who arrived last?', 'Ben', ['Ada', 'Cleo', 'Dax'], 'Dax must precede the adjacent Ada–Ben pair. If Cleo cannot be last, Ben must be last.');
  add('logic', 'The Far Seat', 'Four guests sit in a row. Ada is not at either end. Ben sits immediately to Ada’s left. Cleo is to Ben’s right but is not next to Ada. Who sits far right?', 'Cleo', ['Ada', 'Ben', 'Dax'], 'Ada must be second, Ben first, and Cleo fourth; Ada in third place would force Cleo beside Ada.');
  // Evidence comparison, three simultaneous conditions.
  add('observation', 'The Forged Stamp', 'The genuine stamp is 4K7R2M. Which copy differs from it in exactly TWO character positions?', '4K9R2N', ['4K7R2N', '4L9R3M', '4K7R2M'], 'Only 4K9R2N changes exactly positions 3 and 6.');
  add('observation', 'The False Signature', 'Find the only seal that starts and ends with the same letter, has exactly two vowels (A E I O U), and has different letters in positions 3 and 4.', 'ABRKTA', ['ABRRTA', 'ABRKTE', 'ABAKTA'], 'ABRKTA begins and ends with A, has only those two vowels, and has R and K in the middle.');
  add('observation', 'The Repeated Mark', 'Find the code containing both 7 and Q in which exactly one character appears twice, its two appearances are not adjacent, and every other character appears once.', 'Q7R3Q8', ['Q7R3S8', 'QQ7R38', 'Q7R7Q8'], 'Q repeats at positions 1 and 5; all remaining characters occur once.');
  // Memory seals: remember relationships, not just one obvious character.
  add('memory', 'The Raven Seal', 'Which pair appeared immediately either side of R, in left-to-right order?', '2 and 9', ['M and 9', '7 and T', '2 and T'], 'The seal read K 7 M 2 R 9 T, so 2 and 9 surrounded R.', 'K 7 M 2 R 9 T');
  add('memory', 'The Four Symbols', 'Which number appeared between the triangle ▲ and the circle ●?', '8', ['4', '2', '6'], 'The displayed order was ◆ 4 ▲ 8 ● 2 ■ 6, so 8 lay between ▲ and ●.', '◆ 4 ▲ 8 ● 2 ■ 6');
  add('memory', 'The Courier List', 'Which code was two positions after F8?', 'R6', ['P2', 'S4', 'N3'], 'The order was N3, F8, P2, R6, S4. P2 was one after F8 and R6 was two after it.', 'N3 F8 P2 R6 S4');
  // Lateral / strategy.
  add('lateral', 'Three Keys', 'Three keys open three different locks. A test tries one key in one lock. What is the fewest tests that can GUARANTEE identifying all three matches in the worst case?', '3', ['2', '4', '6'], 'Test the first key in at most two locks; the remaining lock is then known. Test either remaining key once. Two yes/no tests cannot distinguish all six possible matchings.');
  add('lateral', 'Blind Draw', 'A bag contains eight gold and eight black tokens. You draw without looking. How many must you draw to guarantee at least two of EACH colour?', '10', ['4', '9', '12'], 'Nine could be eight of one colour and just one of the other. The tenth guarantees two of both.');
  add('lateral', 'The Sand Trick', 'Start 4-minute and 7-minute hourglasses together. Turn the 4-minute glass when it empties. At the instant the 7-minute glass empties, turn the 4-minute glass again. How much longer until it empties?', '3 minutes', ['1 minute', '2 minutes', '4 minutes'], 'Between minutes 4 and 7, three minutes of sand move into the lower half. Turning it at minute 7 puts those three minutes above.');

  // PREMIUM — 36 further case files; trickier reasoning, longer ciphers,
  // multi-step cases and four Double or Nothing challenges.
  add('riddle', 'The Panelled Court', 'My members can hear an appeal. I am also one of the inset sections of a framed door. The same five-letter word describes both. What am I?', 'PANEL', ['BOARD', 'JUROR', 'SLATE'], 'A panel is both a group convened to hear or judge and a section fitted into a door.');
  add('riddle', 'The Authority', 'I may be issued, executed or quashed. I am not a sentence, but I may authorise a search. In everyday language my verb can mean “justify”. What am I?', 'A warrant', ['A verdict', 'An appeal', 'An alibi'], 'A warrant can authorise a search; to warrant something also means to justify it.');
  add('riddle', 'Signed and Done', 'I can be signed to transfer property, or done without pen or paper. In one sense I am a document; in the other, an action. Which word?', 'DEED', ['BOND', 'WILL', 'ACT'], 'A deed is a legal instrument and also a deed someone performs.');
  add('riddle', 'The Escape Word', 'I can be posted to secure a suspect’s release, forfeited if they do not appear, and used as a verb to empty water from a boat. Which word?', 'BAIL', ['BOND', 'FINE', 'DEBT'], 'Bail is security for release; to bail a boat means to scoop water out.');
  add('cryptic', 'The Silent Witness', 'Not speaking when LISTEN is disturbed (6)', 'SILENT', ['LISTEN', 'TINSEL', 'ENLIST'], '“Disturbed” indicates an anagram of LISTEN. SILENT means not speaking.');
  add('cryptic', 'The Headless Knight', 'Darkness from knight losing its head (5)', 'NIGHT', ['GLOOM', 'SHADE', 'BLACK'], 'Remove the initial K from KNIGHT to reveal NIGHT, meaning darkness.');
  add('cryptic', 'The Conscious Suspect', 'Conscious of WAR trapped between A and E (5)', 'AWARE', ['AWAKE', 'ALERT', 'ALIVE'], 'Place WAR between A and E: A-WAR-E = AWARE, meaning conscious.');
  add('cryptic', 'The Stealthy Exit', 'Move stealthily — suspect’s first at the edge (4)', 'SLIP', ['EXIT', 'LEAK', 'SLID'], 'The first letter of Suspect is S, and an edge is a LIP. S + LIP = SLIP.');
  add('code', 'The Alternating Cipher', 'The original letters were shifted forward by 1, then 2, then 1, then 2, then 1. Reverse those shifts to decode:\nH J P U U', 'GHOST', ['GHOUL', 'GUEST', 'GLINT'], 'Back 1, 2, 1, 2, 1 yields G H O S T.');
  add('code', 'The Mirror Alphabet', 'The alphabet is reflected: A↔Z, B↔Y, C↔X and so on. Read this coded word using the mirror alphabet:\nX I L D M', 'CROWN', ['CRONE', 'CROWD', 'BROWN'], 'X↔C, I↔R, L↔O, D↔W, M↔N, spelling CROWN.');
  add('code', 'The Split Dispatch', 'The messenger wrote the 1st, 3rd and 5th letters, followed by the 2nd, 4th and 6th. Restore the original order:\nS L E I V R', 'SILVER', ['SLIVER', 'LIVERS', 'LIVRES'], 'Interleave S L E with I V R to get S I L V E R.');
  add('code', 'The Number Key', 'Subtract the repeating key 2, 4, 2, 4 from these encrypted numbers, then use A=1 to Z=26:\n15 – 5 – 21 – 15', 'MASK', ['MAST', 'MARK', 'MANS'], '13, 1, 19, 11 correspond to M, A, S, K.');
  add('number', 'The Missing Fifth', 'A thief removes a fifth of the original hoard. Twelve gold are later returned. The pot is now 8 less than its starting value. How much was in the pot originally?', '100', ['80', '90', '120'], 'A fifth of the original hoard equals the 12 returned plus the 8 still missing: 20. Five fifths are 100.');
  add('number', 'The Assay', 'A chest contains 48 coins: gold coins are worth 3 each and silver coins worth 1 each. Their total value is 96. How many are gold coins?', '24', ['16', '20', '32'], 'If all were silver they would be worth 48. Each gold coin adds 2 more, so the extra 48 needs 24 gold coins.');
  add('number', 'The Three Chests', 'Chest B starts with twice as much gold as A. Move exactly 4 gold from C to A and all three chests then contain the same amount. How much gold did C originally contain?', '12', ['10', '16', '20'], 'A starts with 4, B with 8 and C with 12. After moving 4 from C to A, all hold 8.');
  add('number', 'The Fast Clock', 'A clock was set correctly at 6:00pm. It gains exactly three minutes per real hour, evenly. It now reads 9:09pm. What is the real time?', '9:00pm', ['8:54pm', '9:03pm', '9:06pm'], 'Three real hours produce three extra minutes each: precisely 9 minutes fast.');
  add('logic', 'Two Truths', 'A coin is in a red, blue, black or white chest. Exactly TWO statements are true.\nAda: “Red or blue.”\nBen: “Blue or black.”\nCleo: “Not red.”\nWhich chest?', 'Black', ['Red', 'Blue', 'White'], 'Red gives one true statement, blue three, black two, and white one. Only black fits.');
  add('logic', 'The Seating Plan', 'Five guests sit in a line. Eli is at an end. Bea sits directly between Ada and Eli, next to both. Dax is immediately left of Cleo. Cleo is left of Ada. Who sits second from the left?', 'Cleo', ['Ada', 'Bea', 'Dax'], 'The only order is Dax, Cleo, Ada, Bea, Eli.');
  add('logic', 'The Four Storeys', 'Four different keys belong to rooms 1–4. Gold is in room 3 or 4. Silver is immediately below gold. Iron is in room 1 or 4. Brass is in an even room, but not next to silver. Which room holds gold?', 'Room 3', ['Room 1', 'Room 2', 'Room 4'], 'If gold were in 4, silver would be in 3 and brass in 2, adjacent to silver. Gold 3, silver 2, iron 1 and brass 4 fit.');
  add('logic', 'The Lone Liar', 'Exactly one of four suspects stole the coin, and exactly one statement is false.\nAda: “Ben took it.”\nBen: “Dax took it.”\nCleo: “I did not take it.”\nDax: “Ben’s statement is false.”\nWho took it?', 'Ben', ['Ada', 'Cleo', 'Dax'], 'Ben and Dax make opposite claims, so one must be the sole liar. Ada and Cleo must both be truthful; Ada’s claim identifies Ben.');
  add('observation', 'The Pattern Match', 'The seal ABACBD repeats A in positions 1 and 3, B in positions 2 and 5, and has two other unique letters. Which code has EXACTLY the same repetition pattern?', 'Q7QX7M', ['Q7XQ7M', 'Q7QXMX', 'Q7Q77M'], 'Q matches A, 7 matches B, X matches C and M matches D, with the same positions and no extra repeats.');
  add('observation', 'The Altered Register', 'Original register: A7 · D2 · G9 · K4. A forger swaps only the two centre digits, leaving all letters and both end digits in place. Which is the altered register?', 'A7 · D9 · G2 · K4', ['A7 · G2 · D9 · K4', 'A7 · G9 · D2 · K4', 'A4 · D9 · G2 · K7'], 'The second and third digits 2 and 9 exchange places. Every letter and end digit stays put.');
  add('observation', 'The Four Digits', 'A valid code has first + third digits = 10. The second digit is their positive difference; the last is first + second. Which code is valid?', '6248', ['6247', '6349', '7259'], '6 + 4 = 10; their difference is 2; 6 + 2 = 8. Only 6248 satisfies all three.');
  add('observation', 'The Reversed Inscription', 'Original: 8G3H6J2K. Reverse the order of the four letters ONLY; leave each digit in its original position. Which inscription results?', '8K3J6H2G', ['K2J6H3G8', '2K6J3H8G', '8J3K6G2H'], 'The letters G H J K reverse to K J H G; the digits remain 8 3 6 2.');
  add('memory', 'The Six Tokens', 'Which two tokens appeared immediately before and after K5, in that order?', 'M2 and T9', ['R7 and T9', 'T9 and M2', 'M2 and V3'], 'R7 M2 K5 T9 V3 H8 places M2 immediately before and T9 immediately after K5.', 'R7 M2 K5 T9 V3 H8');
  add('memory', 'The Symbol Ledger', 'Look only at the order of the four symbols. Which number came after the symbol just before □?', '6', ['3', '8', '1'], 'The previous symbol was △, followed by 6. The square was followed by 1.', '◆ 3 ○ 8 △ 6 □ 1');
  add('memory', 'The Matching Digits', 'Which two letters shared the digit that appeared on both the first and last token?', 'A and F', ['B and D', 'A and E', 'C and F'], 'The first token A2 and last token F2 both used 2. B7 and D7 were another matching pair.', 'A2 B7 C3 D7 E9 F2');
  add('memory', 'The Repeated Number', 'Which digit appeared twice, with exactly TWO other digits between its two appearances?', '2', ['4', '6', '8'], '2 occurred in positions 2 and 5, with 6 and 8 between. The two 4s were adjacent.', '9 2 6 8 2 4 4');
  add('lateral', 'The Counterfeit', 'Twelve identical-looking coins contain exactly one heavier counterfeit. A balance gives left-heavy, right-heavy or equal. What is the minimum number of weighings to GUARANTEE finding it?', '3', ['2', '4', '6'], 'Two weighings give at most nine outcome paths, fewer than 12 coins. Weigh four against four, then isolate the heavier coin from the identified four in at most two more weighings.');
  add('lateral', 'The Switch Room', 'Four switches each control a different lamp. Lamps can only be observed as ON or OFF; no heat or other clues. You may set any switches between visits. What is the fewest visits to identify every switch?', '2 visits', ['1 visit', '3 visits', '4 visits'], 'One visit gives only two states. Two visits create four distinct patterns: off/off, off/on, on/off and on/on.');
  add('lateral', 'The Forbidden Greeting', 'Six guests sit around a circular table. Every guest shakes hands once with everyone EXCEPT their two immediate neighbours. How many handshakes happen?', '9', ['6', '12', '18'], 'Each of six guests shakes three eligible hands. Divide 6 × 3 by 2 because each handshake belongs to two people.');
  add('lateral', 'The Alarm and Camera', 'A vault alarm checks every 6 minutes, starting at 12:00. A camera checks every 7 minutes, starting at 12:03. When will they first check at the same time?', '12:24', ['12:18', '12:20', '12:30'], 'Camera checks occur at 03, 10, 17, 24. The alarm checks at 00, 06, 12, 18, 24. First coincidence: 12:24.');
  add('double', 'The Vault Combination', 'The three digits are all different. The second is twice the first. The third is three less than the second. The three digits add to 17. What is the code?', '485', ['372', '463', '584'], 'Let the first digit be x. The digits sum to x + 2x + (2x − 3) = 17, so x = 4, yielding 485.');
  add('double', 'The Weapon Cipher', 'Solve the cryptic clue “Weapon when WORDS are forged (5)”. Take the second and fourth letters of the answer and add their alphabet positions (A=1, Z=26). What total do they make?', '41', ['39', '38', '43'], 'Rearrange WORDS to SWORD. The second letter is W (23) and the fourth is R (18); 23 + 18 = 41.');
  add('double', 'The Perfect Lie', 'The vault code is one of these four numbers. Exactly TWO of the following statements must be true:\n1. It is odd.\n2. It is divisible by 3.\n3. It is greater than 50.\nWhich code fits?', '54', ['47', '57', '40'], '54 is even, divisible by 3 and greater than 50: exactly two true. 47 has one true, 57 three and 40 none.');
  add('double', 'The Vanishing Pot', 'A thief steals one third of the original pot. A second thief steals one quarter of what remains. There are 18 gold left. How much was in the pot before either theft?', '36', ['24', '30', '48'], 'Two thirds remained after the first theft; three quarters of that is half the original pot. Twice 18 is 36.');
  return Object.freeze(rows);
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
  // Rotate formats where possible without sacrificing the no-repeat rule.
  const lastKind = TEAM_CHALLENGES.find(q=>q.id===seen[seen.length-1])?.kind;
  const varied = eligible.filter(q=>q.kind!==lastKind);
  const q = shuffle(varied.length ? varied : eligible)[0];
  seen.push(q.id);
  s.teamChallenge = {id:q.id, round:s.round, started:now, deadline:now+(q.durationMs||TEAM_CHALLENGE_MS),
    choices:shuffle(q.choices), result:null, reward:0};
  return true;
}
function currentTeamPuzzle(s) {
  return TEAM_CHALLENGES.find(q=>q.id===s.teamChallenge?.id) || LEGACY_TEAM_CHALLENGES.find(q=>q.id===s.teamChallenge?.id);
}
function teamMemoryDeadline(s, q = currentTeamPuzzle(s)) {
  return s.teamChallenge.started + (q?.memoryMs || TEAM_MEMORY_MS);
}
function resolveTeamChallenge(s, choice, now = Date.now()) {
  const c=s.teamChallenge, q=currentTeamPuzzle(s);
  if (!q || !c || c.result !== null || s.phase!==PHASES.MAIN || c.round!==s.round || s.currentFateCard) return false;
  const timedOut=now>=c.deadline;
  if (!timedOut && (!c.choices.includes(choice) || (q.memory && now<teamMemoryDeadline(s,q)))) return false;
  const correct=!timedOut && choice===q.answer;
  c.result=timedOut?'timeout':correct?'correct':'incorrect';
  // Double or Nothing doubles the ordinary challenge reward. Wrong/late
  // answers never remove existing gold. Everything is fictional in-game gold.
  c.reward=correct?(q.kind==='double'?6:3):0;
  s.prizePot=Math.round((s.prizePot+c.reward)*100)/100;
  return true;
}
