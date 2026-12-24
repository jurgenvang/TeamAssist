-- De ping-tabel en haar schrijffunctie, voor het Supabase-project.
--
-- Uitvoeren in Supabase (SQL Editor), NIET in de D1-console. Een tweede keer
-- uitvoeren kan geen kwaad.
--
-- De publieke sleutel van de app mag de tabel zelf niet wijzigen: enkel deze
-- functie aanroepen, die één tijdstip bijwerkt. Meer kan iemand die de sleutel
-- uit de pagina haalt er dus ook niet mee.

create table if not exists public.ping (id bigint primary key generated always as identity);
alter table public.ping add column if not exists laatst timestamptz;
insert into public.ping (laatst) select now() where not exists (select 1 from public.ping);

alter table public.ping enable row level security;
drop policy if exists "ping is leesbaar" on public.ping;
create policy "ping is leesbaar" on public.ping for select using (true);

create or replace function public.ping_schrijf() returns timestamptz
language sql security definer set search_path = ''
as $$
  update public.ping set laatst = now()
   where id = (select min(id) from public.ping)
  returning laatst;
$$;
revoke all on function public.ping_schrijf() from public;
grant execute on function public.ping_schrijf() to anon, authenticated;

-- De API van Supabase kent een nieuwe functie pas na het herladen.
notify pgrst, 'reload schema';

-- Controle: dit hoort een tijdstip van daarnet te tonen.
select public.ping_schrijf() as geschreven_op;
