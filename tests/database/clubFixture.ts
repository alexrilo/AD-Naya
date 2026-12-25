import { readdir, readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

export const director = '10000000-0000-4000-8000-000000000001'
export const coachA = '10000000-0000-4000-8000-000000000002'
export const coachB = '10000000-0000-4000-8000-000000000003'
export const otherUser = '10000000-0000-4000-8000-000000000004'
export const cadete = '20000000-0000-4000-8000-000000000001'
export const infantil = '20000000-0000-4000-8000-000000000002'

export async function createClubFixture() {
  const database = new PGlite()
  // Supabase supplies these roles, the Auth schema and auth.uid().
  await database.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    -- Local stand-in for the Supabase Vault extension API. Test data only.
    create schema vault;
    create table vault.secrets (name text primary key, secret text);
    create view vault.decrypted_secrets as select name, secret as decrypted_secret from vault.secrets;
    create function vault.create_secret(text, text) returns void language sql
      as $$ insert into vault.secrets (name,secret) values ($2,$1) $$;
    create schema auth;
    create table auth.users (id uuid primary key, raw_app_meta_data jsonb, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
  `)
  const migrations = new URL('../../supabase/migrations/', import.meta.url)
  const migrationFiles = (await readdir(migrations)).filter((name) => name.endsWith('.sql')).sort()
  for (const filename of migrationFiles) {
    await database.exec(await readFile(new URL(filename, migrations), 'utf8'))
  }
  await database.query('insert into auth.users (id) select unnest($1::uuid[])', [[director, coachA, coachB, otherUser]])
  await database.query(`
    insert into public.club_profiles (id, name, role)
    values ($1, 'Dirección', 'director'), ($2, 'Ana Ruiz', 'coach'), ($3, 'Hugo Martín', 'coach')
  `, [director, coachA, coachB])
  await database.query(`
    insert into public.teams (id, name) values ($1, 'Cadete A'), ($2, 'Infantil C')
  `, [cadete, infantil])
  await database.query(`
    insert into public.team_coaches (team_id, coach_id) values ($1, $2), ($3, $4)
  `, [cadete, coachA, infantil, coachB])
  return database
}

export function queryAs<Row = unknown>(database: PGlite, userId: string | null, sql: string, params: unknown[] = []) {
  return database.transaction(async (tx) => {
    await tx.exec(userId ? 'set local role authenticated' : 'set local role anon')
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ''])
    return (await tx.query<Row>(sql, params)).rows
  })
}
