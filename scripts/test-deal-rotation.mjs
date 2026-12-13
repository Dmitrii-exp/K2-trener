import assert from 'node:assert/strict';
import {actOnLab,dealForTurn,newDeal,trainingFacts} from '../supabase/functions/_shared/negotiation-lab.ts';
const roundTrip=d=>JSON.parse(JSON.stringify(d));
let checked=0;
for(const role of ['manager','buyer']){
 const companies=new Set(),products=new Set(),volumes=new Set(),people=new Set();
 for(let i=0;i<12;i++){
  let d=dealForTurn(role,i);
  const card=roundTrip(d.dealCard);
  assert.deepEqual(card,dealForTurn(role,i+12).dealCard);
  companies.add(card.company);products.add(card.product);volumes.add(card.qty);people.add(card.approval);
  assert.ok(d.brief.includes(card.product)&&d.brief.includes(card.qty+' шт.'));
  assert.match(d.brief,/12 месяцев, в течение 7 дней/);
  if(role==='buyer')assert.doesNotMatch(JSON.stringify(d),/27 000|26 500|28 000/);
  else for(const v of ['28 000','27 000','26 500','100% предоплата','18 000','3 рабочих дня','60 шин'])assert.ok(d.brief.includes(v));
  const steps=role==='manager'?5:4;
  for(let j=0;j<steps;j++){
   assert.equal(d.stage,j);
   const pricing=role==='manager'&&j===3;
   const listening={probe:'С чем сравнили цену?',need:'У других доставка включена',answer:'При предоплате включим доставку вместо скидки'};
   const user=pricing?listening.answer:'Подтвердим условие этапа '+j;
   const reply=role==='manager'&&j===0?'Передаю контакт 88005353555':'Подтверждаю условие этапа '+j;
   const check=input=>{
    assert.ok(input.facts.includes(card.company)&&input.facts.includes(card.product)&&input.facts.includes(card.qty+' шт.')&&input.facts.includes(card.approval));
    assert.ok(input.facts.includes(trainingFacts.slice(trainingFacts.indexOf('В наличии 60 шин.'))));
    assert.ok(input.facts.includes(String(card.qty*28000+18000)+' ₽'));
    assert.equal((input.previous||input.agreements).length,j);
   };
   if(pricing){
    const skipped=await actOnLab('deal',roundTrip(d),'reply','Дам скидку',async()=>({reply:'Согласен на скидку'}));
    const denied=await actOnLab('deal',skipped,'advance','',async()=>({passed:true,stagePoints:[10,12,8],feedback:'Ок',agreements:[{employee_quote:'Дам скидку',counterpart_quote:'Согласен на скидку'}]}));
    assert.equal(denied.stage,3);
    d=await actOnLab('deal',roundTrip(d),'reply',listening.probe,async()=>({reply:listening.need}));
   }
   d=await actOnLab('deal',roundTrip(d),'reply',user,async(_,input)=>{check(input);return {reply}});
   d=await actOnLab('deal',roundTrip(d),'advance','',async(_,input)=>{check(input);return {passed:true,stagePoints:d.scorePlan[d.stage].map(x=>x[1]),listening,feedback:'Верно',agreements:[{employee_quote:user,counterpart_quote:reply}]}});
   assert.deepEqual(d.dealCard,card);checked++;
  }
  assert.equal(d.finished,true);assert.equal(d.result.score,100);assert.equal(d.score,100);
 }
 assert.deepEqual([companies.size,products.size,volumes.size,people.size],[12,12,12,6]);
 const old=newDeal(role);
 await actOnLab('deal',old,'reply','Здравствуйте',async(_,input)=>{assert.equal(input.facts,trainingFacts);return {reply:'Добрый день'}});
}
console.log('PASS',checked,'stage transitions with mocked AI, two roles, preserved terms, original deals unchanged');
