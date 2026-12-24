-- Everything the invitation stores.

create table guests (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 80),
  phone       text unique check (phone ~ '^\+[1-9][0-9]{7,14}$'),   -- empty only for guests the couple add themselves
  attending   boolean not null,
  guests      smallint not null check (guests between 0 and 20),    -- people coming, the guest included
  message     text not null default '' check (char_length(message) <= 600),  -- private, for the couple only
  lang        text not null default 'fr' check (lang in ('fr', 'en')),
  source      text not null check (source in ('site', 'couple')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (attending = (guests > 0))
);

create table guest_ceremonies (
  guest_id  uuid not null references guests on delete cascade,
  ceremony  text not null check (ceremony in ('trad', 'civil', 'church', 'party')),
  primary key (guest_id, ceremony)
);

-- What an answer said before it was replaced.
create table rsvp_history (
  id           bigint generated always as identity primary key,
  guest_id     uuid not null references guests on delete cascade,
  answer       jsonb not null,
  replaced_at  timestamptz not null default now()
);
create index rsvp_history_guest on rsvp_history (guest_id, replaced_at desc);

-- The guestbook, shown to everyone unless the couple hide a message.
create table messages (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 80),
  body        text not null check (char_length(body) between 1 and 600),
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index messages_recent on messages (created_at desc);

-- One line per device and emoji. "device" is a random number the browser invents.
create table message_reactions (
  message_id  uuid not null references messages on delete cascade,
  emoji       text not null check (char_length(emoji) <= 8),
  device      uuid not null,
  primary key (message_id, emoji, device)
);
