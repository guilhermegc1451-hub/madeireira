-- PAINEL · consulta de leitura para o VEIO.
-- Só cria uma função que LÊ. Não muda tabela, cadastro, plano nem nada que os clientes usam.
-- Para desfazer: drop function public.painel_contas();
create or replace function public.painel_contas()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'nome', c.nome, 'cidade', c.cidade, 'whatsapp', c.telefone, 'plano', c.plano,
      'plano_ate', c.plano_ate, 'teste_ate', c.teste_ate, 'criado_em', c.criado_em,
      'stripe_customer_id', c.stripe_customer_id, 'stripe_subscription_id', c.stripe_subscription_id,
      'email', (select u.email from public.membros m join auth.users u on u.id = m.user_id
                 where m.empresa_id = c.id and m.papel = 'dono' order by m.user_id limit 1),
      'sua', exists (select 1 from public.membros m join privado.admins a on a.user_id = m.user_id where m.empresa_id = c.id)
    ) order by c.criado_em desc)
    from public.empresas c), '[]'::jsonb);
end $$;
revoke all on function public.painel_contas() from public, anon, authenticated, service_role;
grant execute on function public.painel_contas() to service_role;
