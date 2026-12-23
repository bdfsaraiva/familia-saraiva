-- Functions that the website calls through the Neon Data API, as the "anonymous" role.
-- Visitors can read the tree. Changing it requires the PIN, which is stored only as a hash.
-- Run after schema.sql and after enabling the Data API, which creates the role. Safe to run again.

begin;

do $$
begin
  if not exists (select from pg_roles where rolname = 'anonymous') then
    raise exception 'Enable the Data API first: the role "anonymous" does not exist yet.';
  end if;
end $$;

create schema if not exists private;
revoke all on schema private from public;
create extension if not exists pgcrypto with schema private;

alter table people add column if not exists added_on_site boolean not null default false;
alter table families add column if not exists added_on_site boolean not null default false;
create sequence if not exists private.person_ids start 600001;
create sequence if not exists private.family_ids start 600001;

create table if not exists private.access (
  id boolean primary key default true check (id),
  pin_hash text,
  failures integer not null default 0,
  locked_until timestamptz not null default '-infinity'
);
insert into private.access default values on conflict do nothing;

/* Sets the PIN. Only the database owner can call it. */
create or replace function private.set_pin(p_pin text) returns text
language plpgsql set search_path = private, public, pg_temp as $$
begin
  if p_pin !~ '^\d{6,12}$' then
    raise exception 'The PIN must have 6 to 12 digits.';
  end if;
  update private.access set pin_hash = crypt(p_pin, gen_salt('bf', 10)), failures = 0, locked_until = '-infinity';
  return 'PIN saved';
end $$;

/* Returns "ok", "wrong_pin" or "locked". Five wrong attempts lock every attempt for ten minutes. */
create or replace function private.verify_pin(p_pin text) returns text
language plpgsql set search_path = private, public, pg_temp as $$
declare
  current_access private.access;
begin
  -- The row lock makes simultaneous attempts wait for each other, so none escapes the count.
  select * into current_access from private.access for update;
  if current_access.locked_until > now() then
    return 'locked';
  end if;
  if current_access.pin_hash is not null and current_access.pin_hash = crypt(coalesce(p_pin, ''), current_access.pin_hash) then
    update private.access set failures = 0;
    return 'ok';
  end if;
  if current_access.failures >= 4 then
    update private.access set failures = 0, locked_until = now() + interval '10 minutes';
    return 'locked';
  end if;
  update private.access set failures = failures + 1;
  return 'wrong_pin';
end $$;

create or replace function private.add_event(p_person text, p_kind text, p_event jsonb) returns void
language plpgsql set search_path = private, public, pg_temp as $$
begin
  if p_event is null or jsonb_typeof(p_event) <> 'object' then
    return;
  end if;
  insert into person_events (person_id, kind, title, date, qualifier, place, map_place, cause)
  values (
    p_person, p_kind, nullif(p_event->>'title', ''), nullif(p_event->>'date', ''), nullif(p_event->>'qualifier', ''),
    nullif(p_event->>'place', ''), (select name from places where name = p_event->>'place'), nullif(p_event->>'cause', '')
  );
end $$;

/* The whole tree, in the same shape as public/data/tree.json. */
create or replace function public.get_tree() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with events as (
    select person_id, kind, position,
      jsonb_strip_nulls(jsonb_build_object(
        'title', title, 'date', date, 'qualifier', qualifier, 'place', place, 'mapPlace', map_place, 'cause', cause)) as event
    from person_events
  ),
  single_events as (
    select person_id, jsonb_object_agg(kind, event) as fields from events where kind <> 'occupation' group by person_id
  ),
  occupations as (
    select person_id, jsonb_agg(event order by position) as list from events where kind = 'occupation' group by person_id
  ),
  sources as (
    select person_id, jsonb_agg(jsonb_build_object('title', title, 'url', url) order by position) as list
    from person_sources group by person_id
  )
  select jsonb_build_object(
    'people', (
      select jsonb_agg(
        jsonb_strip_nulls(jsonb_build_object(
          'id', p.id, 'given', p.given, 'surname', p.surname, 'sex', p.sex, 'altNames', to_jsonb(p.alt_names),
          'marriedName', p.married_name, 'note', p.note, 'origin', p.origin,
          'occupations', o.list, 'sources', s.list, 'added', nullif(p.added_on_site, false)
        )) || coalesce(e.fields, '{}') order by p.id)
      from people p
      left join single_events e on e.person_id = p.id
      left join occupations o on o.person_id = p.id
      left join sources s on s.person_id = p.id
    ),
    'families', (
      select jsonb_agg(
        jsonb_build_object(
          'id', f.id,
          'partners', coalesce((select jsonb_agg(person_id order by position) from family_partners where family_id = f.id), '[]'),
          'children', coalesce((select jsonb_agg(person_id order by position) from family_children where family_id = f.id), '[]')
        ) || case when coalesce(f.marriage_date::text, f.marriage_place, f.marriage_map_place) is null then '{}'
             else jsonb_build_object('marriage', jsonb_strip_nulls(jsonb_build_object(
               'date', f.marriage_date, 'place', f.marriage_place, 'mapPlace', f.marriage_map_place))) end
        order by f.id)
      from families f
    ),
    'places', (
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'name', name, 'lat', lat, 'lon', lon, 'approximate', nullif(approximate, false))) order by name)
      from places
    )
  )
$$;

create or replace function public.check_pin(p_pin text) returns jsonb
language sql security definer set search_path = private, pg_temp as $$
  select jsonb_build_object('status', private.verify_pin(p_pin))
$$;

/*
 * Adds a person as the child, sibling, partner or parent of someone in the tree.
 * p_family is optional: the couple a child belongs to, or the family whose missing parent is the new partner.
 * Errors are returned instead of raised, because raising would also undo the count of wrong attempts.
 */
create or replace function public.add_person(
  p_pin text, p_relative text, p_relation text, p_person jsonb, p_family text default null, p_marriage jsonb default null
) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare
  pin_status text := private.verify_pin(p_pin);
  new_id text;
  target text;
begin
  if pin_status <> 'ok' then
    return jsonb_build_object('status', pin_status);
  end if;
  if octet_length(p_person::text) > 10000 or coalesce(trim(p_person->>'given'), '') = ''
    or p_relation is null or p_relation not in ('child', 'sibling', 'partner', 'parent')
    or not exists (select from people where id = p_relative) then
    return jsonb_build_object('status', 'invalid');
  end if;

  begin
    if p_relation in ('sibling', 'parent') then
      select family_id into target from family_children where person_id = p_relative;
    elsif p_family is not null then
      select family_id into target from family_partners where person_id = p_relative and family_id = p_family;
      if target is null then
        return jsonb_build_object('status', 'invalid');
      end if;
    end if;
    if p_relation in ('partner', 'parent') and (select count(*) from family_partners where family_id = target) >= 2 then
      return jsonb_build_object('status', 'family_full');
    end if;

    new_id := 'I' || nextval('private.person_ids');
    insert into people (id, given, surname, sex, married_name, note, origin, added_on_site)
    values (new_id, trim(p_person->>'given'), coalesce(trim(p_person->>'surname'), ''), p_person->>'sex',
      nullif(trim(p_person->>'marriedName'), ''), nullif(trim(p_person->>'note'), ''), 'family', true);
    perform private.add_event(new_id, kind, p_person->kind) from unnest(array['birth', 'baptism', 'death', 'burial', 'occupation']) as kind;

    if target is null then
      target := 'F' || nextval('private.family_ids');
      insert into families (id, added_on_site) values (target, true);
      if p_relation in ('child', 'partner') then
        insert into family_partners values (target, p_relative, 0);
      else
        insert into family_children values (target, p_relative, 0);
      end if;
    end if;

    if p_relation in ('child', 'sibling') then
      insert into family_children
      select target, new_id, coalesce(max(position) + 1, 0) from family_children where family_id = target;
    else
      insert into family_partners
      select target, new_id, coalesce(max(position) + 1, 0) from family_partners where family_id = target;
    end if;

    if p_relation = 'partner' and p_marriage is not null then
      update families set
        marriage_date = coalesce(marriage_date, nullif(p_marriage->>'date', '')),
        marriage_place = coalesce(marriage_place, nullif(p_marriage->>'place', '')),
        marriage_map_place = coalesce(marriage_map_place, (select name from places where name = p_marriage->>'place'))
      where id = target;
    end if;
  exception when check_violation or not_null_violation or invalid_text_representation then
    return jsonb_build_object('status', 'invalid');
  end;
  return jsonb_build_object('status', 'ok', 'id', new_id);
end $$;

/* Removes a person added on the website. People from the original import are never removed. */
create or replace function public.remove_person(p_pin text, p_id text) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare
  pin_status text := private.verify_pin(p_pin);
begin
  if pin_status <> 'ok' then
    return jsonb_build_object('status', pin_status);
  end if;
  if not exists (select from people where id = p_id and added_on_site) then
    return jsonb_build_object('status', 'invalid');
  end if;
  begin
    delete from people where id = p_id;
    delete from families f where f.added_on_site and
      (select count(*) from family_partners where family_id = f.id) + (select count(*) from family_children where family_id = f.id) < 2;
    if exists (
      select from people p where p.added_on_site
        and not exists (select from family_partners where person_id = p.id)
        and not exists (select from family_children where person_id = p.id)
    ) then
      raise exception using errcode = 'P0001', message = 'has_relatives';
    end if;
  exception when raise_exception then
    return jsonb_build_object('status', 'has_relatives');
  end;
  return jsonb_build_object('status', 'ok');
end $$;

revoke all on all functions in schema public from public;
revoke all on all functions in schema private from public;
grant usage on schema public to anonymous;
grant execute on function get_tree(), check_pin(text), add_person(text, text, text, jsonb, text, jsonb), remove_person(text, text) to anonymous;

commit;
