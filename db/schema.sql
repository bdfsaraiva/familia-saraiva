-- Family tree schema. Dates are ISO strings that may stop at the year or the month (1903, 1903-03, 1903-03-23).

create domain partial_date as text check (value ~ '^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$');

create table places (
  name text primary key,
  lat double precision not null,
  lon double precision not null,
  approximate boolean not null default false
);

create table people (
  id text primary key,
  given text not null default '',
  surname text not null default '',
  sex text not null check (sex in ('M', 'F')),
  alt_names text[],
  married_name text,
  note text,
  origin text not null check (origin in ('family', 'matched')),
  created_at timestamptz not null default now()
);

-- A death without any details means that the person has died and nothing else is known.
create table person_events (
  id bigint generated always as identity primary key,
  person_id text not null references people on delete cascade,
  kind text not null check (kind in ('birth', 'baptism', 'death', 'burial', 'occupation')),
  title text,
  date partial_date,
  qualifier text,
  place text,
  map_place text references places,
  cause text,
  position integer not null default 0,
  check ((kind = 'occupation') = (title is not null)),
  unique (person_id, kind, position)
);

create table person_sources (
  person_id text not null references people on delete cascade,
  position integer not null,
  title text not null,
  url text, -- Null when the source is not online
  primary key (person_id, position)
);

-- Pages before and after a Digitarq page used as a source, because many records span two pages.
create table document_pages (
  file_id bigint primary key,
  previous_file_id bigint,
  next_file_id bigint
);

create table families (
  id text primary key,
  marriage_date partial_date,
  marriage_place text,
  marriage_map_place text references places,
  created_at timestamptz not null default now()
);

create table family_partners (
  family_id text not null references families on delete cascade,
  person_id text not null references people on delete cascade,
  position integer not null,
  primary key (family_id, person_id)
);

create table family_children (
  family_id text not null references families on delete cascade,
  person_id text not null unique references people on delete cascade,
  position integer not null,
  primary key (family_id, person_id)
);

create index on family_partners (person_id);

-- Without policies, only the owner can read or write. Public access is granted explicitly elsewhere.
alter table places enable row level security;
alter table people enable row level security;
alter table person_events enable row level security;
alter table person_sources enable row level security;
alter table document_pages enable row level security;
alter table families enable row level security;
alter table family_partners enable row level security;
alter table family_children enable row level security;
