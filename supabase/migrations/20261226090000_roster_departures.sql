begin;
set local lock_timeout = '5s';

-- Keep the player as the foreign key for past matches, attendance and notices.
create table public.roster_departures (
  player_id uuid primary key,
  team_id uuid not null,
  player_name text not null,
  removed_at timestamptz not null default now(),
  foreign key (player_id, team_id) references public.players (id, team_id)
);
create index roster_departures_team on public.roster_departures(team_id);
alter table public.roster_departures enable row level security;
revoke all on public.roster_departures from public, anon, authenticated;
grant select, insert (team_id, player_id) on public.roster_departures to authenticated;

create policy "Read departures in visible teams" on public.roster_departures
for select to authenticated using (team_id in (select id from public.teams));
create policy "Remove players from visible teams" on public.roster_departures
for insert to authenticated with check (team_id in (select id from public.teams));

-- The same active roster feeds team details, boards, matches and medical alerts.
create policy "Only active players" on public.players as restrictive
for select to authenticated using (
  not exists (select 1 from public.roster_departures d where d.player_id = players.id)
);
create policy "Only edit active players" on public.players as restrictive
for update to authenticated using (
  not exists (select 1 from public.roster_departures d where d.player_id = players.id)
) with check (team_id in (select id from public.teams));

-- Resolve the original name under the caller's policies, never from the edit form.
create function naya_private.record_roster_departure() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  select p.first_name || ' ' || p.last_name into new.player_name
  from public.players p where p.id = new.player_id and p.team_id = new.team_id
  for update;
  if not found then raise insufficient_privilege; end if;
  return new;
end;
$$;
revoke execute on function naya_private.record_roster_departure() from public, anon, authenticated;
create trigger record_roster_departure before insert on public.roster_departures
for each row execute function naya_private.record_roster_departure();

-- The mail worker uses service_role. Reject a stale form before it reserves a send.
create function naya_private.check_notice_roster() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if exists (select 1 from public.roster_departures where player_id = new.player_id) then
    raise insufficient_privilege;
  end if;
  return new;
end;
$$;
grant select on public.roster_departures to service_role;
revoke execute on function naya_private.check_notice_roster() from public, anon, authenticated;
create trigger check_notice_roster before insert on public.gmail_notices
for each row execute function naya_private.check_notice_roster();

notify pgrst, 'reload schema';
commit;
