create table public.browser_pairings (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  device_name text not null default 'Afrolink web browser'
    check (char_length(device_name) between 1 and 100),
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  linked_at timestamptz,
  revoked_at timestamptz,
  check ((user_id is null and linked_at is null) or (user_id is not null and linked_at is not null))
);
create index browser_pairings_user_linked_idx
  on public.browser_pairings(user_id, linked_at desc)
  where user_id is not null;
alter table public.browser_pairings enable row level security;

create or replace function public.create_browser_pairing(
  p_code_hash text,
  p_device_name text default 'Afrolink web browser'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  pairing_id uuid;
begin
  if p_code_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid pairing code';
  end if;
  if char_length(coalesce(p_device_name, '')) not between 1 and 100 then
    raise exception 'Invalid device name';
  end if;

  delete from public.browser_pairings
  where user_id is null and expires_at < now() - interval '1 day';

  insert into public.browser_pairings (code_hash, device_name)
  values (p_code_hash, p_device_name)
  returning id into pairing_id;
  return pairing_id;
end;
$$;
revoke all on function public.create_browser_pairing(text, text) from public;
grant execute on function public.create_browser_pairing(text, text) to anon, authenticated;

create or replace function public.approve_browser_pairing(
  p_pairing_id uuid,
  p_code text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Sign in on your phone to approve a browser';
  end if;
  if p_code !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'Invalid pairing code';
  end if;

  update public.browser_pairings
  set user_id = current_user_id, linked_at = now()
  where id = p_pairing_id
    and code_hash = encode(extensions.digest(p_code, 'sha256'), 'hex')
    and user_id is null
    and revoked_at is null
    and expires_at > now();

  if not found then
    raise exception 'This pairing code is invalid, expired, or already used';
  end if;
  return true;
end;
$$;
revoke all on function public.approve_browser_pairing(uuid, text) from public;
grant execute on function public.approve_browser_pairing(uuid, text) to authenticated;

create or replace function public.check_browser_pairing(
  p_pairing_id uuid,
  p_code text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  pairing public.browser_pairings%rowtype;
begin
  if p_code !~ '^[A-Za-z0-9_-]{43}$' then
    return 'invalid';
  end if;

  select * into pairing
  from public.browser_pairings
  where id = p_pairing_id
    and code_hash = encode(extensions.digest(p_code, 'sha256'), 'hex');
  if not found then
    return 'invalid';
  end if;
  if pairing.revoked_at is not null then
    return 'revoked';
  end if;
  if pairing.user_id is not null then
    return 'linked';
  end if;
  if pairing.expires_at <= now() then
    return 'expired';
  end if;
  return 'pending';
end;
$$;
revoke all on function public.check_browser_pairing(uuid, text) from public;
grant execute on function public.check_browser_pairing(uuid, text) to anon, authenticated;

create or replace function public.list_browser_pairings()
returns table (
  id uuid,
  device_name text,
  linked_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.device_name, p.linked_at
  from public.browser_pairings p
  where p.user_id = auth.uid()
    and p.linked_at is not null
    and p.revoked_at is null
  order by p.linked_at desc;
$$;
revoke all on function public.list_browser_pairings() from public;
grant execute on function public.list_browser_pairings() to authenticated;

create or replace function public.revoke_browser_pairing(p_pairing_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.browser_pairings
  set revoked_at = now()
  where id = p_pairing_id
    and user_id = auth.uid()
    and revoked_at is null;
  return found;
end;
$$;
revoke all on function public.revoke_browser_pairing(uuid) from public;
grant execute on function public.revoke_browser_pairing(uuid) to authenticated;
