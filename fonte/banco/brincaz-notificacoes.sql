-- MEUS APPS · notificações do BRINCAZ.
-- Quando entra um cadastro, um pagamento ou um recado, anota numa fila e dá um toque no IDEAL STUDIO, que envia para o celular.
-- Regra principal: se qualquer parte daqui falhar, o cadastro ou o pagamento do cliente continua normal.
-- Para desligar tudo: drop trigger avisar_dono on public.lojas; drop trigger avisar_dono_plano on public.lojas; drop trigger avisar_dono on public.sugestoes;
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
      case when tg_argv[0] = 'avaliacao' then (n ->> 'loja_id')::uuid else (n ->> 'id')::uuid end,
      case tg_argv[0] when 'avaliacao' then n ->> 'tipo' when 'pagamento' then n ->> 'plano' end);
    -- O toque vai vazio: nenhum dado de cliente sai do banco por aqui.
    perform net.http_post(url := 'https://madideal.vercel.app/api/avisar', body := '{}'::jsonb, timeout_milliseconds := 10000);
  exception when others then null;
  end;
  return null;
end $$;
revoke all on function privado.tg_avisar_dono() from public, anon, authenticated, service_role;

drop trigger if exists avisar_dono on public.lojas;
create trigger avisar_dono after insert on public.lojas for each row execute function privado.tg_avisar_dono('cadastro');
drop trigger if exists avisar_dono_plano on public.lojas;
create trigger avisar_dono_plano after update of plano on public.lojas for each row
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
           'sua', exists (select 1 from public.membros m join privado.admins a on a.user_id = m.user_id where m.loja_id = p.conta)) order by p.id), '[]'::jsonb)
    into r from pegos p left join public.lojas c on c.id = p.conta;
  return r;
end $$;
create or replace function public.painel_avisos_feito(p_ids bigint[])
returns void language sql volatile security definer set search_path = ''
as $$ update privado.avisos_fila set feito_em = now() where id = any (p_ids) $$;
revoke all on function public.painel_avisos_pegar(), public.painel_avisos_feito(bigint[]) from public, anon, authenticated, service_role;
grant execute on function public.painel_avisos_pegar(), public.painel_avisos_feito(bigint[]) to service_role;
