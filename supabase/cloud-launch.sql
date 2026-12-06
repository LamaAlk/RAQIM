-- Run once in the existing RAQIM Supabase project, AFTER reviewing its existing setup.
-- Keeps existing accounts/codes and friends; never exposes real email addresses.
begin;
create table if not exists public.profile_photos (
 owner uuid primary key references auth.users(id) on delete cascade,
 photo text not null check (length(photo) <= 100000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$')
);
alter table public.profile_photos enable row level security;
revoke all on public.profile_photos from anon, public;
grant select,insert,update,delete on public.profile_photos to authenticated;
drop policy if exists own_photo on public.profile_photos;
create policy own_photo on public.profile_photos for all to authenticated
 using (owner=auth.uid()) with check (owner=auth.uid());
create or replace function public.get_profile_photo(p_uid uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
 select a.photo from public.profile_photos a join public.profiles p on p.uid=a.owner
 where auth.uid() is not null and a.owner=p_uid
 and (a.owner=auth.uid() or public.allowed_by(p.sahifa_privacy,a.owner))
$$;
revoke execute on function public.get_profile_photo(uuid) from public, anon;
grant execute on function public.get_profile_photo(uuid) to authenticated;
-- Enforce the owner's CURRENT privacy choice even if an older snapshot remains.
drop policy if exists views_select on public.sahifa_views;
create policy views_select on public.sahifa_views for select to authenticated using (
 owner=auth.uid() or
 exists (select 1 from public.profiles p where p.uid=owner and p.sahifa_privacy <> 'only_me')
);
-- Use a security-definer helper because other users' profile rows are private under RLS.
create or replace function public.can_read_sahifa_snapshot(p_owner uuid,p_level text)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select auth.uid() is not null and exists (
 select 1 from public.profiles p where p.uid=p_owner and
 (p.uid=auth.uid() or
 (p_level='friends' and p.sahifa_privacy in ('friends','public') and public.added_me(p_owner)) or
 (p_level='public' and p.sahifa_privacy='public')))
$$;
revoke execute on function public.can_read_sahifa_snapshot(uuid,text) from public,anon;
grant execute on function public.can_read_sahifa_snapshot(uuid,text) to authenticated;
drop policy views_select on public.sahifa_views;
create policy views_select on public.sahifa_views for select to authenticated
 using (owner=auth.uid() or public.can_read_sahifa_snapshot(owner,level));
commit;
