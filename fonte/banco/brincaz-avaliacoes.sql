-- MEUS APPS · consulta de leitura das avaliações e sugestões do BRINCAZ.
-- Só cria uma função que LÊ. Para desfazer: drop function public.painel_avaliacoes();
create or replace function public.painel_avaliacoes()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.criado_em desc), '[]'::jsonb)
  from (select s.id, s.loja_id as conta, s.tipo, s.nota, s.mensagem, s.status, s.criado_em
          from public.sugestoes s order by s.criado_em desc limit 500) x
$$;
revoke all on function public.painel_avaliacoes() from public, anon, authenticated, service_role;
grant execute on function public.painel_avaliacoes() to service_role;
