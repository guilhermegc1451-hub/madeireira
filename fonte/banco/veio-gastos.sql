-- GASTOS · o que o dono anota no QG (dos dois apps). Fica no banco do VEIO, fora do alcance dos clientes.
-- Para desfazer: drop function public.painel_gastos(), public.painel_gasto_salvar(text, text, text, integer, date), public.painel_gasto_apagar(bigint); drop table privado.gastos;
create table if not exists privado.gastos (
  id bigint generated always as identity primary key,
  app text not null check (app in ('veio', 'brincaz', 'os_dois')),
  tipo text not null check (tipo in ('anuncio', 'dominio', 'ferramenta', 'outro')),
  descricao text not null default '' check (char_length(descricao) <= 80),
  valor integer not null check (valor between 1 and 100000000),
  dia date not null check (dia between '2026-01-01' and '2100-01-01'),
  criado_em timestamptz not null default now()
);
alter table privado.gastos enable row level security;
revoke all on privado.gastos from public, anon, authenticated, service_role;

create or replace function public.painel_gastos()
returns jsonb language sql stable security definer set search_path = ''
as $$ select coalesce(jsonb_agg(jsonb_build_object('id', id, 'app', app, 'tipo', tipo, 'descricao', descricao, 'valor', valor, 'dia', dia) order by dia desc, id desc), '[]'::jsonb) from privado.gastos $$;

create or replace function public.painel_gasto_salvar(p_app text, p_tipo text, p_descricao text, p_valor integer, p_dia date)
returns void language sql volatile security definer set search_path = ''
as $$ insert into privado.gastos (app, tipo, descricao, valor, dia) values (p_app, p_tipo, btrim(coalesce(p_descricao, '')), p_valor, p_dia) $$;

create or replace function public.painel_gasto_apagar(p_id bigint)
returns void language sql volatile security definer set search_path = ''
as $$ delete from privado.gastos where id = p_id $$;

revoke all on function public.painel_gastos(), public.painel_gasto_salvar(text, text, text, integer, date), public.painel_gasto_apagar(bigint) from public, anon, authenticated, service_role;
grant execute on function public.painel_gastos(), public.painel_gasto_salvar(text, text, text, integer, date), public.painel_gasto_apagar(bigint) to service_role;
