begin;

create table public.training_plans (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id),
  training_date date not null check (training_date between date '0001-01-01' and date '9999-12-31'),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  revision integer not null default 1 check (revision > 0)
);

create index training_plans_team_date_idx
on public.training_plans (team_id, training_date desc, id);

create index training_plans_created_by_idx on public.training_plans (created_by);

create table public.training_exercises (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.training_plans (id) on delete cascade,
  position integer not null check (position > 0),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  unique (plan_id, position) deferrable initially deferred
);

alter table public.training_plans enable row level security;
alter table public.training_exercises enable row level security;

revoke all on public.training_plans, public.training_exercises from public, anon, authenticated;
grant select on public.training_plans, public.training_exercises to authenticated;
grant insert (team_id, training_date), update (training_date, revision)
on public.training_plans to authenticated;
grant insert (plan_id, position, name, description), update (position, name, description), delete
on public.training_exercises to authenticated;

create policy "Manage plans for visible teams"
on public.training_plans for all to authenticated
using (team_id in (select id from public.teams))
with check (team_id in (select id from public.teams));

create policy "Manage exercises for visible plans"
on public.training_exercises for all to authenticated
using (plan_id in (select id from public.training_plans))
with check (plan_id in (select id from public.training_plans));

create function public.save_training_plan(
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

  -- Keep the IDs of edited exercises so later records can reference the same exercise.
  for exercise in
    select
      (item.value ->> 'id')::uuid as id,
      item.ordinality::integer as position,
      btrim(item.value ->> 'name') as name,
      coalesce(item.value ->> 'description', '') as description
    from jsonb_array_elements(p_exercises) with ordinality as item(value, ordinality)
  loop
    if exercise.id is null then
      insert into public.training_exercises (plan_id, position, name, description)
      values (saved_plan_id, exercise.position, exercise.name, exercise.description)
      returning id into saved_exercise_id;
    else
      if exercise.id = any(kept_exercises) then
        raise invalid_parameter_value using message = 'Duplicate training exercise';
      end if;

      update public.training_exercises
      set position = exercise.position, name = exercise.name, description = exercise.description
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
