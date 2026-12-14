import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync('cold-call-voice-v5.js','utf8');
const clock={},ctx={callOpen:true,startedAt:0,timer:null,Date:{now:()=>ctx.time},finish:()=>ctx.ends++,ends:0,$:()=>clock,setStatus(){},setInterval:fn=>fn,clearInterval(){}};
vm.runInNewContext(source.slice(source.indexOf('timer=setInterval(()=>{',source.indexOf('async function launchColdCall')),source.indexOf('if(coldCall?.advanced){',source.indexOf('async function launchColdCall'))),ctx);
for(const sec of [600,601,899,900]){
  ctx.time=sec*1000;ctx.timer();
  assert.equal(ctx.ends,sec===900?1:0);
  if(sec===899)assert.equal(clock.textContent,'14:59');
}
assert.equal(ctx.timer,null);
const html=fs.readFileSync('index.html','utf8');
for(const m of html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim())new vm.Script(m[1]);
const ui={state:{scenarios:[{id:48,title:'Продажа по этапам'}]},coldCall:{mode:'manager'},esc:String,lessonTitle:s=>s.title,COLD_CALL_OBJECTIONS:[]};
vm.runInNewContext(html.slice(html.indexOf('function coldCallScenario'),html.indexOf('function previewSelectedLiveVoice')),ui);
const page=ui.coldCallHome();
assert.match(page,/15 минут/);
assert.doesNotMatch(page,/10 минут/);
const picker=page.match(/<select id="coldLiveVoice"[^>]*>(.*?)<\/select>/s)[1];
assert.deepEqual([...picker.matchAll(/value="(.*?)"/g)].map(x=>x[1]),['auto','alexander','yulia','ivan']);
console.log('PASS 15 minute timer and three voice menu');
