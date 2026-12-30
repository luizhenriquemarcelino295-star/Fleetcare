-- Migração v2 para projetos Supabase que já rodaram o schema original.
-- Execute no SQL Editor. É idempotente: pode rodar mais de uma vez sem quebrar.

alter table public.work_orders add column if not exists type text not null default 'corretiva';

-- Preenche completed_at / released_at automaticamente na mudança de status.
create or replace function public.work_order_timestamps()
returns trigger language plpgsql as $$
begin
  if new.status='concluida' and old.status<>'concluida' and new.completed_at is null then
    new.completed_at := now();
  end if;
  if new.status='liberada' and old.status<>'liberada' and new.released_at is null then
    new.released_at := now();
  end if;
  return new;
end $$;
drop trigger if exists work_order_timestamps on public.work_orders;
create trigger work_order_timestamps before update on public.work_orders
for each row execute function public.work_order_timestamps();

-- Permissões abertas: qualquer usuário autenticado lê e edita tudo.
drop policy if exists "profiles read own or admin" on public.profiles;
drop policy if exists "admin manage vehicles" on public.vehicles;
drop policy if exists "create work orders" on public.work_orders;
drop policy if exists "admin or assigned mechanic update work orders" on public.work_orders;
drop policy if exists "admin manage parts" on public.parts;
drop policy if exists "admin manage movements" on public.part_movements;

create policy "authenticated read profiles" on public.profiles for select to authenticated using (true);

create policy "authenticated manage vehicles" on public.vehicles for all to authenticated using (true) with check (true);
create policy "authenticated manage work orders" on public.work_orders for all to authenticated using (true) with check (true);
create policy "authenticated manage parts" on public.parts for all to authenticated using (true) with check (true);
create policy "authenticated manage movements" on public.part_movements for all to authenticated using (true) with check (true);
