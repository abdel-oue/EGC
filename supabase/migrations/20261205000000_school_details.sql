-- School details for players from other schools, and the "Classement" switch.
-- Follows 20261204000000_registration_confirmation.sql (already applied).

-- Staff choose whether the public event page shows the "Classement" (seeding) tab.
alter table public.events add column show_standings boolean not null default true;

-- Students from other schools give their age (16 or older, as minAge in packages/shared/validation.js).
-- school_tag: short label shown next to the player in brackets (ENSA, UEMF…): the listed school's
-- tag, or the one the player typed for another school. Null for ESISA.
alter table public.event_registrations
  add column age smallint check (age between 16 and 99),
  add column school_tag text check (school_tag ~ '^[A-Z0-9]{2,8}$');

-- Returns 'confirmed' for an approved ESISA entry, null for a pending entry (fee to pay),
-- 'waitlisted' when the event is full, 'code' for a wrong code, 'locked' after 2 wrong codes in 20 minutes.
create or replace function public.submit_event_registration(payload jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  target events;
  participant jsonb;
  roster jsonb := payload->'players';
  required_count integer;
  main_count integer := 0;
  sub_count integer := 0;
  seen text[] := array[]::text[];
  handle text;
  address text := lower(trim(payload->>'email'));
  slot bigint := floor(extract(epoch from now()) / 600)::bigint;
  is_full boolean;
begin
  select * into target from events where id = (payload->>'event_id')::uuid for update;
  if not registration_is_open(target) then
    raise exception 'Registration closed' using errcode = 'P0002';
  end if;
  if address is null or not registration_email_allowed(target, address) then
    raise exception 'Email not allowed' using errcode = 'P0003';
  end if;

  perform pg_advisory_xact_lock(hashtext(address));
  if (select count(*) from registration_code_log
      where email = address and kind = 'failed' and created_at > now() - interval '20 minutes') >= 2 then
    return 'locked';
  end if;
  -- A code stays valid for its 10-minute slot and the next one.
  if coalesce(payload->>'code', '') not in (
    registration_code(address, target.id, slot), registration_code(address, target.id, slot - 1)) then
    insert into registration_code_log (email, kind) values (address, 'failed');
    return 'code';
  end if;

  if coalesce(payload->>'phone', '') !~ '^\+[1-9][0-9]{7,14}$' or
    (target.entry_type = 'team' and coalesce(char_length(trim(payload->>'discord')), 0) not between 2 and 80) then
    raise exception 'Invalid registration' using errcode = '22023';
  end if;
  if address not like '%@esisa.ac.ma' and
    (coalesce(payload->>'age', '') !~ '^[0-9]{1,2}$' or (payload->>'age')::integer < 16) then
    raise exception 'Invalid age' using errcode = '22023';
  end if;

  -- Solo events outside Valorant only need the registrant: their name is their entry.
  if target.entry_type = 'individual' and target.game is distinct from 'valorant' then
    roster := jsonb_build_array(jsonb_build_object('name', trim(payload->>'name'), 'handle', trim(payload->>'name'), 'sub', false));
  end if;
  if jsonb_typeof(roster) is distinct from 'array' then
    raise exception 'Invalid registration' using errcode = '22023';
  end if;

  required_count := case when target.entry_type = 'individual' then 1 else target.player_count end;
  if jsonb_array_length(roster) < required_count or jsonb_array_length(roster) > required_count + target.substitute_count then
    raise exception 'Invalid roster size' using errcode = '22023';
  end if;
  for participant in select value from jsonb_array_elements(roster) loop
    handle := lower(trim(participant->>'handle'));
    if participant->>'name' is null or char_length(trim(participant->>'name')) not between 2 and 80 or
      handle is null or char_length(handle) not between 2 and 80 or handle = any(seen) then
      raise exception 'Invalid player' using errcode = '22023';
    end if;
    if target.game = 'valorant' and
      (handle !~ '^[^#]{3,16}#[a-z0-9]{3,5}$' or
       participant->>'rank' is null or participant->>'rank' not in ('iron','bronze','silver','gold','platinum','diamond','ascendant','immortal','radiant')) then
      raise exception 'Invalid Valorant player' using errcode = '22023';
    end if;
    seen := array_append(seen, handle);
    if (participant->>'sub')::boolean then
      sub_count := sub_count + 1;
    else
      main_count := main_count + 1;
    end if;
  end loop;
  if main_count <> required_count or sub_count > target.substitute_count or
    (target.entry_type = 'team' and coalesce(char_length(trim(payload->>'team_name')), 0) not between 2 and 80) then
    raise exception 'Invalid roster' using errcode = '22023';
  end if;

  -- The event row is locked above, so concurrent submissions cannot both take the last place.
  is_full := registration_full(target);

  insert into event_registrations (event_id, name, email, phone, school, school_tag, age, discord, team_name, players, rules_accepted, locale, status)
  values (target.id, trim(payload->>'name'), address, payload->>'phone', nullif(trim(payload->>'school'), ''),
    case when address not like '%@esisa.ac.ma' and payload->>'school_tag' ~ '^[A-Za-z0-9]{2,8}$' then upper(payload->>'school_tag') end,
    case when address like '%@esisa.ac.ma' then null else (payload->>'age')::smallint end,
    case when target.entry_type = 'team' then trim(payload->>'discord') else null end,
    case when target.entry_type = 'team' then trim(payload->>'team_name') else null end,
    roster, (payload->>'rules_accepted')::boolean, payload->>'locale',
    case when is_full then 'waitlisted' when address like '%@esisa.ac.ma' then 'approved' else 'pending' end);
  return case when is_full then 'waitlisted' when address like '%@esisa.ac.ma' then 'confirmed' end;
end;
$$;

-- Same public view as before, plus the school tag shown in brackets. Still no contact details.
drop function public.event_participants(uuid);
create function public.event_participants(target_event uuid)
returns table (id uuid, team_name text, players text[], roster jsonb, seed integer, school_tag text)
language sql stable security definer
set search_path = public as $$
  select registration.id, registration.team_name,
    array(select player->>'handle' from jsonb_array_elements(registration.players) player),
    coalesce((select jsonb_agg(jsonb_build_object(
      'handle', player->>'handle',
      'rank', player->>'rank',
      'sub', coalesce((player->>'sub')::boolean, false)
    )) from jsonb_array_elements(registration.players) player), '[]'::jsonb),
    registration.seed,
    registration.school_tag
  from event_registrations registration
  join events on events.id = registration.event_id
  where registration.event_id = target_event and registration.status = 'approved' and events.status = 'published'
  order by registration.created_at;
$$;
revoke all on function public.event_participants(uuid) from public;
grant execute on function public.event_participants(uuid) to anon, authenticated;
