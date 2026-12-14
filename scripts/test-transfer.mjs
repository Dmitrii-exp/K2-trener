import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {transferStage} from '../supabase/functions/_shared/live-transfer.ts';
const phrase='Сейчас соединяю вас с закупщиком.';
const manager={speaker:'manager',content:'Я Иван из К2, звоню по поставке шин, кто отвечает за закупки?'};
for(const sid of [4,34]){
 for(const content of ['Не соединю','Сейчас соединяю вас с закупщиком?','Я не могу, перезвоните','Если скажу сейчас соединяю вас с закупщиком.','Дам номер','Сейчас соединяю вас с закупщиком, если уточните цель.'])
   assert.equal(transferStage(sid,[manager,{speaker:'client',content}],true),'invalid');
 assert.equal(transferStage(sid,[manager,{speaker:'manager',content:phrase}],true),'invalid');
 assert.equal(transferStage(sid,[manager,{speaker:'client',content:phrase}],true),'procurement');
}
assert.equal(transferStage(1,[manager,{speaker:'client',content:phrase}],true),'invalid');
registerHooks({resolve(s,c,n){return s.startsWith('jsr:')?{url:'data:text/javascript,',shortCircuit:true}:n(s,c)}});
let handler,sid,prior,requests,failVoice;
globalThis.Deno={env:{get:()=> 'mock'},serve:f=>handler=f};
globalThis.fetch=async (url,opts)=>{
 if(url.includes('/auth/'))return Response.json({id:'mock'});
 if(url.includes('/rpc/'))return Response.json({allowed:true});
 if(url.includes('/saletrening_sessions'))return Response.json([{scenario_id:sid,practice_turn:2,transcript:prior}]);
 assert.equal(url,'https://api.openai.com/v1/live/sessions');
 const req=JSON.parse(opts.body).session;
 requests.push(req);
 if(failVoice&&req.audio.output.voice.id)return Response.json({error:{code:'voice_not_found'}},{status:404});
 return Response.json({session:{id:'mock'},transport:{sdp:'mock'}});
};
await import('../supabase/functions/gpt-live-session/index.ts');
const js=fs.readFileSync('cold-call-voice-v5.js','utf8').replace('window.launchColdCall=launchColdCall;', 'window.start=()=>{callOpen=true;startedAt=42;return startAdvancedLiveConversation()};window.clock=()=>startedAt;window.stop=cleanup;window.retry=startAdvancedLiveConversation;');
for(const mode of ["fallback","normal","hangup","retry"]){
 sid=mode==="fallback"?4:34;
 prior=[];requests=[];failVoice=sid===4;
 let interrupted=false;
 const pcs=[],id='00000000-0000-0000-0000-000000000001';
 class PC{
   constructor(){pcs.push(this)}
   createDataChannel(){return this.dc={readyState:'open',send(){},close(){}}}
   close(){this.closed=true}
   addTrack(){} createOffer(){return {sdp:'mock'}}setLocalDescription(){}setRemoteDescription(){this.dc.onopen()}
 }
 const state={session:{id,scenario:{id:sid,client_role:'Секретарь'}},user:{id:'test'},messages:[]};
 const context={state,console,window:{},document:{getElementById:()=>null},Audio:class{pause(){}},
  coldCall:{advanced:true,liveVoice:'auto'},RTCPeerConnection:PC,navigator:{mediaDevices:{getUserMedia:async()=>({active:true,getTracks:()=>[]})}},
  sb:{auth:{getSession:async()=>({data:{session:{access_token:'fake'}}})}},
  saveSession:async()=>{
    prior=structuredClone(state.messages);
    if(mode==='retry' && state.session.transfer && !interrupted){interrupted=true;prior=[]}
  },
  fetch:async(url,options)=>{assert.equal(JSON.parse(options.body).session_id,id);return handler(new Request(url,options))},
  setTimeout:(fn,n)=>setTimeout(fn,n/50),clearTimeout};
 vm.runInNewContext(js,context);
 await context.window.start();
 const emit=(input,delta)=>pcs.at(-1).dc.onmessage({data:{type:'session.'+input+'_transcript.delta',delta}});
 const wait=()=>new Promise(r=>setTimeout(r,100));
 emit('input',phrase);emit('output','Нет, по какому вопросу?');await wait();
 assert.equal(pcs.length,1);emit('input',manager.content);emit('output','Хорошо. Сейчас соеди');emit('output','няю вас с закупщиком.');
 if(mode==='hangup'){
   const old=pcs[0].dc.send;
   pcs[0].dc.send=()=>{pcs[0].dc.send=old;old();queueMicrotask(()=>context.window.stop())};
   await wait();assert.equal(pcs.length,1);assert.equal(requests.length,1);continue;
 }
 await wait();
 if(mode==='retry'){
   assert(interrupted);assert.equal(requests.length,1);assert.equal(state.session.liveStage,'first');
   await context.window.retry();
 }
 assert.equal(pcs.length,mode==='retry'?3:2);assert(pcs[0].closed);assert.equal(requests[0].audio.output.voice,'gleam');
 assert.match(requests[0].instructions,/Сейчас соединяю/);
 assert.equal(state.session.liveStage,'procurement');assert.equal(context.window.clock(),42);
 assert.equal(state.session.resolvedLiveVoice,failVoice?'meridian':'alexander');
 assert.deepEqual(requests.at(-1).input,[]);assert.match(requests.at(-1).instructions,/другой сотрудник/);
 assert(!requests.at(-1).instructions.includes(manager.content));
 emit('output','Отдел закупок.');await wait();assert.equal(state.messages.length,5);
 assert.equal(state.messages[4].contact,'procurement');assert.equal(state.messages[3].contact,'first');
 context.window.stop();
}
console.log('PASS browser + handler, both scenarios, refusals, transcript, voice fallback, single session and clock (simulated WebRTC and APIs)');
