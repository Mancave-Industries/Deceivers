const test = require('node:test');
const assert = require('node:assert/strict');
const {loadEngine} = require('./fixture.cjs');
const {run} = loadEngine();
const bank = JSON.parse(run('JSON.stringify(TEAM_CHALLENGES)'));
const q = n => bank[n-1];
function solution(n, value) {
  assert.equal(q(n).answer, String(value), q(n).title);
}
function unique(n, candidates, predicate) {
  assert.deepEqual(candidates.filter(predicate), [q(n).answer], q(n).title);
}
const permutations = arr => arr.length === 0 ? [[]] : arr.flatMap((v,i)=>permutations(arr.filter((_,j)=>i!==j)).map(p=>[v,...p]));
const shift = (str, fn) => Array.from(str,(c,i)=>String.fromCharCode(65+(c.charCodeAt(0)-65+fn(i)+26)%26)).join('');
const letters = nums => String.fromCharCode(...nums.map(n=>64+n));
const reverse = s => [...s].reverse().join('');
const digits = s=>[...s].map(Number);
const count = (arr, pred) => arr.filter(pred).length;
const ints = n => Array.from({length:n},(_,i)=>i);
const pattern = str=>[...str].map(c=>str.indexOf(c)).join(',');
const token = n=>q(n).memory.split(' ');
const beforeAfter = (arr, target)=>[arr[arr.indexOf(target)-1],arr[arr.indexOf(target)+1]].join(' and ');

test('cryptic wordplay and codebreaking decode to the listed answer',()=>{
  solution(4,reverse('TOOL')); solution(5,'SUSPECTS'[0]+'ENTRY');
  solution(6,'THELOGOLDGUARDSLEFT'.slice(5,9));
  solution(7,shift('XCWNV',()=>-2));
  solution(8,reverse('KZCYOXLQ'.split('').filter((_,i)=>i%2===0).join('')));
  solution(9,letters([22,8,4,15].map(n=>n-3)));
  assert.equal([...q(29).answer].sort().join(''),[...'LISTEN'].sort().join(''));
  solution(30,'KNIGHT'.slice(1)); solution(31,'A'+'WAR'+'E'); solution(32,'SUSPECT'[0]+'LIP');
  solution(33,shift('HJPUU',i=>-(1+i%2)));
  solution(34,letters([...'XILDM'].map(c=>91-c.charCodeAt(0))));
  solution(35,[...'SLE'].map((c,i)=>c+'IVR'[i]).join(''));
  solution(36,letters([15,5,21,15].map((n,i)=>n-2-2*(i%2))));
  assert.equal([...'SWORD'].sort().join(''),[...'WORDS'].sort().join(''));
  solution(58,'SWORD'.charCodeAt(1)+'SWORD'.charCodeAt(3)-128);
});
test('all numerical answers follow from the constraints',()=>{
  const silver=ints(30).filter(s=>s+2*s+s+5===29);assert.deepEqual(silver,[6]);solution(10,silver[0]+5);
  solution(11,2*9/3*5+' gold');solution(12,48*3/4*3/2);
  solution(37,(12+8)*5);solution(38,(96-48)/2);
  const a=ints(20).filter(a=>a+4===2*a);assert.deepEqual(a,[4]);solution(39,2*a[0]+4);
  solution(40,(6+189/1.05/60)+':00pm');
  const combos=ints(10).flatMap(a=>ints(10).flatMap(b=>ints(10).map(c=>[a,b,c]))).filter(([a,b,c])=>new Set([a,b,c]).size===3&&b===2*a&&c===b-3&&a+b+c===17);
  assert.deepEqual(combos,[[4,8,5]]);solution(57,combos[0].join(''));
  solution(60,18/(2/3*3/4));
});
test('enumerating testimonies and seating permutations yields a unique solution',()=>{
  unique(13,['Red','Blue','Green'],c=>count([c==='Red',c!=='Blue',c!=='Red'],Boolean)===1);
  let p=permutations(['Ada','Ben','Cleo','Dax']);
  let orders=p.filter(a=>a.indexOf('Dax')<a.indexOf('Ada')&&a.indexOf('Ben')===a.indexOf('Ada')+1&&a.at(-1)!=='Cleo');
  assert.ok(orders.length);assert.deepEqual([...new Set(orders.map(a=>a.at(-1)))],[q(14).answer]);
  orders=p.filter(a=>[1,2].includes(a.indexOf('Ada'))&&a.indexOf('Ben')===a.indexOf('Ada')-1&&a.indexOf('Cleo')>a.indexOf('Ben')&&Math.abs(a.indexOf('Cleo')-a.indexOf('Ada'))!==1);
  assert.deepEqual([...new Set(orders.map(a=>a.at(-1)))],[q(15).answer]);
  unique(41,['Red','Blue','Black','White'],c=>count([['Red','Blue'].includes(c),['Blue','Black'].includes(c),c!=='Red'],Boolean)===2);
  let seats=permutations(['Ada','Bea','Cleo','Dax','Eli']).filter(a=>[0,4].includes(a.indexOf('Eli'))&&Math.abs(a.indexOf('Bea')-a.indexOf('Ada'))===1&&Math.abs(a.indexOf('Bea')-a.indexOf('Eli'))===1&&a.indexOf('Dax')===a.indexOf('Cleo')-1&&a.indexOf('Cleo')<a.indexOf('Ada'));
  assert.equal(seats.length,1);solution(42,seats[0][1]);
  const rooms=permutations([1,2,3,4]).filter(([gold,silver,iron,brass])=>gold>=3&&silver===gold-1&&[1,4].includes(iron)&&brass%2===0&&Math.abs(brass-silver)!==1);
  assert.equal(rooms.length,1);solution(43,'Room '+rooms[0][0]);
  unique(44,['Ada','Ben','Cleo','Dax'],who=>count([who==='Ben',who==='Dax',who!=='Cleo',who!=='Dax'],Boolean)===3);
  unique(59,q(59).choices,s=>{let n=Number(s);return count([n%2===1,n%3===0,n>50],Boolean)===2});
});
test('observation and memory solutions match the displayed evidence',()=>{
  unique(16,q(16).choices,s=>[...s].filter((c,i)=>c!=='4K7R2M'[i]).length===2);
  unique(17,q(17).choices,s=>s[0]===s.at(-1)&&count([...s],c=>'AEIOU'.includes(c))===2&&s[2]!==s[3]);
  unique(18,q(18).choices,s=>s.includes('7')&&s.includes('Q')&&[...new Set(s)].length===s.length-1&&[...new Set(s)].some(c=>s.lastIndexOf(c)-s.indexOf(c)>1));
  solution(19,beforeAfter(token(19),'R'));let t=token(20);solution(20,t[t.indexOf('▲')+1]);t=token(21);solution(21,t[t.indexOf('F8')+2]);
  unique(45,q(45).choices,s=>pattern(s)===pattern('ABACBD'));
  solution(46,['A7','D9','G2','K4'].join(' · '));
  unique(47,q(47).choices,s=>{let [a,b,c,d]=digits(s);return a+c===10&&b===a-c&&d===a+b});
  let chars=[...'8G3H6J2K'];let reversed=chars.filter(c=>/[A-Z]/.test(c)).reverse();
  solution(48,chars.map(c=>/[A-Z]/.test(c)?reversed.shift():c).join(''));
  solution(49,beforeAfter(token(49),'K5'));t=token(50);solution(50,t[t.indexOf('□')-1]);
  t=token(51);solution(51,t.filter(x=>x[1]===t[0][1]).map(x=>x[0]).join(' and '));
  t=token(52);solution(52,[...new Set(t)].find(x=>count(t,c=>c===x)===2&&t.lastIndexOf(x)-t.indexOf(x)===3));
});
test('strategy and timing answers follow from worst-case guarantees',()=>{
  solution(22,Math.ceil(Math.log2(permutations([1,2,3]).length)));
  solution(23,8+2);solution(24,(7-4)+' minutes');
  solution(53,Math.ceil(Math.log(12)/Math.log(3)));
  solution(54,Math.ceil(Math.log2(4))+' visits');
  solution(55,6*(6-3)/2);
  solution(56,'12:'+String(ints(100).find(t=>t>=3&&t%6===0&&(t-3)%7===0)).padStart(2,'0'));
});
test('every case file is selectable, answerable once, and correctly times out without taking gold',()=>{
  const results=JSON.parse(run(`JSON.stringify(TEAM_CHALLENGES.map(q=>{
    const make=()=>{
      const s=createInitialState();startNewSeries(s,['A','B','C','D'],1,[],'known',{verified:!!q.premium,challenges:true});
      s.phase=PHASES.MAIN;s.round=2;s.prizePot=17;s.challengeSeen=TEAM_CHALLENGES.filter(x=>x!==q).map(x=>x.id);
      if(!prepareTeamChallenge(s,1000)||currentTeamPuzzle(s).id!==q.id)throw Error(q.id+' unavailable');
      if(s.teamChallenge.deadline!==1000+q.durationMs)throw Error('wrong deadline');
      return s;
    };
    let correct=make();let wrong=make();let expired=make();
    if(q.memory&&resolveTeamChallenge(correct,q.answer,1000+q.memoryMs-1))throw Error('answered too early '+q.id);
    resolveTeamChallenge(correct,q.answer,8100);
    if(resolveTeamChallenge(correct,q.answer,8200))throw Error('paid twice '+q.id);
    resolveTeamChallenge(wrong,q.choices.find(x=>x!==q.answer),8100);
    resolveTeamChallenge(expired,q.answer,1000+q.durationMs);
    return [q.id,correct.prizePot,wrong.prizePot,expired.prizePot,expired.teamChallenge.result];
  }))`));
  results.forEach(([id,c,w,e,result],i)=>{assert.deepEqual([c,w,e,result],[bank[i].kind==='double'?23:20,17,17,'timeout'],id)});
});
