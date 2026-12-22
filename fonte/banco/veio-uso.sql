-- MEUS APPS · consulta de leitura do uso de cada conta do VEIO.
-- Só cria uma função que LÊ e devolve contagens e datas. Nunca devolve o conteúdo dos orçamentos nem os clientes deles.
-- Para desfazer: drop function public.painel_uso();
create or replace function public.painel_uso()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'conta', e.id,
    'ultimo', greatest(e.criado_em, u.ultimo, o.ultimo, p.ultimo, s.ultimo, c.ultimo),
    'itens', jsonb_build_object('materiais', p.n, 'servicos', s.n, 'clientes', c.n, 'criados', e.proximo_numero - 1,
                                'enviados', o.enviados, 'vistos', o.vistos, 'aprovados', o.aprovados),
    'feito_em', o.criado)), '[]'::jsonb)
  from public.empresas e
  cross join lateral (select max(greatest(x.last_sign_in_at, (select max(greatest(z.updated_at, z.refreshed_at at time zone 'utc')) from auth.sessions z where z.user_id = x.id))) ultimo
                        from public.membros m join auth.users x on x.id = m.user_id where m.empresa_id = e.id) u
  cross join lateral (select count(*) filter (where q.status::text <> 'rascunho') enviados, count(*) filter (where q.visto_em is not null) vistos,
                             count(*) filter (where q.status::text in ('aprovado', 'producao', 'instalado')) aprovados,
                             max(q.criado_em) criado, max(q.criado_em) ultimo from public.orcamentos q where q.empresa_id = e.id) o
  cross join lateral (select count(*) n, max(q.criado_em) ultimo from public.pedras q where q.empresa_id = e.id) p
  cross join lateral (select count(*) n, max(q.criado_em) ultimo from public.servicos q where q.empresa_id = e.id) s
  cross join lateral (select count(*) n, max(q.criado_em) ultimo from public.clientes q where q.empresa_id = e.id) c
$$;
revoke all on function public.painel_uso() from public, anon, authenticated, service_role;
grant execute on function public.painel_uso() to service_role;
