const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const wait = () => new Promise(resolve => setTimeout(resolve, 40));
function fixture() {
  const lines = [], events = [], urls = [];
  const synth = {
    getVoices: () => [{lang:'en-GB', localService:false}, {lang:'en-GB', localService:true}],
    speak(line) { lines.push(line); line.onstart(); },
    cancel() { events.push('cancel'); }
  };
  const context = vm.createContext({
    window:{addEventListener(){}, speechSynthesis:synth, SpeechSynthesisUtterance:class { constructor(text){this.text=text;} }},
    document:{addEventListener(){}}, setTimeout, clearTimeout,
    fetch:async url => { urls.push(url); return {ok:false,status:404}; }
  });
  for (const file of ['narration','sound']) vm.runInContext(fs.readFileSync('js/'+file+'.js','utf8'),context);
  const sound = vm.runInContext('Sound',context);
  sound._onEvent(type => events.push(type));
  sound.setEnabled(true);
  sound.setNarrationLevel('full');
  const say = name => sound.narrate(['handoff'], null, {publicName:name});
  return {sound, lines, events, urls, say, synth};
}
test('a whole line uses the public name and a local voice only',async()=>{
  const {lines,events,urls,say}=fixture();
  say('Jo-Anne');await wait();
  assert.equal(lines[0].text,'Pass the phone to Jo-Anne.');
  assert.ok(lines[0].voice.localService);
  lines[0].onend();
  say('Maeve');await wait();
  assert.equal(lines[1].text,'Maeve, you’re up next.');
  lines[1].onend();
  assert.ok(!urls.join().includes('Jo-Anne'));
  assert.equal(events.filter(x=>x==='named-handoff').length,2);
});
test('mute cancels speech and stale errors cannot restart it',async()=>{
  const {lines,events,sound,say}=fixture();
  say('Leo');await wait();sound.setEnabled(false);
  lines[0].onerror();say('Ana');await wait();
  assert.equal(lines.length,1);assert.ok(events.includes('cancel'));assert.ok(!events.includes('clip-failed'));
});
test('partial, off, private screens and non-handover pools never speak names',async()=>{
  const {lines,sound,say}=fixture();
  sound.setNarrationLevel('partial');say('Ana');await wait();
  sound.setNarrationLevel('full');say('Ana');sound.dismissHandoff();await wait();
  sound.narrate(['discussion'],null,{publicName:'Ana'});await wait();
  sound.setEnabled(false);say('Ana');await wait();assert.equal(lines.length,0);
});
test('remote-only devices attempt the original recording',async()=>{
  const {synth,say,lines,events}=fixture();
  synth.getVoices=()=>[{lang:'en-GB',localService:false}];
  say('Amir');await wait();assert.equal(lines.length,0);assert.ok(events.includes('clip-failed'));
});
test('quick turns cancel the old voice before the next one starts',async()=>{
  const {say,lines,events}=fixture();
  say('Alex');await wait();say('Sofia');await wait();
  assert.equal(events.filter(e=>e==='cancel').length,1);
  assert.match(lines[1].text,/Sofia/);lines[1].onend();
});
