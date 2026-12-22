-- MEUS APPS · consulta de leitura do uso de cada conta do BRINCAZ.
-- Só cria uma função que LÊ e devolve contagens e datas. Nunca devolve o conteúdo das reservas nem os clientes delas.
-- Para desfazer: drop function public.painel_uso();
create or replace function public.painel_uso()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'conta', l.id,
    'ultimo', greatest(l.criado_em, u.ultimo, b.ultimo, c.ultimo, r.painel),
    'itens', jsonb_build_object('brinquedos', b.n, 'clientes', c.n, 'criados', r.n, 'pelo_link', r.pelo_link, 'confirmadas', r.confirmadas),
    'feito_em', r.criado)), '[]'::jsonb)
  from public.lojas l
  cross join lateral (select max(greatest(x.last_sign_in_at, (select max(greatest(z.updated_at, z.refreshed_at at time zone 'utc')) from auth.sessions z where z.user_id = x.id))) ultimo
                        from public.membros m join auth.users x on x.id = m.user_id where m.loja_id = l.id) u
  cross join lateral (select count(*) n, count(*) filter (where q.origem = 'link') pelo_link, count(*) filter (where q.status in ('confirmada', 'concluida')) confirmadas,
                             max(q.criado_em) criado, max(q.criado_em) filter (where q.origem = 'painel') painel from public.reservas q where q.loja_id = l.id) r
  cross join lateral (select count(*) n, max(q.criado_em) ultimo from public.brinquedos q where q.loja_id = l.id) b
  cross join lateral (select count(*) n, max(q.criado_em) ultimo from public.clientes q where q.loja_id = l.id) c
$$;
revoke all on function public.painel_uso() from public, anon, authenticated, service_role;
grant execute on function public.painel_uso() to service_role;
