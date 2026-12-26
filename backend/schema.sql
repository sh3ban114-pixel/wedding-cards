-- قاعدة بيانات القالب: مشروع Supabase واحد لكل الدعوات. يُشغّل مرة واحدة فقط.
-- كل عريس يرى ردود دعوته وحدها. لا يمس جداول دعوة رمضان (guests, event_info, grooms).

create table public.card_events (
  slug text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  owner uuid references auth.users (id) on delete set null,
  day text not null default '' check (char_length(day) <= 600),
  venue text not null default '' check (char_length(venue) <= 600),
  map text not null default '' check (char_length(map) <= 600),
  "startsAt" text not null default '' check (char_length("startsAt") <= 30),
  program text not null default '' check (char_length(program) <= 1600),
  created_at timestamptz not null default now()
);

create table public.card_guests (
  event text not null references public.card_events (slug) on delete cascade,
  id uuid not null,
  name text not null check (char_length(name) between 1 and 80),
  message text not null default '' check (char_length(message) <= 8000),
  attending boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (event, id)
);

create function public.owns_card(p_event text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.card_events e where e.slug = p_event and e.owner = (select auth.uid()));
$$;

alter table public.card_events enable row level security;
alter table public.card_guests enable row level security;
revoke all on public.card_events, public.card_guests from anon, authenticated;
grant select (slug, day, venue, map, "startsAt", program) on public.card_events to anon, authenticated;
grant update (day, venue, map, "startsAt", program) on public.card_events to authenticated;
grant select on public.card_guests to authenticated;

create policy "everyone reads card" on public.card_events
  for select to anon, authenticated using (true);
create policy "owner updates card" on public.card_events
  for update to authenticated using (public.owns_card(slug)) with check (public.owns_card(slug));
create policy "owner reads card guests" on public.card_guests
  for select to authenticated using (public.owns_card(event));

create function public.submit_card_guest(p_event text, p_id uuid, p_name text, p_message text, p_attending boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_message text := btrim(coalesce(p_message, ''));
  v_attending boolean := coalesce(p_attending, false);
begin
  if p_id is null or char_length(v_name) not between 1 and 80
     or char_length(v_message) > 1600 or (not v_attending and v_message = '')
     or not exists (select 1 from public.card_events e where e.slug = p_event) then
    raise exception 'bad_request' using errcode = '22023';
  end if;
  insert into public.card_guests as g (event, id, name, message, attending)
  values (p_event, p_id, v_name, v_message, v_attending)
  on conflict (event, id) do update set
    name = excluded.name,
    message = left(concat_ws(E'\n', nullif(g.message, ''), nullif(excluded.message, '')), 8000),
    attending = g.attending or excluded.attending,
    updated_at = now();
end $$;

-- لك أنت فقط من SQL Editor، بعد إنشاء حساب العريس: select public.add_card('saad');
create function public.add_card(p_event text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  select id into v_owner from auth.users where email = p_event || '@groom.invalid';
  if v_owner is null then
    raise exception 'أنشئ أولًا حساب %@groom.invalid من Authentication', p_event;
  end if;
  insert into public.card_events (slug, owner) values (p_event, v_owner)
  on conflict (slug) do update set owner = excluded.owner;
  return 'تم تفعيل دعوة ' || p_event;
end $$;

revoke execute on function public.owns_card(text) from public, anon;
grant execute on function public.owns_card(text) to authenticated;
revoke execute on function public.submit_card_guest(text, uuid, text, text, boolean) from public;
grant execute on function public.submit_card_guest(text, uuid, text, text, boolean) to anon, authenticated;
revoke execute on function public.add_card(text) from public, anon, authenticated;
