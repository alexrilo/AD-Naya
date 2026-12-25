begin;

create or replace function public.club_gmail_write(account jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(2512251335);
  delete from vault.secrets where name = 'naya_club_gmail';
  -- Invalidate only outstanding authorizations. Starting a flow removes expired rows.
  delete from public.gmail_pending where expires_at > now();
  if account is not null then
    perform vault.create_secret(account::text, 'naya_club_gmail');
  end if;
end
$$;

revoke all on function public.club_gmail_write(jsonb) from public, anon, authenticated;
grant execute on function public.club_gmail_write(jsonb) to service_role;
commit;
