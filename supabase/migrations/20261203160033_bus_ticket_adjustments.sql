-- Bus ticket count corrections (expired, lost or found tickets) are stored as
-- bus_purchases rows with a negative or positive ticket count, so the check
-- only rules out zero.
alter table public.bus_purchases drop constraint if exists bus_purchases_tickets_check;
alter table public.bus_purchases add constraint bus_purchases_tickets_check check (tickets <> 0);
