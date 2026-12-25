begin;

alter table public.team_matches
  add column team_goals integer check (team_goals between 0 and 999),
  add column opponent_goals integer check (opponent_goals between 0 and 999),
  add constraint match_scores_recorded_together check ((team_goals is null) = (opponent_goals is null));

-- Existing matches keep their statistics and have no score until the coach enters one.
drop function public.save_team_match(uuid, uuid, integer, integer, text, jsonb);
revoke execute on function naya_private.write_team_match(uuid, uuid, integer, integer, text, jsonb)
from public, anon, authenticated;

create function naya_private.write_scored_team_match(
  p_team_id uuid, p_match_id uuid, p_revision integer, p_round integer, p_opponent text,
  p_team_goals integer, p_opponent_goals integer, p_players jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved_match_id uuid;
  player_goals bigint;
begin
  -- The internal writer validates the caller and locks the match at the expected revision.
  saved_match_id := naya_private.write_team_match(
    p_team_id, p_match_id, p_revision, p_round, p_opponent, p_players
  );

  if p_team_goals is null or p_opponent_goals is null then
    raise check_violation using message = 'Both match scores are required';
  end if;

  select coalesce(sum(goals), 0) into player_goals
  from public.match_player_stats where match_id = saved_match_id;

  if player_goals <> p_team_goals then
    raise sqlstate 'PT422' using message = 'Player goals must match the team score';
  end if;

  update public.team_matches
  set team_goals = p_team_goals, opponent_goals = p_opponent_goals
  where id = saved_match_id;

  return saved_match_id;
end;
$$;

revoke execute on function naya_private.write_scored_team_match(uuid, uuid, integer, integer, text, integer, integer, jsonb)
from public, anon, authenticated;
grant execute on function naya_private.write_scored_team_match(uuid, uuid, integer, integer, text, integer, integer, jsonb)
to authenticated;

create function public.save_team_match(
  p_team_id uuid, p_match_id uuid, p_revision integer, p_round integer, p_opponent text,
  p_team_goals integer, p_opponent_goals integer, p_players jsonb
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select naya_private.write_scored_team_match(
    p_team_id, p_match_id, p_revision, p_round, p_opponent, p_team_goals, p_opponent_goals, p_players
  );
$$;

revoke execute on function public.save_team_match(uuid, uuid, integer, integer, text, integer, integer, jsonb)
from public, anon, authenticated;
grant execute on function public.save_team_match(uuid, uuid, integer, integer, text, integer, integer, jsonb)
to authenticated;

commit;
