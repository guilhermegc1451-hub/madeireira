// O banco dá um toque aqui quando entra um cadastro, pagamento ou recado; a Vercel dá outro uma vez por dia, para os atrasos.
// O toque não traz nem devolve dados: só manda esvaziar a fila. Por isso não precisa de senha e não serve para enviar mensagem falsa.
import { CONTAS_DO_DONO } from './config.js';
import { coletar } from './coletar.js';
import { chaveDo, chavesDeEnvio, enviar, rpc, type Aparelho } from './push.js';
import { NOME, quemE, redigir, type Mensagem, type Pendente, type Placar, type Tipo } from './textos.js';
import type { App } from './tipos.js';

const reais = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Se a contagem falhar, o aviso sai sem ela. */
async function contar(app: App): Promise<Placar | null> {
  try {
    const [contas, usos] = await Promise.all([
      rpc<{ id: string; sua: boolean }[]>(app, 'painel_contas'), rpc<{ conta: string; itens: Record<string, number> }[]>(app, 'painel_uso'),
    ]);
    const clientes = new Set(contas.filter((c) => !c.sua && !CONTAS_DO_DONO.includes(c.id)).map((c) => c.id));
    return { total: clientes.size, usaram: usos.filter((u) => clientes.has(u.conta) && u.itens.criados > 0).length };
  } catch { return null; }
}

export async function GET(): Promise<Response> {
  const fim = new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  if (!chaveDo('veio') || !chaveDo('brincaz')) return fim;
  try {
    let aparelhos = await rpc<Aparelho[]>('veio', 'painel_aparelhos');
    const k = aparelhos.length ? await chavesDeEnvio() : null;
    /** true quando não há mais o que fazer com o aviso. */
    const mandar = async (tipo: Tipo, m: Mensagem) => {
      const alvo = aparelhos.filter((a) => tipo === 'suporte' || a.tipos.includes(tipo)); // pedido de ajuda sempre avisa
      const r = await Promise.all(alvo.map((a) => enviar(a, m, k!)));
      for (const [i, x] of r.entries()) if (x === 'sumiu') {
        aparelhos = aparelhos.filter((a) => a !== alvo[i]);
        await rpc('veio', 'painel_aparelho_remover', { p_endpoint: alvo[i].endpoint });
      }
      return !r.includes('falhou') || r.includes('ok');
    };

    await Promise.all((['veio', 'brincaz'] as const).map(async (app) => {
      const pendentes = await rpc<Pendente[]>(app, 'painel_avisos_pegar'), feitos: number[] = [];
      const placar = pendentes.some((p) => p.tipo === 'cadastro' && !p.sua) ? await contar(app) : null;
      for (const p of pendentes) if ((p.tipo !== 'suporte' && (p.sua || CONTAS_DO_DONO.includes(p.conta))) || (await mandar(p.tipo, redigir(app, p, placar)))) feitos.push(p.id);
      if (feitos.length) await rpc(app, 'painel_avisos_feito', { p_ids: feitos });
    }));

    const stripe = process.env.STRIPE_CHAVE_LEITURA?.trim() ?? '';
    if (stripe.startsWith('rk_live_') && aparelhos.some((a) => a.tipos.includes('atraso')) && (await rpc<boolean>('veio', 'painel_atraso_vez'))) {
      const { clientes } = await coletar({ veio: chaveDo('veio'), brincaz: chaveDo('brincaz'), stripe });
      const atrasados = new Map(clientes.filter((c) => c.situacao === 'atrasado' && !c.sua).map((c) => [`${c.app}:${c.id}:${c.venceuEm ?? ''}`, c]));
      for (const chave of atrasados.size ? await rpc<string[]>('veio', 'painel_atraso_novos', { p_chaves: [...atrasados.keys()] }) : []) {
        const c = atrasados.get(chave)!;
        await mandar('atraso', { titulo: `${quemE(c.nome)} está com o ${NOME[c.app]} atrasado`, texto: `${reais(c.devendo)} em aberto`, marca: chave, app: c.app });
      }
    }
  } catch (e) { console.error('avisar falhou', e instanceof Error ? e.message : 'erro'); }
  return fim;
}
export const POST = GET;
