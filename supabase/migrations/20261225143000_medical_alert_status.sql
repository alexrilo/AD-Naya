begin;
set local lock_timeout = '5s';

create table naya_private.medical_alert_status (
  director_id uuid not null references public.club_profiles(id) on delete cascade,
  player_id uuid not null references public.player_medical_checks(player_id) on delete cascade,
  status text not null check (status in ('read', 'dismissed')),
  primary key (director_id, player_id)
);
create index medical_alert_status_player on naya_private.medical_alert_status(player_id);

alter table naya_private.medical_alert_status enable row level security;
revoke all on naya_private.medical_alert_status from public, anon, authenticated;
grant select, insert, update, delete on naya_private.medical_alert_status to authenticated;
create policy "Directors manage only their own alerts"
on naya_private.medical_alert_status for all to authenticated
using (director_id = (select auth.uid()) and (select naya_private.is_club_director()))
with check (director_id = (select auth.uid()) and (select naya_private.is_club_director()));

-- An actual renewal resets the reminder for every director, even if a date is later restored.
create function naya_private.reset_medical_alerts() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from naya_private.medical_alert_status where player_id = new.player_id;
  return new;
end;
$$;
revoke execute on function naya_private.reset_medical_alerts() from public, anon, authenticated;
create trigger reset_medical_alerts_on_renewal after update of expires_on on public.player_medical_checks
for each row when (old.expires_on is distinct from new.expires_on)
execute function naya_private.reset_medical_alerts();

create or replace function public.get_medical_alerts() returns jsonb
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
      'isRead', coalesce(s.status = 'read', false),
      'expiresOn', c.expires_on, 'daysLeft', c.expires_on - today
    ) order by c.expires_on, p.last_name, p.first_name, p.id), '[]'::jsonb)
    from public.player_medical_checks c
    join public.players p on p.id = c.player_id
    join public.teams t on t.id = p.team_id
    left join naya_private.medical_alert_status s on s.player_id = c.player_id and s.director_id = (select auth.uid())
    where s.status is distinct from 'dismissed'
      and c.expires_on <= (today + interval '1 month')::date
  );
end;
$$;

create function public.set_medical_alert_status(p_player_id uuid, p_expires_on date, p_status text) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
begin
  if naya_private.is_club_director() is not true then raise insufficient_privilege; end if;
  if p_status is null or p_status not in ('read', 'unread', 'dismissed') then
    raise invalid_parameter_value;
  end if;

  -- Ignore stale screens and never apply an old action to a new deadline.
  perform 1 from public.player_medical_checks
  where player_id = p_player_id and expires_on = p_expires_on
    and expires_on <= ((now() at time zone 'Europe/Madrid')::date + interval '1 month')::date
  for update;
  if found then
    if p_status = 'unread' then
      delete from naya_private.medical_alert_status where player_id = p_player_id and director_id = auth.uid();
    else
      insert into naya_private.medical_alert_status (director_id, player_id, status)
      values (auth.uid(), p_player_id, p_status)
      on conflict (director_id, player_id) do update set status = excluded.status;
    end if;
  end if;
  return public.get_medical_alerts();
end;
$$;

revoke execute on function public.set_medical_alert_status(uuid, date, text) from public, anon, authenticated;
grant execute on function public.set_medical_alert_status(uuid, date, text) to authenticated;
notify pgrst, 'reload schema';
commit;
