-- Reserve the application scenario ID without overwriting an existing row.
do $$
declare new_id bigint;
begin
 if exists(select 1 from public.saletrening_scenarios where id=48 and title='Холодный звонок — Продажа по этапам') then return; end if;
 insert into public.saletrening_scenarios(title,description,difficulty,client_role,industry,objective,client_mood,active)
 values ('Холодный звонок — Продажа по этапам',
 'Один голосовой звонок в автопарк. Механик оценивает шины, закупщик согласует поставку, финансовый директор торгуется.',
 'Средняя','Механик','Грузовые шины',
 'Выясните требования механика и добейтесь одобрения шины. Согласуйте варианты, цену и поставку с закупщиком. Защитите условия перед финансовым директором или договоритесь о взаимной уступке.',
 'Деловой',true) returning id into new_id;
 if new_id<>48 then raise exception 'Unexpected scenario ID %',new_id; end if;
end $$;
