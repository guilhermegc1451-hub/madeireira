-- MEUS APPS · notificações do VEIO.
-- Quando entra um cadastro, um pagamento ou um recado, anota numa fila e dá um toque no IDEAL STUDIO, que envia para o celular.
-- Regra principal: se qualquer parte daqui falhar, o cadastro ou o pagamento do cliente continua normal.
-- Para desligar tudo: drop trigger avisar_dono on public.empresas; drop trigger avisar_dono_plano on public.empresas; drop trigger avisar_dono on public.sugestoes;
create extension if not exists pg_net;

create table if not exists privado.avisos_fila (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('cadastro', 'pagamento', 'avaliacao')),
  conta uuid not null,
  detalhe text,
  criado_em timestamptz not null default now(),
  pego_em timestamptz, feito_em timestamptz, tentativas integer not null default 0
);
alter table privado.avisos_fila enable row level security;
revoke all on privado.avisos_fila from public, anon, authenticated, service_role;
create index if not exists avisos_fila_pendentes on privado.avisos_fila (id) where feito_em is null;

create or replace function privado.tg_avisar_dono()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare n jsonb := to_jsonb(new);
begin
  begin
    insert into privado.avisos_fila (tipo, conta, detalhe) values (
      tg_argv[0],
      case when tg_argv[0] = 'avaliacao' then (n ->> 'empresa_id')::uuid else (n ->> 'id')::uuid end,
      case tg_argv[0] when 'avaliacao' then n ->> 'tipo' when 'pagamento' then n ->> 'plano' end);
    -- O toque vai vazio: nenhum dado de cliente sai do banco por aqui.
    perform net.http_post(url := 'https://madideal.vercel.app/api/avisar', body := '{}'::jsonb, timeout_milliseconds := 10000);
  exception when others then null;
  end;
  return null;
end $$;
revoke all on function privado.tg_avisar_dono() from public, anon, authenticated, service_role;

drop trigger if exists avisar_dono on public.empresas;
create trigger avisar_dono after insert on public.empresas for each row execute function privado.tg_avisar_dono('cadastro');
drop trigger if exists avisar_dono_plano on public.empresas;
create trigger avisar_dono_plano after update of plano on public.empresas for each row
  when (old.plano is distinct from new.plano and new.plano in ('mensal', 'vitalicio')) execute function privado.tg_avisar_dono('pagamento');
drop trigger if exists avisar_dono on public.sugestoes;
create trigger avisar_dono after insert on public.sugestoes for each row execute function privado.tg_avisar_dono('avaliacao');

-- Entrega os avisos pendentes a um só pedido por vez; se o envio falhar, tenta de novo depois (até 5 vezes, por 2 dias).
create or replace function public.painel_avisos_pegar()
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare r jsonb;
begin
  delete from privado.avisos_fila where criado_em < now() - interval '30 days';
  with pegos as (
    update privado.avisos_fila f set pego_em = now(), tentativas = f.tentativas + 1
     where f.id in (select p.id from privado.avisos_fila p
                     where p.feito_em is null and p.tentativas < 5 and p.criado_em > now() - interval '2 days'
                       and (p.pego_em is null or p.pego_em < now() - interval '1 minute')
                     order by p.id limit 20 for update skip locked)
    returning f.id, f.tipo, f.conta, f.detalhe
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'tipo', p.tipo, 'conta', p.conta, 'detalhe', p.detalhe, 'nome', c.nome,
           'sua', exists (select 1 from public.membros m join privado.admins a on a.user_id = m.user_id where m.empresa_id = p.conta)) order by p.id), '[]'::jsonb)
    into r from pegos p left join public.empresas c on c.id = p.conta;
  return r;
end $$;
create or replace function public.painel_avisos_feito(p_ids bigint[])
returns void language sql volatile security definer set search_path = ''
as $$ update privado.avisos_fila set feito_em = now() where id = any (p_ids) $$;
revoke all on function public.painel_avisos_pegar(), public.painel_avisos_feito(bigint[]) from public, anon, authenticated, service_role;
grant execute on function public.painel_avisos_pegar(), public.painel_avisos_feito(bigint[]) to service_role;

-- ---------- Só no VEIO: celulares que recebem os avisos e as chaves de envio (criadas sozinhas pelo servidor) ----------
create table if not exists privado.painel_aparelhos (
  endpoint text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  tipos text[] not null default array['cadastro', 'pagamento', 'atraso', 'avaliacao'],
  criado_em timestamptz not null default now()
);
create table if not exists privado.painel_config (chave text primary key, valor jsonb not null);
create table if not exists privado.painel_atrasos (chave text primary key, avisado_em timestamptz not null default now());
alter table privado.painel_aparelhos enable row level security;
alter table privado.painel_config enable row level security;
alter table privado.painel_atrasos enable row level security;
revoke all on privado.painel_aparelhos, privado.painel_config, privado.painel_atrasos from public, anon, authenticated, service_role;

-- Guarda as chaves de envio na primeira vez; depois devolve sempre as mesmas.
create or replace function public.painel_push_chaves(p_novas jsonb default null)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
begin
  if p_novas is not null then
    insert into privado.painel_config (chave, valor) values ('push', p_novas) on conflict (chave) do nothing;
  end if;
  return (select valor from privado.painel_config where chave = 'push');
end $$;
create or replace function public.painel_aparelhos()
returns jsonb language sql stable security definer set search_path = ''
as $$ select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth, 'tipos', tipos)), '[]'::jsonb) from privado.painel_aparelhos $$;
create or replace function public.painel_aparelho_salvar(p_endpoint text, p_p256dh text, p_auth text, p_tipos text[])
returns void language plpgsql volatile security definer set search_path = ''
as $$
begin
  insert into privado.painel_aparelhos (endpoint, p256dh, auth, tipos) values (p_endpoint, p_p256dh, p_auth, p_tipos)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, tipos = excluded.tipos;
  delete from privado.painel_aparelhos where endpoint not in (select endpoint from privado.painel_aparelhos order by criado_em desc limit 10);
end $$;
create or replace function public.painel_aparelho_remover(p_endpoint text)
returns void language sql volatile security definer set search_path = ''
as $$ delete from privado.painel_aparelhos where endpoint = p_endpoint $$;
-- Atrasos: confere a Stripe no máximo a cada 6 horas, e cada atraso avisa uma vez só.
create or replace function public.painel_atraso_vez()
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
begin
  insert into privado.painel_config as c (chave, valor) values ('atraso', to_jsonb(now()))
  on conflict (chave) do update set valor = excluded.valor where (c.valor #>> '{}')::timestamptz < now() - interval '6 hours';
  return found;
end $$;
create or replace function public.painel_atraso_novos(p_chaves text[])
returns text[] language sql volatile security definer set search_path = ''
as $$
  with n as (insert into privado.painel_atrasos (chave) select distinct unnest(p_chaves) on conflict do nothing returning chave)
  select coalesce(array_agg(chave), '{}') from n
$$;
revoke all on function public.painel_push_chaves(jsonb), public.painel_aparelhos(), public.painel_aparelho_salvar(text, text, text, text[]),
  public.painel_aparelho_remover(text), public.painel_atraso_vez(), public.painel_atraso_novos(text[]) from public, anon, authenticated, service_role;
grant execute on function public.painel_push_chaves(jsonb), public.painel_aparelhos(), public.painel_aparelho_salvar(text, text, text, text[]),
  public.painel_aparelho_remover(text), public.painel_atraso_vez(), public.painel_atraso_novos(text[]) to service_role;
