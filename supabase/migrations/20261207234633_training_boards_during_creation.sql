begin;

grant insert (tactical_board) on public.training_exercises to authenticated;

create or replace function naya_private.validate_tactical_board()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  exercise_team_id uuid;
begin
  if jsonb_typeof(new.tactical_board -> 'players') is distinct from 'array'
    or jsonb_typeof(new.tactical_board -> 'arrows') is distinct from 'array' then
    raise check_violation using message = 'Expected players and arrows on the tactical board';
  end if;

  select team_id into exercise_team_id from public.training_plans where id = new.plan_id;

  if exists (
    select 1 from jsonb_array_elements(new.tactical_board -> 'players') as marker(value)
    where not naya_private.valid_tactical_point(marker.value)
      or not exists (
        select 1 from public.players
        where team_id = exercise_team_id and id::text = marker.value ->> 'playerId'
      )
  ) or exists (
    select 1 from jsonb_array_elements(new.tactical_board -> 'players') as marker(value)
    group by marker.value ->> 'playerId' having count(*) > 1
  ) then
    raise check_violation using message = 'Board players must belong to the exercise team and appear once';
  end if;

  if exists (
    select 1 from jsonb_array_elements(new.tactical_board -> 'arrows') as arrow(value)
    where not coalesce(arrow.value ->> 'kind' in ('pass', 'movement'), false)
      or not coalesce(arrow.value ->> 'id' ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$', false)
      or not naya_private.valid_tactical_point(arrow.value -> 'from')
      or not naya_private.valid_tactical_point(arrow.value -> 'to')
      or (arrow.value #> '{from,x}' = arrow.value #> '{to,x}'
        and arrow.value #> '{from,y}' = arrow.value #> '{to,y}')
  ) or exists (
    select 1 from jsonb_array_elements(new.tactical_board -> 'arrows') as arrow(value)
    group by arrow.value ->> 'id' having count(*) > 1
  ) then
    raise check_violation using message = 'Board arrows must have valid and distinct endpoints';
  end if;

  if tg_op = 'UPDATE' and new.tactical_board is distinct from old.tactical_board then
    new.board_revision := old.board_revision + 1;
  end if;
  return new;
end;
$$;

drop trigger validate_tactical_board on public.training_exercises;
create trigger validate_tactical_board
before insert or update of tactical_board on public.training_exercises
for each row execute function naya_private.validate_tactical_board();

create or replace function public.save_training_plan(
  p_team_id uuid,
  p_plan_id uuid,
  p_revision integer,
  p_training_date date,
  p_exercises jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_plan_id uuid;
  saved_exercise_id uuid;
  kept_exercises uuid[] := '{}';
  exercise record;
begin
  if jsonb_typeof(p_exercises) is distinct from 'array' then
    raise invalid_parameter_value using message = 'Expected an array of exercises';
  end if;

  if p_plan_id is null then
    insert into public.training_plans (team_id, training_date)
    values (p_team_id, p_training_date)
    returning id into saved_plan_id;
  else
    update public.training_plans
    set training_date = p_training_date, revision = revision + 1
    where id = p_plan_id and team_id = p_team_id and revision = p_revision
    returning id into saved_plan_id;

    if not found then
      if exists (select 1 from public.training_plans where id = p_plan_id and team_id = p_team_id) then
        raise sqlstate 'PT409' using message = 'The training plan was edited after it was opened';
      end if;
      raise insufficient_privilege using message = 'Training plan does not exist or cannot be edited';
    end if;
  end if;

  for exercise in
    select
      (item.value ->> 'id')::uuid as id,
      item.ordinality::integer as position,
      btrim(item.value ->> 'name') as name,
      coalesce(item.value ->> 'description', '') as description,
      coalesce(item.value -> 'board', '{"players":[],"arrows":[]}'::jsonb) as board
    from jsonb_array_elements(p_exercises) with ordinality as item(value, ordinality)
  loop
    if exercise.id is null then
      insert into public.training_exercises (plan_id, position, name, description, tactical_board)
      values (saved_plan_id, exercise.position, exercise.name, exercise.description, exercise.board)
      returning id into saved_exercise_id;
    else
      if exercise.id = any(kept_exercises) then
        raise invalid_parameter_value using message = 'Duplicate training exercise';
      end if;

      update public.training_exercises
      set position = exercise.position, name = exercise.name, description = exercise.description,
          tactical_board = exercise.board
      where id = exercise.id and plan_id = saved_plan_id
      returning id into saved_exercise_id;

      if not found then
        raise invalid_parameter_value using message = 'The exercise is not part of this plan';
      end if;
    end if;

    kept_exercises := array_append(kept_exercises, saved_exercise_id);
  end loop;

  delete from public.training_exercises
  where plan_id = saved_plan_id and not (id = any(kept_exercises));

  return saved_plan_id;
end;
$$;

revoke execute on function public.save_training_plan(uuid, uuid, integer, date, jsonb)
from public, anon, authenticated;
grant execute on function public.save_training_plan(uuid, uuid, integer, date, jsonb) to authenticated;

commit;
