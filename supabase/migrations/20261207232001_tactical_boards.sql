begin;

alter table public.training_exercises
add column tactical_board jsonb not null default '{"players":[],"arrows":[]}'::jsonb,
add column board_revision integer not null default 1 check (board_revision > 0);

grant update (tactical_board) on public.training_exercises to authenticated;

create function naya_private.valid_tactical_point(point jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    jsonb_typeof(point -> 'x') = 'number' and jsonb_typeof(point -> 'y') = 'number'
    and (point -> 'x') between '0'::jsonb and '100'::jsonb
    and (point -> 'y') between '0'::jsonb and '100'::jsonb,
    false
  );
$$;

revoke execute on function naya_private.valid_tactical_point(jsonb) from public, anon, authenticated;
grant execute on function naya_private.valid_tactical_point(jsonb) to authenticated;

create function naya_private.validate_tactical_board()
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
      or not coalesce(
        arrow.value ->> 'id' ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$',
        false
      )
      or not naya_private.valid_tactical_point(arrow.value -> 'from')
      or not naya_private.valid_tactical_point(arrow.value -> 'to')
      or (
        arrow.value #> '{from,x}' = arrow.value #> '{to,x}'
        and arrow.value #> '{from,y}' = arrow.value #> '{to,y}'
      )
  ) or exists (
    select 1 from jsonb_array_elements(new.tactical_board -> 'arrows') as arrow(value)
    group by arrow.value ->> 'id' having count(*) > 1
  ) then
    raise check_violation using message = 'Board arrows must have valid and distinct endpoints';
  end if;

  new.board_revision := old.board_revision + 1;
  return new;
end;
$$;

revoke execute on function naya_private.validate_tactical_board() from public, anon, authenticated;

create trigger validate_tactical_board
before update of tactical_board on public.training_exercises
for each row execute function naya_private.validate_tactical_board();

commit;
