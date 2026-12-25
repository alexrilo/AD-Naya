begin;

alter table public.training_plans
  add column attendance_revision integer not null default 0,
  add unique (id, team_id);

alter table public.players add unique (id, team_id);

create table public.training_attendance (
  plan_id uuid not null,
  player_id uuid not null,
  team_id uuid not null,
  status text not null check (status in ('pending', 'present', 'absent')),
  rating smallint check (rating is null or (rating between 1 and 10 and status = 'present')),
  note text not null default '' check (char_length(note) <= 1000),
  primary key (plan_id, player_id),
  foreign key (plan_id, team_id) references public.training_plans (id, team_id) on delete cascade,
  foreign key (player_id, team_id) references public.players (id, team_id),
  check (status <> 'pending' or btrim(note) <> '')
);

create index training_attendance_player_team_idx on public.training_attendance (player_id, team_id);

alter table public.training_attendance enable row level security;
revoke all on public.training_attendance from public, anon, authenticated;
grant select on public.training_attendance to authenticated;

create policy "Read attendance for visible teams"
on public.training_attendance for select to authenticated
using (team_id in (select id from public.teams));

-- Only this function writes attendance, so every change advances the revision.
create function naya_private.write_training_attendance(
  p_team_id uuid, p_plan_id uuid, p_revision integer, p_entries jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  next_revision integer;
begin
  if caller is null or not exists (
    select 1 from public.club_profiles as profile
    where profile.id = caller and (
      profile.role = 'director' or (
        profile.role = 'coach' and exists (
          select 1 from public.team_coaches
          where team_id = p_team_id and coach_id = caller
        )
      )
    )
  ) then
    raise insufficient_privilege using message = 'Training attendance is not available';
  end if;

  if jsonb_typeof(p_entries) is distinct from 'array' then
    raise invalid_parameter_value using message = 'Expected attendance entries';
  end if;

  update public.training_plans
  set attendance_revision = attendance_revision + 1
  where id = p_plan_id and team_id = p_team_id and attendance_revision = p_revision
  returning attendance_revision into next_revision;

  if not found then
    if exists (select 1 from public.training_plans where id = p_plan_id and team_id = p_team_id) then
      raise sqlstate 'PT409' using message = 'Training attendance changed after it was opened';
    end if;
    raise insufficient_privilege using message = 'Training attendance is not available';
  end if;

  delete from public.training_attendance where plan_id = p_plan_id;

  insert into public.training_attendance (plan_id, player_id, team_id, status, rating, note)
  select p_plan_id, entry.player_id, p_team_id, entry.status, entry.rating, btrim(coalesce(entry.note, ''))
  from jsonb_to_recordset(p_entries) as entry(player_id uuid, status text, rating smallint, note text);

  return next_revision;
end;
$$;

revoke execute on function naya_private.write_training_attendance(uuid, uuid, integer, jsonb)
from public, anon, authenticated;
grant execute on function naya_private.write_training_attendance(uuid, uuid, integer, jsonb) to authenticated;

create function public.save_training_attendance(
  p_team_id uuid, p_plan_id uuid, p_revision integer, p_entries jsonb
)
returns integer
language sql
security invoker
set search_path = ''
as $$
  select naya_private.write_training_attendance(p_team_id, p_plan_id, p_revision, p_entries);
$$;

revoke execute on function public.save_training_attendance(uuid, uuid, integer, jsonb)
from public, anon, authenticated;
grant execute on function public.save_training_attendance(uuid, uuid, integer, jsonb) to authenticated;

commit;
