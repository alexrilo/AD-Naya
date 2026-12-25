begin;

-- Return only names and IDs of coaches assigned to a team visible to the caller.
create function naya_private.read_team_coaches(p_team_id uuid)
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select profile.id, profile.name
  from public.team_coaches as assignment
  join public.club_profiles as profile on profile.id = assignment.coach_id and profile.role = 'coach'
  where assignment.team_id = p_team_id
    and (select auth.uid()) is not null
    and (
      (select naya_private.is_club_director())
      or exists (
        select 1 from public.team_coaches as own_assignment
        where own_assignment.team_id = p_team_id and own_assignment.coach_id = (select auth.uid())
      )
    );
$$;

revoke execute on function naya_private.read_team_coaches(uuid) from public, anon, authenticated;
grant execute on function naya_private.read_team_coaches(uuid) to authenticated;

create function public.get_team_coaches(p_team_id uuid)
returns table (id uuid, name text)
language sql
stable
security invoker
set search_path = ''
as $$
  select coach.id, coach.name
  from naya_private.read_team_coaches(p_team_id) as coach
  order by coach.name, coach.id;
$$;

revoke execute on function public.get_team_coaches(uuid) from public, anon, authenticated;
grant execute on function public.get_team_coaches(uuid) to authenticated;

commit;
