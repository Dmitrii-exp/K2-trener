import assert from 'node:assert/strict';
import {priceLocked,practiceCard,practiceMemory,practiceRules,protectedReply} from '../supabase/functions/_shared/practice.ts';
import {gradePractice} from '../supabase/functions/_shared/assessment.ts';
import {buildBuyerTireContext} from '../supabase/functions/_shared/product-catalog.ts';
import {buildColdCallBehavior} from '../supabase/functions/_shared/cold-call-behavior.ts';
import {buildSupplierBehavior} from '../supabase/functions/_shared/supplier-behavior.ts';
for(let id=1;id<=47;id++){
 if([5,10].includes(id))continue;
 let ids=new Set();
 for(let n=0;n<12;n++){
  const c=practiceCard(n,id,'Закупщик');
  assert.deepEqual(c,practiceCard(n+12,id,'Закупщик'));
  assert.ok(practiceRules(c).includes(c.fields.role));
  if(c.buyer){
   ids.add(c.supplierId);assert.equal(buildSupplierBehavior({persona_id:c.supplierId}).persona.id,c.supplierId);
  }else{
   ids.add(c.i);
   const v=buildColdCallBehavior({card:c,scenario_role:c.fields.role},()=>0);
   assert.ok(v.instructions.includes('Должность: '+c.fields.role));
   if(c.gate){assert.equal(c.tire,undefined);continue}
   assert.ok(c.tire.price_rub>0);
   if(c.technical)continue;
   for(const message of ['Сколько стоит одна шина?','Во сколько обходится?','Сколько отдаёте за колесо?','Какая закупочная?','Почём?']){
    const prompt=buildBuyerTireContext({card:c},'test',{message}).instructions;
    assert.ok(prompt.includes(c.tire.name)&&prompt.includes(String(c.tire.price_rub)));
    assert.ok(!protectedReply('Берём по 48 тысяч рублей.',c,message).includes('48 тысяч'));
   }
  }
 }
 assert.equal(ids.size,12);
}
const history=Array.from({length:100},(_,i)=>({speaker:i%2?'manager':'client',content:i?'фраза '+i:'14 шин Triangle'}));
assert.match(practiceMemory(history),/14 шин Triangle/);
assert.match(practiceMemory(history),/фраза 99/);
const tr=[{speaker:'client',content:'Хорошо, завтра в 11 обсудим резерв.'}];
let p={quality:'normal',discovery_score:15,objection_score:17,value_score:16,communication_score:17,closing_score:17,stage:'followup',success:false,summary:'итог',outcome:'контакт',strengths:[],weaknesses:[],recommendations:[],found:[],missed:[],points:{opening:12,authority:14,needs:18,argument:20,next:18},evidence:'завтра в 11 обсудим резерв'};
const grade=(x={},buyer=false)=>gradePractice({...p,...x},buyer,buyer?19:13,tr);
assert.equal(grade().score,82);assert.equal(grade().success,true);
for(let x of [{success:'false'},{value_score:undefined},{points:{}},{evidence:'никто не говорил'},{discovery_score:0},{objection_score:21}])assert.equal(grade(x),null);
assert.equal(grade({quality:'refusal'}).success,false);
assert.equal(grade({quality:'technical'}).skip,'technical');
assert.equal(grade({quality:'insufficient'}).skip,'insufficient');
assert.equal(grade({stage:'information'}).success,false);
assert.equal(grade({success:true},true).score,82);
assert.equal(gradePractice({...p,points:{...p.points,needs:15,argument:15},stage:'handoff'},false,4,tr).success,true);
assert.equal(gradePractice({},false,4,tr),null);
console.log('PASS 45 scenarios × 12 cards, voice, prices, memory, evidence, weighted scoring, refusal and unscored calls');

const hidden=practiceCard(1,36,'Закупщик');
assert.ok(priceLocked(hidden,[],'Сколько стоит одна шина?'));
assert.ok(!priceLocked(hidden,[],'Сколько стоит? Хочу сравнить одинаковые условия.'));
assert.ok(!priceLocked(hidden,[{speaker:'manager',content:'Для расчёта КП'}],'Какая цена?'));
assert.equal(priceLocked(practiceCard(1,13,'Закупщик'),[],'Какая цена?'),false);
assert.equal(new Set(Array.from({length:12},(_,n)=>practiceCard(n,34,'Секретарь').fields.priority)).size,12);
await import('./test-scoring.mjs');
