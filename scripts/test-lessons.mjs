import assert from 'node:assert/strict';
import {lessons,lessonPrompt,lessonReply,lessonObserved,lessonAssessment,auditLesson} from '../supabase/functions/_shared/lesson.ts';
import {gradePractice} from '../supabase/functions/_shared/assessment.ts';
const ids=Array.from({length:47},(_,i)=>i+1).filter(i=>![5,10].includes(i));
const m=content=>({speaker:'manager',content}),c=content=>({speaker:'client',content});
for(const id of ids){
 if([9,19].includes(id)){assert.match(lessonPrompt(id),/СВОБОДНЫЙ/);continue}
 assert.ok(lessons[id]&&lessonObserved(id,lessons[id][1]));
 assert.ok(lessonPrompt(id).includes(lessons[id][0]));
 assert.ok(lessonAssessment(id).includes(lessons[id][2]));
 assert.equal(lessonReply(id,[],'Здравствуйте','Здравствуйте'),'Здравствуйте');
}
const offer=m('Предлагаю по 28 000 рублей за штуку.');
const objection=c(lessonReply(1,[],offer.content,'Высылайте КП.'));
assert.match(objection.content,/Дорого/i);
assert.equal(lessonReply(1,[offer,objection],'С чем сравниваете?','С другим предложением.'),'С другим предложением.');
assert.doesNotMatch(lessonReply(1,[],'Какой пробег у 315/70 R22.5?','Добрый день'),/дорог/i);
assert.match(lessonReply(38,[],offer.content,'Хорошо.'),/15%/);
assert.match(lessonReply(13,[],'Предлагаю вам шины','Договорились.'),/поставщик/);
const strong=[offer,objection,m('С чем сравниваете?'),c('Забираем сами, доставка отдельно.'),m('Тогда сравним до склада, доставка у нас входит. Обсудим завтра?'),c('Давайте завтра в 11')];
function score(tr,l,id=1){
 const p={quality:'normal',stage:'followup',evidence:'Давайте завтра в 11',success:true,summary:'Разбор',outcome:'Назначен контакт',discovery_score:20,communication_score:20,objection_score:20,closing_score:20,value_score:20,points:id===1?{opening:10,authority:25,needs:20,argument:35,next:10}:{opening:15,authority:15,needs:25,argument:25,next:20},strengths:[],weaknesses:[],found:[],missed:[],recommendations:[],lesson:{cue:2,probe:3,need:4,response:5,resolved:true,reason:'Проверка',discountOnly:false,...l}};
 return auditLesson(id,tr,p,gradePractice(p,false,id,tr));
}
const good=score(strong,{});assert.equal(good.success,true);assert.equal(good.score,100);
const weak=score([offer,objection,m('Дам скидку'),strong.at(-1)],{probe:0,need:0,response:0,discountOnly:true});
assert.ok(!weak.success&&weak.score<=40);assert.equal(weak.score,weak.criteria.reduce((s,x)=>s+x[1],0));
const ignored=score([...strong.slice(0,4),m('Мы лучшие!'),strong.at(-1)],{response:0});
assert.ok(ignored.score<60&&!ignored.success);
assert.equal(score([offer,c('Направляйте КП'),...strong.slice(2)],{}).skip,'missing_challenge');
assert.equal(score(strong,{response:4}),null);
assert.equal(score(strong,{cue:0},9).success,true);
assert.equal(score(strong,{cue:0},13).skip,'missing_challenge');
console.log('PASS 43 targeted + 2 free. Controlled evaluator inputs, full marks requested:',{good:good.score,discount:weak.score,ignored:ignored.score});
