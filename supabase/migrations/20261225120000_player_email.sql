begin;

set local lock_timeout = '5s';

alter table public.players
  add column email text constraint players_email_format check (
    char_length(email) <= 254
    and char_length(split_part(email, '@', 1)) <= 64
    and split_part(email, '@', 1) ~ '^[A-Za-z0-9!#$%&''*+/=?^_{}|`~-]+([.][A-Za-z0-9!#$%&''*+/=?^_{}|`~-]+)*$'
    and email ~ '^[^@]+@[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?([.][A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$'
  );

grant insert (email), update (email) on public.players to authenticated;

notify pgrst, 'reload schema';

commit;
