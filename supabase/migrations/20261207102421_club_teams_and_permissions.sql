begin;

create schema naya_private;
revoke all on schema naya_private from public, anon, authenticated;
grant usage on schema naya_private to authenticated;

create table public.club_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  role text not null check (role in ('director', 'coach')),
  unique (id, role)
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and length(name) between 1 and 80)
);

create unique index teams_name_unique on public.teams (lower(name));

create table public.team_coaches (
  team_id uuid not null references public.teams (id) on delete cascade,
  coach_id uuid not null,
  coach_role text generated always as ('coach'::text) stored,
  primary key (team_id, coach_id),
  foreign key (coach_id, coach_role) references public.club_profiles (id, role) on delete cascade
);

create index team_coaches_coach_id_idx on public.team_coaches (coach_id);

alter table public.club_profiles enable row level security;
alter table public.teams enable row level security;
alter table public.team_coaches enable row level security;

revoke all on public.club_profiles, public.teams, public.team_coaches from public, anon, authenticated;
grant select on public.club_profiles, public.teams, public.team_coaches to authenticated;
grant insert (name), update (name) on public.teams to authenticated;
grant insert (team_id, coach_id), delete on public.team_coaches to authenticated;

-- Look up the caller's role outside the profile policy to avoid recursive RLS.
create function naya_private.is_club_director()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.club_profiles
    where id = (select auth.uid()) and role = 'director'
  );
$$;

revoke execute on function naya_private.is_club_director() from public, anon, authenticated;
grant execute on function naya_private.is_club_director() to authenticated;

create policy "Read own profile or coach directory"
on public.club_profiles for select to authenticated
using (
  id = (select auth.uid())
  or (role = 'coach' and (select naya_private.is_club_director()))
);

create policy "Read own assignments or all as director"
on public.team_coaches for select to authenticated
using (coach_id = (select auth.uid()) or (select naya_private.is_club_director()));

create policy "Read assigned teams or all as director"
on public.teams for select to authenticated
using (
  (select naya_private.is_club_director())
  or id in (
    select team_id from public.team_coaches where coach_id = (select auth.uid())
  )
);

create policy "Director can create teams"
on public.teams for insert to authenticated
with check ((select naya_private.is_club_director()));

create policy "Director can rename teams"
on public.teams for update to authenticated
using ((select naya_private.is_club_director()))
with check ((select naya_private.is_club_director()));

create policy "Director can assign coaches"
on public.team_coaches for insert to authenticated
with check ((select naya_private.is_club_director()));

create policy "Director can remove coach assignments"
on public.team_coaches for delete to authenticated
using ((select naya_private.is_club_director()));

-- Save the name and all assignments in one transaction under the caller's RLS.
create function public.save_club_team(p_team_id uuid, p_name text, p_coach_ids uuid[])
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_team_id uuid;
begin
  if p_team_id is null then
    insert into public.teams (name) values (btrim(p_name))
    returning id into saved_team_id;
  else
    update public.teams set name = btrim(p_name) where id = p_team_id
    returning id into saved_team_id;
    if not found then
      raise insufficient_privilege using message = 'Team does not exist or cannot be edited';
    end if;
  end if;

  delete from public.team_coaches as assignment
  where assignment.team_id = saved_team_id
    and not exists (
      select 1 from unnest(p_coach_ids) as selected(id) where selected.id = assignment.coach_id
    );

  insert into public.team_coaches (team_id, coach_id)
  select saved_team_id, selected.id from unnest(p_coach_ids) as selected(id)
  on conflict (team_id, coach_id) do nothing;

  return saved_team_id;
end;
$$;

revoke execute on function public.save_club_team(uuid, text, uuid[]) from public, anon, authenticated;
grant execute on function public.save_club_team(uuid, text, uuid[]) to authenticated;

commit;
