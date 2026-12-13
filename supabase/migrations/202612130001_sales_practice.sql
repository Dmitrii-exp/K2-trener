-- Concurrent starts serialize per employee and role. The next card is independent of device.
create table public.practice_rotation (
 employee uuid not null references auth.users(id) on delete cascade,
 track text not null, turn bigint not null, primary key(employee,track)
);
alter table public.practice_rotation enable row level security;
revoke all on public.practice_rotation from public,anon,authenticated;
alter table public.saletrening_sessions add column practice_turn bigint, add column practice_facts text;
alter table public.negotiation_labs add column practice_turn bigint;
create function public.assign_practice_turn() returns trigger language plpgsql security definer set search_path='' as $$
declare person uuid; lane text; n bigint;
begin
 if tg_table_name='saletrening_sessions' then
  person:=new.employee_id;
  lane:=case when new.scenario_id between 19 and 33 then 'buyer' else 'manager' end;
  new.practice_facts:=left(new.practice_facts,4000);
 else
  if new.kind='review' then return new; end if;
  person:=new.owner_id; lane:=new.kind||':'||coalesce(new.data->>'role','manager');
 end if;
 if person is null then return new; end if;
 insert into public.practice_rotation as r(employee,track,turn) values(person,lane,floor(random()*12)::int)
 on conflict(employee,track) do update set turn=r.turn+1 returning turn into n;
 new.practice_turn:=n;
 return new;
end $$;
revoke all on function public.assign_practice_turn() from public,anon,authenticated;
create trigger assign_training_turn before insert on public.saletrening_sessions for each row execute function public.assign_practice_turn();
create trigger assign_lab_turn before insert on public.negotiation_labs for each row execute function public.assign_practice_turn();
update public.saletrening_scenarios set client_role='Сотрудник автопарка',objective='Установить, кто выбирает и кто закупает шины. Получить контакт ЛПР, перевод звонка или согласованное время связи.',description='Первый контакт с сотрудником автопарка. Выясните полномочия и получите доступ к ответственному за закупку.',updated_at=now() where id=4;
update public.saletrening_scenarios set objective='Выяснить, кто утверждает закупку в головном офисе, и согласовать передачу предложения ответственному.',updated_at=now() where id=16;
-- Keep fixed buyer IDs 19–33, leave all existing assignments intact.
insert into public.saletrening_scenarios(id,title,client_role,description,objective,difficulty,client_mood,industry)
select id,title,role,description,objective,level,mood,'Грузовые шины' from (values
(34,'Секретарь на линии','Секретарь','Первый звонок на общий номер транспортной компании.','Объяснить цель и получить перевод или способ связи с закупщиком.','Средняя','Занят'),
(35,'Разговор с механиком','Главный механик','Обсудите работу шин на маршруте и порядок технического согласования.','Выявить техническую проблему и договориться о контакте с закупщиком.','Средняя','Деловой'),
(36,'Закупщик скрывает цену','Закупщик','Собеседник не готов сразу раскрывать коммерческие условия.','Обосновать запрос и получить сопоставимый ориентир или способ сравнения.','Сложная','Осторожный'),
(37,'Десять лет с одним поставщиком','Директор по снабжению','У компании долгие отношения с действующим поставщиком.','Найти повод для резервной поставки без давления на клиента.','Сложная','Сдержанный'),
(38,'Конкурент дешевле на 15%','Закупщик','У клиента есть предложение на 15% ниже вашей цены.','Сопоставить комплектацию и полную стоимость, обосновать разницу и согласовать шаг.','Сложная','Аналитик'),
(39,'Утверждён только один бренд','Главный инженер','Автопарк работает по перечню допущенных моделей.','Узнать порядок допуска альтернативы и согласовать техническую проверку.','Сложная','Скептик'),
(40,'Отсрочка на 60 дней','Финансовый директор','Согласуйте условия оплаты поставки.','Узнать причину требования и обсудить взаимовыгодный график платежей.','Сложная','Деловой'),
(41,'Закупки через тендер','Специалист по тендерам','Поставщиков выбирают по регламенту.','Узнать сроки, порядок аккредитации и согласовать подачу заявки.','Средняя','Формальный'),
(42,'Отказ от тестовой партии','Начальник автоколонны','Клиент опасается экспериментов на рабочей технике.','Согласовать ограниченный тест, контрольную ось, критерий и дату проверки.','Сложная','Осторожный'),
(43,'Высокая стоимость километра','Начальник транспортного отдела','Клиент недоволен ходимостью шин.','Выяснить условия эксплуатации, обсудить стоимость километра и согласовать замер.','Средняя','Аналитик'),
(44,'Автопарк с закупками на 40 млн ₽ в год','Главный инженер','В крупном парке технический и коммерческий выбор разделены.','Выяснить цепочку принятия решения и получить доступ к следующему участнику.','Сложная','Сдержанный'),
(45,'Закупка в следующем сезоне','Руководитель снабжения','Ближайшая потребность отложена до следующего сезона.','Выяснить цикл планирования и назначить контакт до утверждения бюджета.','Средняя','Занят'),
(46,'Клиент пропал после КП','Закупщик','После отправки предложения два обращения остались без ответа.','Уточнить, дошло ли КП, выяснить препятствие и согласовать дальнейшую связь.','Средняя','Занят'),
(47,'КП для торга с поставщиком','Коммерческий директор','Клиент запрашивает подробное предложение без обязательств.','Проверить реальность закупки и согласовать встречное действие до уступок.','Сложная','Деловой')
) as v(id,title,role,description,objective,level,mood);
alter table public.saletrening_scenarios alter column id restart with 48;
-- Commit score and training history together, reject stale transcripts.
create function public.save_practice_assessment(p_id uuid,p_owner uuid,p_ev jsonb,p_transcript jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare company uuid;
begin
 update public.saletrening_sessions set total_score=(p_ev->>'overall_score')::int,
 ai_summary=p_ev->>'summary',ai_evaluation=p_ev,feedback=p_ev->>'summary',status='completed',completed_at=now(),updated_at=now()
 where id=p_id and employee_id=p_owner and transcript=p_transcript and total_score is null
 returning company_id into company;
 if not found then raise exception 'training_changed'; end if;
 insert into public.session_scores(session_id,employee_id,company_id,overall_score,discovery_score,objection_score,value_score,closing_score,communication_score,strengths,weaknesses,recommendations)
 values(p_id,p_owner,company,(p_ev->>'overall_score')::int,(p_ev->>'discovery_score')::int,(p_ev->>'objection_score')::int,(p_ev->>'value_score')::int,(p_ev->>'closing_score')::int,(p_ev->>'communication_score')::int,p_ev->'strengths',p_ev->'weaknesses',p_ev->'recommendations')
 on conflict(session_id) do update set overall_score=excluded.overall_score,discovery_score=excluded.discovery_score,objection_score=excluded.objection_score,value_score=excluded.value_score,closing_score=excluded.closing_score,communication_score=excluded.communication_score,strengths=excluded.strengths,weaknesses=excluded.weaknesses,recommendations=excluded.recommendations;
end $$;
revoke all on function public.save_practice_assessment(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.save_practice_assessment(uuid,uuid,jsonb,jsonb) to service_role;
