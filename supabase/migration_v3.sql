-- Migração v3: km do veículo, serviços e próxima manutenção.
-- Execute no SQL Editor SE você já rodou o schema.sql anterior (com tabelas criadas).
-- Idempotente: pode rodar mais de uma vez.

alter table public.vehicles add column if not exists odometer_km numeric(12,0) not null default 0;
alter table public.work_orders add column if not exists service text not null default 'outros';
alter table public.work_orders add column if not exists current_km numeric(12,0);
alter table public.work_orders add column if not exists next_km numeric(12,0);
