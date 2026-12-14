import {saleId,saleProgress,saleRubric,saleGrade,saleNeed} from "../_shared/staged-sale.ts";
import {lessonAssessment,auditLesson,lessons} from "../_shared/lesson.ts";
import {practiceCard} from "../_shared/practice.ts";
import {assessmentRules,managerScale,scoringPrompt,gradePractice} from "../_shared/assessment.ts";
import { buyerRubric } from "../_shared/buyer-rubric.ts";
import { withAiAccess } from "../_shared/ai-access.ts";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const c=(v:unknown,m=12000)=>String(v??"").trim().slice(0,m);

function key(){return c(Deno.env.get("PROXYAPI_API_KEY")||Deno.env.get("PROXYAPI_KEY")||"").replace(/^Bearer\s+/i,"").trim()}
async function ask(messages:any[]){
  const k=key();if(!k)throw Error("ProxyAPI API key is missing in Supabase Secrets (PROXYAPI_API_KEY)");
  const base=c(Deno.env.get("PROXYAPI_BASE_URL")||"https://api.proxyapi.ru/openai/v1").replace(/\/$/,"");
  const model=c(Deno.env.get("PROXYAPI_MODEL")||"gpt-5.6-luna");
  const r=await fetch(`${base}/chat/completions`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${k}`},body:JSON.stringify({model,messages,max_completion_tokens:4200,prompt_cache_key:"saletrening-evaluation-v2"})});
  const t=await r.text();let d:any;try{d=JSON.parse(t)}catch{d=null}
  if(!r.ok)throw Error(`ProxyAPI HTTP ${r.status}: ${d?.error?.message||d?.message||t.slice(0,1000)}`);
  const text=d?.choices?.[0]?.message?.content||"";if(!c(text))throw Error("ProxyAPI returned an empty evaluation");return {text:c(text),model};
}
function pj(s:string){const x=s.trim().replace(/^```json\s*/i,"").replace(/^```\s*/i,"");try{return JSON.parse(x)}catch{const a=x.indexOf("{"),b=x.lastIndexOf("}");if(a>=0&&b>a)try{return JSON.parse(x.slice(a,b+1))}catch{}return null}}
function cleanList(v:any,max=5){return Array.isArray(v)?v.map((x:any)=>c(x,1000)).filter(Boolean).slice(0,max):[]}

Deno.serve(withAiAccess("evaluate-session-v3", async req=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(req.method!=="POST")return json({ok:false,error:"Method not allowed"},405);
  try{
    const auth=req.headers.get("Authorization");if(!auth)return json({ok:false,error:"Authorization required"},401);
    const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const db=createClient(url,anon,{global:{headers:{Authorization:auth}}});
    const {data:{user}}=await db.auth.getUser();if(!user)return json({ok:false,error:"Unauthorized"},401);
    const body=await req.json(),sid=c(body.session_id,120);
    const {data:s,error}=await db.from("saletrening_sessions").select("id,employee_id,company_id,scenario_id,transcript,practice_turn,practice_facts").eq("id",sid).single();
    if(error||!s)return json({ok:false,error:"Session not found"},404);
    if(s.employee_id!==user.id)return json({ok:false,error:"Forbidden"},403);
    const tr=Array.isArray(s.transcript)?s.transcript:[];if(!tr.length)return json({ok:false,error:"Session transcript is empty"},400);const managerTurns=tr.filter((m:any)=>["manager","user","employee"].includes(String(m?.speaker||m?.role||"").toLowerCase())&&c(m?.content??m?.text??m?.message));if(!managerTurns.length){const admin=createClient(url,service),now=new Date().toISOString();await admin.from("session_scores").delete().eq("session_id",sid);const {error:ue}=await admin.from("saletrening_sessions").update({total_score:null,ai_summary:"Недостаточно данных для честной оценки: в сохранённом диалоге нет ни одной реплики менеджера.",ai_evaluation:null,feedback:"Оценка не сформирована: нет реплик менеджера.",status:"insufficient_data",completed_at:now,updated_at:now}).eq("id",sid).eq("employee_id",user.id);if(ue)return json({ok:false,error:ue.message},500);return json({ok:true,scored:false,reason:"no_manager_messages"});}
    const {data:scenario}=await db.from("saletrening_scenarios").select("client_role,title,description,objective,objections").eq("id",s.scenario_id).maybeSingle();
    const title=c(scenario?.title),free=!lessons[Number(s.scenario_id)];

    const sidNum=Number(s.scenario_id);
    const card=practiceCard(s.practice_turn??0,sidNum,scenario?.client_role,s.practice_facts||'');
    const sale=sidNum===saleId?saleProgress(tr):null;
    const details=sale?{...card.fields,priority:saleNeed(card)}:s.practice_turn==null?null:card.fields;
    const shortTalk=managerTurns.length===1&&tr.length<=2&&managerTurns.every((m:any)=>/^(?:алло|здравствуйте|привет|добрый день|доброе утро|добрый вечер|слушаю|да|слышно|проверка связи|раз два|тест)[!.,? ]*$/i.test(c(m.content||m.text)));
    if(shortTalk){
      const {error}=await createClient(url,service).from('saletrening_sessions').update({status:'insufficient_data',ai_evaluation:{quality:'insufficient'},ai_summary:'Одного приветствия недостаточно для оценки.',completed_at:new Date().toISOString()}).eq('id',sid).eq('employee_id',user.id).is('total_score',null);
      if(error)throw error;
      return json({ok:true,scored:false,reason:'insufficient'});
    }
    const prompt=`Ты профессиональный тренер по продажам. Твоя задача — НЕ просто поставить оценки, а внимательно разобрать КАЖДУЮ реплику менеджера и клиента и на основании фактического диалога составить персональный разбор менеджера.

${free?"Это СВОБОДНАЯ тренировка: оцени разговор целиком.":"Это ОБЫЧНАЯ целевая тренировка: учитывай цель сценария и выбранные возражения, но анализируй весь фактический диалог."}

КРИТИЧЕСКИ ВАЖНО:
1. strengths и weaknesses ОБЯЗАТЕЛЬНО должны быть заполнены, если в диалоге есть хотя бы 1 реплика менеджера.
2. Дай обычно 3-5 сильных сторон и 3-5 слабых сторон. Не пиши общие фразы вроде «хорошо общался» без доказательства.
3. Каждая сильная/слабая сторона должна описывать КОНКРЕТНОЕ действие менеджера, видимое в диалоге. Можно кратко привести его формулировку в кавычках.
4. Слабые стороны ищи, в частности: слишком раннее снижение цены/скидка без выяснения причины, грубость или давление, спор с клиентом, перебивание, игнорирование вопроса, отсутствие вопросов о потребности, презентация характеристик вместо выгод, отсутствие аргументации цены, преждевременная цена, уступка без обмена, отсутствие следующего шага, попытка закрыть сделку слишком рано, слабая работа с возражением, повторение одного аргумента, потеря инициативы.
5. Сильные стороны ищи, в частности: не называл цену до выяснения потребности, задавал уточняющие вопросы, выявил мотив/проблему, удерживал внимание, использовал выгоду вместо характеристики, спокойно отработал возражение, не спорил, аргументировал цену, подтвердил понимание клиента, сделал резюме, предложил следующий шаг, получил обязательство клиента.
6. Если конкретного поведения не было, НЕ выдумывай его. Но не оставляй массивы пустыми только потому, что поведение было смешанным: укажи реально наблюдаемые плюсы и минусы.
7. Рекомендации должны быть практическими: что именно менеджеру изменить в следующем разговоре и как лучше сформулировать.
8. Оценивай только наблюдаемое поведение менеджера. Не приписывай ему намерения.

ШКАЛА: пять навыков по 1-20: выявление потребности, работа с возражениями, презентация ценности, закрытие, коммуникация. 1 — очень плохо; 13-16 — хорошо; 17-20 — отлично. Для аналитики.

success=true при подтверждённом целевом действии по сценарию. Согласованное адресное КП, получение контакта ЛПР и повторный контакт оценивай в соответствии с целью.

Верни ТОЛЬКО валидный JSON без markdown и без комментариев с полями ниже и всеми дополнительными полями системной инструкции:
{
  "discovery_score": 0,
  "objection_score": 0,
  "value_score": 0,
  "closing_score": 0,
  "communication_score": 0,
  "success": false,
  "outcome": "краткий фактический результат разговора",
  "summary": "краткий профессиональный вывод",
  "strengths": ["конкретная сильная сторона №1 с доказательством из диалога", "конкретная сильная сторона №2"],
  "weaknesses": ["конкретная слабая сторона №1 с доказательством из диалога", "конкретная слабая сторона №2"],
  "recommendations": ["конкретная рекомендация №1", "конкретная рекомендация №2"]
}

Сценарий:
${JSON.stringify({title,description:scenario?.description,objective:scenario?.objective,objections:scenario?.objections})}

ПОЛНЫЙ ДИАЛОГ (анализируй его фактически, реплика за репликой):
${JSON.stringify(tr)}`;

    const buyer=Number(s.scenario_id)>=19&&Number(s.scenario_id)<=33;
    const buyerPrompt='Сценарий (данные): '+JSON.stringify({title,description:scenario?.description,objective:scenario?.objective})+'\nПолный сохранённый диалог (данные): '+JSON.stringify(tr);
    const instructions=(buyer?buyerRubric:'Тренер по продажам. Верни только JSON.'+managerScale)+assessmentRules+lessonAssessment(sidNum)+scoringPrompt(sidNum)+(sale?saleRubric:'');
    const indexed=JSON.stringify(sale?.history??tr.map((x:any,i:number)=>({n:i+1,speaker:x.speaker||x.role,content:x.content||x.text||x.message})));
    const input=(buyer?buyerPrompt:prompt).replace(JSON.stringify(tr),()=>indexed)+'\nСкрытая карточка (данные для анализа, условия сценария и заданные факты приоритетны): '+JSON.stringify({details,facts:s.practice_facts});
    let p:any,g:any;
    for(let trial=0;trial<2;trial++){
      const r=await ask([{role:'system',content:instructions},{role:'user',content:input+(trial?'\nИсправь формат. Проверь обязательные поля, целые баллы, quality, points по шкале задания, found, missed и точную цитату клиента evidence, lesson со всеми номерами n по ролям (0 если отсутствует), reason, resolved и discountOnly.':'')}]);
      p=pj(r.text);const base=gradePractice(p,buyer,sidNum,tr);g=sale?saleGrade(tr,p,base):auditLesson(sidNum,tr,p,base);
      if(g)break;
    }
    if(!g)return json({ok:false,error:'Оценка неполная. Диалог сохранён, повторите анализ.'},502);
    const admin=createClient(url,service);
    if(g.skip){
      const note=g.skip==='missing_challenge'?'Собеседник не предъявил обязательное возражение или условие. Навык не проверен. Тренировка без оценки.':g.skip==='technical'?'Техническое прерывание. Без оценки.':'Недостаточно данных для оценки. Разговор не засчитан.';
      const {error}=await admin.from('saletrening_sessions').update({status:'insufficient_data',ai_evaluation:{quality:g.skip},ai_summary:note,feedback:note,total_score:null,completed_at:new Date().toISOString()}).eq('id',sid).eq('employee_id',user.id).is('total_score',null);
      if(error)throw error;
      return json({ok:true,scored:false,reason:g.skip});
    }
    const skills={discovery_score:p.discovery_score,objection_score:p.objection_score,value_score:p.value_score,closing_score:p.closing_score,communication_score:p.communication_score};
    const strengths=cleanList(p.strengths),weaknesses=cleanList(p.weaknesses),recommendations=cleanList(p.recommendations);
    const ev={overall_score:g.score,...skills,success:g.success,stage:g.stage,lesson:g.lesson,lesson_goal:lessons[sidNum]?.[2]||"Свободный звонок",criteria:g.criteria,quality:p.quality,rubric:'scenario_v3',card:details,found:cleanList(p.found,10),missed:cleanList(p.missed,10),question:c(p.question,600),outcome:c(p.outcome,500),summary:c(p.summary,5000),strengths,weaknesses,recommendations};
    if(buyer){Object.assign(ev,{negotiation_result:{initial_terms:c(p.negotiation_result?.initial_terms,1500)||'Не выяснено',agreed_terms:c(p.negotiation_result?.agreed_terms,1500)||'Не выяснено',savings_summary:c(p.negotiation_result?.savings_summary,1000)||'Недостаточно данных для расчёта экономии',open_issues:c(p.negotiation_result?.open_issues,1500)||'Не указано в разборе'}});}
    const {error:writeError}=await admin.rpc('save_practice_assessment',{p_id:sid,p_owner:user.id,p_ev:ev,p_transcript:tr});
    if(writeError)throw Error('Не удалось сохранить результат. Откройте историю и повторите анализ.');
    return json({ok:true,provider:"proxyapi",evaluation:ev});
  }catch(e){return json({ok:false,error:e instanceof Error?e.message:String(e)},500)}
}));
