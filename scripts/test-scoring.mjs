import assert from 'node:assert/strict';
import fs from 'node:fs';
import {scenarioScales,gradePractice,scoringPrompt} from '../supabase/functions/_shared/assessment.ts';
import {lessons} from '../supabase/functions/_shared/lesson.ts';
import {dealForTurn,actOnLab} from '../supabase/functions/_shared/negotiation-lab.ts';
const previews=JSON.parse(fs.readFileSync('manager-history.js','utf8').match(/window\.practiceScales=(.*);/)[1]);
assert.deepEqual(Object.keys(scenarioScales),Object.keys({...lessons,9:true,19:true}));
assert.equal(new Set(Object.values(scenarioScales).map(JSON.stringify.bind(JSON))).size,46);
for(const [key,scale] of Object.entries(scenarioScales)){
 const id=Number(key),buyer=id>=19&&id<=33;
 assert.equal(scale.length,5);
 assert.equal(scale.reduce((n,x)=>n+x[2],0),100);
 assert.deepEqual(previews[key],scale.map(x=>x.slice(1)));
 assert.ok(scoringPrompt(id).includes(JSON.stringify(scale)));
 const p={quality:'normal',stage:'information',success:false,summary:'Разбор',outcome:'Диалог',strengths:[],weaknesses:[],found:[],missed:[],recommendations:[],discovery_score:10,objection_score:10,value_score:10,closing_score:10,communication_score:10};
 const grade=points=>gradePractice({...p,points},buyer,id,[]);
 const high=Object.fromEntries(scale.map(([k,,max])=>[k,max]));
 assert.equal(grade(high).score,100);
 assert.equal(grade(Object.fromEntries(scale.map(([k])=>[k,1]))).score,5);
 for(const [k,,max] of scale){
  assert.equal(grade({...high,[k]:max+1}),null);
  assert.equal(grade({...high,[k]:1}).score,101-max);
 }
}
for(const role of ['manager','buyer']){
 let d=dealForTurn(role,0);
 const employee_quote='Подтверждаю условия',counterpart_quote='Согласен, контакт 88005353555';
 d.messages.push({role:'user',stage:0,content:employee_quote},{role:'assistant',stage:0,content:counterpart_quote});
 const check=(action,passed,stagePoints)=>actOnLab('deal',structuredClone(d),action,'',async()=>({passed,feedback:'Проверено',agreements:[{employee_quote,counterpart_quote}],stagePoints}));
 await assert.rejects(check('advance',true,[99,99,99]),/оценка/);
 d=await check('advance',false,[1,2,3]);
 assert.equal(d.score,0);assert.equal(d.reports.length,0);
 assert.equal((await check('finish',true,[1,2,3])).result.score,6);
 assert.equal((await check('advance',true,[1,2,3])).score,6);
}
console.log('PASS 46 scales, catalog, bounds, individual weights, retries and early finish');
const html=fs.readFileSync('index.html','utf8');
assert.doesNotMatch(html,/tokens truncated|Warning: truncated output/);
assert.match(html,/window\.practiceScales/);
for(const block of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi))new Function(block[1]);
