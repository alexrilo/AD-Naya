begin;

create function naya_private.create_registered_coach_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  registration jsonb := new.raw_app_meta_data -> 'naya_coach';
begin
  if registration is null then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if old.raw_app_meta_data -> 'naya_coach' is not null then
      return new;
    end if;
  end if;

  if not exists (
    select 1 from public.club_profiles
    where id = (registration ->> 'registered_by')::uuid and role = 'director'
  ) then
    raise insufficient_privilege using message = 'Coach registration requires a director';
  end if;

  insert into public.club_profiles (id, name, role)
  values (new.id, btrim(registration ->> 'name'), 'coach');
  return new;
end;
$$;

revoke execute on function naya_private.create_registered_coach_profile() from public, anon, authenticated;

-- Auth Admin can write app metadata after inserting the user, in the same transaction.
create trigger naya_create_registered_coach_profile
after insert or update of raw_app_meta_data on auth.users
for each row execute function naya_private.create_registered_coach_profile();

-- The Edge Function checks this before creating any Auth account.
create function public.coach_registration_ready()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$ select true $$;

revoke execute on function public.coach_registration_ready() from public, anon, authenticated;
grant execute on function public.coach_registration_ready() to service_role;

commit;
