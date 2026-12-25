begin;

create table public.players (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id),
  first_name text not null check (
    char_length(first_name) between 1 and 100 and first_name !~ '^[[:space:]]|[[:space:]]$'
  ),
  last_name text not null check (
    char_length(last_name) between 1 and 100 and last_name !~ '^[[:space:]]|[[:space:]]$'
  )
);

create index players_team_name_idx on public.players (team_id, last_name, first_name);

alter table public.players enable row level security;

revoke all on public.players from public, anon, authenticated;
grant select on public.players to authenticated;
grant insert (team_id, first_name, last_name), update (first_name, last_name)
on public.players to authenticated;

-- The existing teams policies decide whether the caller can see the team.
create policy "Read players in visible teams"
on public.players for select to authenticated
using (team_id in (select id from public.teams));

create policy "Add players to visible teams"
on public.players for insert to authenticated
with check (team_id in (select id from public.teams));

create policy "Rename players in visible teams"
on public.players for update to authenticated
using (team_id in (select id from public.teams))
with check (team_id in (select id from public.teams));

commit;
