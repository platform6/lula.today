-- An activity's own text color (e.g. a game's), picked in the realm's or project's options. Null shows the usual text color.
alter table public.time_tasks add column if not exists color text;
