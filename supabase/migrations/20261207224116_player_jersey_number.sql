begin;

alter table public.players
add column jersey_number text check (jersey_number ~ '^[0-9]{1,3}$');

grant insert (jersey_number), update (jersey_number) on public.players to authenticated;

commit;
