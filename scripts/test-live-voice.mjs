import assert from 'node:assert/strict';
import {practiceCard} from '../supabase/functions/_shared/practice.ts';
import {providerVoice,liveVoice,createLiveSession,voiceStyle} from '../supabase/functions/_shared/live-voice.ts';
for (const [turn, expected] of ['willow','stone','gleam','stone','beacon','gleam'].entries())
  assert.equal(liveVoice(practiceCard(turn,4),'auto'),expected);
assert.equal(liveVoice(practiceCard(0,9),'auto'),'vesper');
assert.equal(liveVoice(practiceCard(0,19),'auto'),'ripple');
for(let id=1;id<=45;id++) for(let i=0;i<12;i++){
  const card=practiceCard(i,id);
  const v=liveVoice(card,'auto');
  assert.equal(liveVoice(practiceCard(i,id),v),v);
  assert.notEqual(v,'alexander');
  assert.equal(liveVoice(card,'voice_untrusted'),v);
  if(!['yulia','ivan'].includes(v))assert.equal(providerVoice(v),v);
  for(const manual of ['alexander','ivan','yulia','meridian','stone','ripple','vesper','cinder','beacon','willow','quartz','gleam','delta'])
    assert.equal(liveVoice(card,manual),manual);
}
assert.deepEqual(providerVoice('alexander'),{id:'voice_6b1efcd0cea08191ab2c5cbb04a016cf'});
assert.match(voiceStyle('alexander'),/только по-русски/);
assert.match(voiceStyle('delta'),/женском/);
for(const [status,code,retry] of [[200,'',false],[404,'model_not_found',true],[403,'model_not_available',true],[400,'invalid_sdp',false],[429,'rate_limit',false],[500,'',false]]){
 const calls=[];
 const result=await createLiveSession(async model=>{
   calls.push(model);
   return Response.json({error:{code}},{status:calls.length===1?status:200});
 });
 assert.deepEqual(calls,retry?['gpt-live-1.1','gpt-live-1']:['gpt-live-1.1']);
 assert.equal(result.model,calls.at(-1));
 assert.equal(result.response.status,retry?200:status);
}
console.log('PASS live voice roles, manual overrides, reconnect and model fallback');

assert.equal(liveVoice(practiceCard(0,1,'Закупщик'),'auto'),'yulia');
assert.equal(liveVoice(practiceCard(0,1,'Финансовый директор'),'auto'),'ivan');
assert.equal(liveVoice(practiceCard(0,1),'alexander'),'alexander');
assert.deepEqual(providerVoice('ivan'),{id:'voice_6b1fabc3861081918990ae529b5863f7'});
assert.notDeepEqual(providerVoice('ivan'),providerVoice('alexander'));
assert.match(voiceStyle('alexander'),/Александр/);
assert.deepEqual(providerVoice('yulia'),{id:'voice_6b1fa895577081919d56665d525c9834'});
assert.match(voiceStyle('yulia'),/женском/);
assert.match(voiceStyle('ivan'),/Иван Васильевич/);
