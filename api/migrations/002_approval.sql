-- The couple now accept or decline each request, and the guest is told by WhatsApp.

alter table guests add column status text;
-- Everyone already saved as coming was counted as invited.
update guests set status = case when attending then 'accepted' else 'not_coming' end;
alter table guests
  alter column status set not null,
  add constraint guests_status check (status in ('pending', 'accepted', 'declined', 'not_coming')),
  add constraint guests_status_attending check ((status = 'not_coming') = (not attending));

-- The previous version of the API does not know "status": fill it for its writes (rolling update or rollback).
create or replace function guests_fill_status() returns trigger language plpgsql as $$
begin
  new.status := case when new.attending then 'pending' else 'not_coming' end;
  return new;
end $$;
create trigger guests_status_insert before insert on guests
  for each row when (new.status is null) execute function guests_fill_status();
create trigger guests_status_update before update on guests
  for each row when (new.status is not distinct from old.status and new.attending is distinct from old.attending) execute function guests_fill_status();

-- WhatsApp messages waiting to go, sent or failed. Names and numbers: they leave with the guest.
create table notifications (
  id          bigint generated always as identity primary key,
  guest_id    uuid not null references guests on delete cascade,
  kind        text not null check (kind in ('accepted', 'declined')),
  phone       text not null,
  body        text not null,
  state       text not null default 'queued' check (state in ('queued', 'sent', 'failed')),
  attempts    smallint not null default 0,
  last_error  text,
  nkul_id     text,
  created_at  timestamptz not null default now(),
  next_try    timestamptz not null default now(),
  sent_at     timestamptz
);
create index notifications_due on notifications (state, next_try);
create index notifications_guest on notifications (guest_id, id desc);
