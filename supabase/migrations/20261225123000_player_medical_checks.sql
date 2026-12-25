begin;

set local lock_timeout = '5s';

-- Keep expiry dates out of the roster that coaches can read and edit.
create table public.player_medical_checks (
  player_id uuid primary key references public.players(id) on delete cascade,
  expires_on date not null check (expires_on between date '0001-01-01' and date '9999-12-31')
);

alter table public.player_medical_checks enable row level security;
revoke all on public.player_medical_checks from public, anon, authenticated;
grant select, insert, update, delete on public.player_medical_checks to authenticated;

create policy "Only directors manage medical expiry dates"
on public.player_medical_checks for all to authenticated
using ((select naya_private.is_club_director()))
with check ((select naya_private.is_club_director()));

-- Save the player and expiry atomically. Ordinary roster edits never touch this table.
create function public.save_player_with_medical(
  p_team_id uuid, p_player_id uuid, p_first_name text, p_last_name text,
  p_jersey_number text, p_email text, p_expires_on date
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  saved_id uuid;
begin
  if naya_private.is_club_director() is not true then
    raise insufficient_privilege;
  end if;

  if p_player_id is null then
    insert into public.players(team_id, first_name, last_name, jersey_number, email)
    values (p_team_id, p_first_name, p_last_name, p_jersey_number, p_email)
    returning id into saved_id;
  else
    update public.players set first_name = p_first_name, last_name = p_last_name,
      jersey_number = p_jersey_number, email = p_email
    where team_id = p_team_id and id = p_player_id
    returning id into saved_id;
    if not found then raise insufficient_privilege; end if;
  end if;

  if p_expires_on is null then
    delete from public.player_medical_checks where player_id = saved_id;
  else
    insert into public.player_medical_checks(player_id, expires_on)
    values (saved_id, p_expires_on)
    on conflict (player_id) do update set expires_on = excluded.expires_on;
  end if;
  return saved_id;
end;
$$;

create function public.get_medical_alerts() returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  today date := (now() at time zone 'Europe/Madrid')::date;
begin
  if naya_private.is_club_director() is not true then
    raise insufficient_privilege;
  end if;

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'playerId', p.id, 'playerName', p.first_name || ' ' || p.last_name,
      'teamId', t.id, 'teamName', t.name,
      'expiresOn', c.expires_on, 'daysLeft', c.expires_on - today
    ) order by c.expires_on, p.last_name, p.first_name, p.id), '[]'::jsonb)
    from public.player_medical_checks c
    join public.players p on p.id = c.player_id
    join public.teams t on t.id = p.team_id
    where c.expires_on <= (today + interval '1 month')::date
  );
end;
$$;

revoke execute on function public.get_medical_alerts(),
  public.save_player_with_medical(uuid, uuid, text, text, text, text, date) from public, anon, authenticated;
grant execute on function public.get_medical_alerts(),
  public.save_player_with_medical(uuid, uuid, text, text, text, text, date) to authenticated;

notify pgrst, 'reload schema';
commit;
