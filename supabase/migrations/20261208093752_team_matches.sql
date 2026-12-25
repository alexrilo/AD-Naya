begin;

create table public.team_matches (
  id uuid primary key,
  team_id uuid not null references public.teams (id),
  round integer not null check (round between 1 and 999),
  opponent text not null check (opponent = btrim(opponent) and char_length(opponent) between 1 and 120),
  revision integer not null default 1 check (revision > 0),
  unique (id, team_id)
);

create table public.match_player_stats (
  match_id uuid not null,
  player_id uuid not null,
  team_id uuid not null,
  minutes integer not null check (minutes between 0 and 999),
  goals integer not null check (goals between 0 and 999 and (goals = 0 or minutes > 0)),
  yellow_cards integer not null check (yellow_cards between 0 and 2),
  red_cards integer not null check (red_cards between 0 and 1),
  rating integer check (rating is null or (rating between 1 and 10 and minutes > 0)),
  note text not null check (char_length(note) <= 1000),
  primary key (match_id, player_id),
  foreign key (match_id, team_id) references public.team_matches (id, team_id) on delete cascade,
  foreign key (player_id, team_id) references public.players (id, team_id)
);

create index team_matches_team_round_idx on public.team_matches (team_id, round desc, id);
create index match_player_stats_player_team_idx on public.match_player_stats (player_id, team_id);

alter table public.team_matches enable row level security;
alter table public.match_player_stats enable row level security;
revoke all on public.team_matches, public.match_player_stats from public, anon, authenticated;
grant select on public.team_matches, public.match_player_stats to authenticated;

create policy "Read matches for visible teams"
on public.team_matches for select to authenticated
using (team_id in (select id from public.teams));

create policy "Read match statistics for visible teams"
on public.match_player_stats for select to authenticated
using (team_id in (select id from public.teams));

-- A single write path keeps each match and its player records in sync with its revision.
create function naya_private.write_team_match(
  p_team_id uuid, p_match_id uuid, p_revision integer, p_round integer, p_opponent text, p_players jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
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
    raise insufficient_privilege using message = 'Match is not available';
  end if;

  if jsonb_typeof(p_players) is distinct from 'array' then
    raise invalid_parameter_value using message = 'Expected match statistics';
  end if;

  if p_revision = 0 then
    insert into public.team_matches (id, team_id, round, opponent)
    values (p_match_id, p_team_id, p_round, btrim(p_opponent))
    on conflict (id) do nothing;
    if not found then
      raise sqlstate 'PT409' using message = 'The match has already been saved';
    end if;
  else
    update public.team_matches
    set round = p_round, opponent = btrim(p_opponent), revision = revision + 1
    where id = p_match_id and team_id = p_team_id and revision = p_revision;
    if not found then
      if exists (select 1 from public.team_matches where id = p_match_id and team_id = p_team_id) then
        raise sqlstate 'PT409' using message = 'Match changed after it was opened';
      end if;
      raise insufficient_privilege using message = 'Match is not available';
    end if;
  end if;

  delete from public.match_player_stats where match_id = p_match_id;
  insert into public.match_player_stats (
    match_id, player_id, team_id, minutes, goals, yellow_cards, red_cards, rating, note
  )
  select p_match_id, entry.player_id, p_team_id, entry.minutes, entry.goals,
    entry.yellow_cards, entry.red_cards, entry.rating, btrim(coalesce(entry.note, ''))
  from jsonb_to_recordset(p_players) as entry(
    player_id uuid, minutes integer, goals integer, yellow_cards integer, red_cards integer, rating integer, note text
  );

  return p_match_id;
end;
$$;

revoke execute on function naya_private.write_team_match(uuid, uuid, integer, integer, text, jsonb)
from public, anon, authenticated;
grant execute on function naya_private.write_team_match(uuid, uuid, integer, integer, text, jsonb) to authenticated;

create function public.save_team_match(
  p_team_id uuid, p_match_id uuid, p_revision integer, p_round integer, p_opponent text, p_players jsonb
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select naya_private.write_team_match(p_team_id, p_match_id, p_revision, p_round, p_opponent, p_players);
$$;

revoke execute on function public.save_team_match(uuid, uuid, integer, integer, text, jsonb)
from public, anon, authenticated;
grant execute on function public.save_team_match(uuid, uuid, integer, integer, text, jsonb) to authenticated;

commit;
