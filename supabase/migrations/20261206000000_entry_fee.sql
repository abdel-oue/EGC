-- Entry fee in MAD for players outside ESISA (ESISA students register for free).
-- Null = not shown; staff edit it in the event settings.
alter table public.events add column entry_fee integer check (entry_fee between 0 and 100000);
