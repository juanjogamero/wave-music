-- Apply as the dedicated database owner. The API uses a server-only connection.
create schema if not exists wave;
revoke all on schema wave from public;
create table if not exists wave.accounts(
 id uuid primary key default gen_random_uuid(), email text unique not null, name text not null, code text unique not null,
 role text not null check(role in ('user','dj','admin')), password text, disabled boolean not null default false,
 prefs jsonb not null default '{}', rev int not null default 0, created timestamptz not null default now(), seen timestamptz
);
create table if not exists wave.invites(
 token text primary key, email text not null, role text not null, kind text not null check(kind in ('invite','reset')),
 expires timestamptz not null, created timestamptz default now(),unique(email,kind));
create table if not exists wave.sessions(token text primary key, account uuid references wave.accounts on delete cascade not null,
 expires timestamptz not null,created timestamptz default now(),device text not null);
create index if not exists session_owner on wave.sessions(account);
create table if not exists wave.tracks(
 id text primary key, data jsonb not null, updated timestamptz not null default now());
create index if not exists isrc_index on wave.tracks((data->>'isrc'));
create index if not exists artist_index on wave.tracks((data->>'artistId'));
create table if not exists wave.likes(account uuid references wave.accounts on delete cascade, track text references wave.tracks, created timestamptz default now(),primary key(account,track));
create table if not exists wave.follows(account uuid references wave.accounts on delete cascade,id text,name text not null, source text not null,created timestamptz default now(),primary key(account,id,source));
create table if not exists wave.plays(id uuid primary key, account uuid references wave.accounts on delete cascade not null,track text references wave.tracks,played timestamptz not null default now(),seconds int not null check(seconds>0),mode text not null);
create index if not exists plays_owner on wave.plays(account,played desc);
create table if not exists wave.lists(id uuid primary key default gen_random_uuid(),owner uuid references wave.accounts on delete cascade not null,editor uuid references wave.accounts on delete set null,name text not null,folder text not null default '',visibility text not null check(visibility in ('friends','private')),ids jsonb not null default '[]',rule jsonb,rev int not null default 0,expires timestamptz,created timestamptz default now());
create table if not exists wave.versions(list uuid references wave.lists on delete cascade,rev int,ids jsonb not null,created timestamptz default now(), primary key(list,rev));
create table if not exists wave.friends(sender uuid references wave.accounts on delete cascade,receiver uuid references wave.accounts on delete cascade,accepted boolean default false,primary key(sender,receiver),check(sender<>receiver));
create unique index if not exists one_pair on wave.friends(least(sender,receiver),greatest(sender,receiver));
create table if not exists wave.inbox(id uuid primary key default gen_random_uuid(),sender uuid references wave.accounts on delete cascade not null,receiver uuid references wave.accounts on delete cascade not null,track text references wave.tracks,note text,heart boolean default false,received timestamptz default now());
create table if not exists wave.rooms(id uuid primary key default gen_random_uuid(),owner uuid references wave.accounts on delete cascade not null,name text not null,genres jsonb not null,cap int not null,blocked jsonb not null default '[]', closed boolean default false,created timestamptz default now());
create table if not exists wave.members(room uuid references wave.rooms on delete cascade, account uuid references wave.accounts on delete cascade,primary key(room,account));
create table if not exists wave.requests(id uuid primary key default gen_random_uuid(),room uuid references wave.rooms on delete cascade not null,who uuid references wave.accounts on delete cascade not null,track text references wave.tracks,position int not null default 0,created timestamptz default now(),unique(room,track));
create table if not exists wave.votes(request uuid references wave.requests on delete cascade,account uuid references wave.accounts on delete cascade,primary key(request,account));
create table if not exists wave.push(account uuid references wave.accounts on delete cascade,endpoint text primary key,subscription jsonb not null);
create table if not exists wave.settings(key text primary key,value jsonb not null);
create table if not exists wave.incidents(id uuid primary key default gen_random_uuid(),kind text not null,detail text not null,created timestamptz default now(),resolved boolean default false);
create table if not exists wave.radar(account uuid references wave.accounts on delete cascade,track text references wave.tracks,created timestamptz default now(),primary key(account,track));
create table if not exists wave.circles(id uuid primary key default gen_random_uuid(),owner uuid references wave.accounts on delete cascade not null,name text not null,created timestamptz not null default now());
create table if not exists wave.circle_members(circle uuid references wave.circles on delete cascade,account uuid references wave.accounts on delete cascade,primary key(circle,account));
do $rls$
declare t text;
begin
 for t in select tablename from pg_tables where schemaname='wave' loop
 execute format('alter table wave.%I enable row level security',t);
 execute format('revoke all on wave.%I from public',t);
 end loop;
 -- Only Supabase has auth.uid(). Do not expose the private schema through PostgREST.
 if to_regnamespace('auth') is not null and exists(select from pg_roles where rolname='authenticated') then
 foreach t in array array['likes','plays','follows','radar'] loop
 execute format('drop policy if exists own_read on wave.%I',t);
 execute format('create policy own_read on wave.%I for select to authenticated using (account=(select auth.uid()))',t);
 end loop;
 end if;
end
$rls$;
