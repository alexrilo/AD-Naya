begin;

create table public.gmail_pending (
  id uuid primary key,
  director_id uuid not null references auth.users on delete cascade,
  origin text not null,
  verifier text not null,
  expires_at timestamptz not null default (now() + interval '10 minutes')
);
create table public.gmail_notices (
  request_id uuid primary key,
  player_id uuid not null references public.players on delete cascade,
  created_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','accepted','unconfirmed'))
);
create index gmail_notices_by_player on public.gmail_notices(player_id, created_at desc);
alter table public.gmail_pending enable row level security;
alter table public.gmail_notices enable row level security;
revoke all on public.gmail_pending, public.gmail_notices from public, anon, authenticated;
grant select, insert, delete on public.gmail_pending to service_role;
grant select, insert, update, delete on public.gmail_notices to service_role;

-- Restrict Vault access to a single named credential, never supplied by the caller.
create function public.club_gmail_read() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select decrypted_secret::jsonb from vault.decrypted_secrets where name = 'naya_club_gmail'
$$;

create function public.club_gmail_write(account jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(2512251335);
  delete from vault.secrets where name = 'naya_club_gmail';
  delete from public.gmail_pending;
  if account is not null then
    perform vault.create_secret(account::text, 'naya_club_gmail');
  end if;
end
$$;

revoke all on function public.club_gmail_read(), public.club_gmail_write(jsonb) from public, anon, authenticated;
grant execute on function public.club_gmail_read(), public.club_gmail_write(jsonb) to service_role;
commit;
