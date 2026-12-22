// O banco dá um toque aqui quando entra um cadastro, pagamento ou recado; a Vercel dá outro uma vez por dia, para os atrasos.
// O toque não traz nem devolve dados: só manda esvaziar a fila. Por isso não precisa de senha e não serve para enviar mensagem falsa.
import { CONTAS_DO_DONO } from './config.js';
import { coletar } from './coletar.js';
import { chaveDo, chavesDeEnvio, enviar, rpc, type Aparelho, type Mensagem, type Tipo } from './push.js';
import type { App } from './tipos.js';

const NOME: Record<App, string> = { veio: 'VEIO', brincaz: 'BRINCAZ' };
interface Pendente { id: number; tipo: Tipo; conta: string; detalhe: string | null; nome: string | null; sua: boolean }
const reais = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function redigir(app: App, p: Pendente): Mensagem {
  const quem = p.nome ?? 'Um cliente', marca = `${app}-${p.id}`;
  if (p.tipo === 'pagamento') return { titulo: `Pagamento no ${NOME[app]}`, texto: `${quem} ${p.detalhe === 'vitalicio' ? 'comprou o Vitalício' : 'assinou o Mensal'}`, marca };
  if (p.tipo === 'avaliacao') return { titulo: `Recado no ${NOME[app]}`, texto: `${quem} mandou ${({ elogio: 'um elogio', sugestao: 'uma sugestão', problema: 'um problema' } as Record<string, string>)[p.detalhe ?? ''] ?? 'uma mensagem'}`, marca };
  return { titulo: `Novo cadastro no ${NOME[app]}`, texto: `${quem} acabou de criar uma conta`, marca };
}

export async function GET(): Promise<Response> {
  const fim = new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  if (!chaveDo('veio') || !chaveDo('brincaz')) return fim;
  try {
    let aparelhos = await rpc<Aparelho[]>('veio', 'painel_aparelhos');
    const k = aparelhos.length ? await chavesDeEnvio() : null;
    /** true quando não há mais o que fazer com o aviso. */
    const mandar = async (tipo: Tipo, m: Mensagem) => {
      const alvo = aparelhos.filter((a) => a.tipos.includes(tipo));
      const r = await Promise.all(alvo.map((a) => enviar(a, m, k!)));
      for (const [i, x] of r.entries()) if (x === 'sumiu') {
        aparelhos = aparelhos.filter((a) => a !== alvo[i]);
        await rpc('veio', 'painel_aparelho_remover', { p_endpoint: alvo[i].endpoint });
      }
      return !r.includes('falhou') || r.includes('ok');
    };

    await Promise.all((['veio', 'brincaz'] as const).map(async (app) => {
      const pendentes = await rpc<Pendente[]>(app, 'painel_avisos_pegar'), feitos: number[] = [];
      for (const p of pendentes) if (p.sua || CONTAS_DO_DONO.includes(p.conta) || (await mandar(p.tipo, redigir(app, p)))) feitos.push(p.id);
      if (feitos.length) await rpc(app, 'painel_avisos_feito', { p_ids: feitos });
    }));

    const stripe = process.env.STRIPE_CHAVE_LEITURA?.trim() ?? '';
    if (stripe.startsWith('rk_live_') && aparelhos.some((a) => a.tipos.includes('atraso')) && (await rpc<boolean>('veio', 'painel_atraso_vez'))) {
      const { clientes } = await coletar({ veio: chaveDo('veio'), brincaz: chaveDo('brincaz'), stripe });
      const atrasados = new Map(clientes.filter((c) => c.situacao === 'atrasado' && !c.sua).map((c) => [`${c.app}:${c.id}:${c.venceuEm ?? ''}`, c]));
      for (const chave of atrasados.size ? await rpc<string[]>('veio', 'painel_atraso_novos', { p_chaves: [...atrasados.keys()] }) : []) {
        const c = atrasados.get(chave)!;
        await mandar('atraso', { titulo: `Mensalidade atrasada no ${NOME[c.app]}`, texto: `${c.nome}: ${reais(c.devendo)} em aberto`, marca: chave });
      }
    }
  } catch (e) { console.error('avisar falhou', e instanceof Error ? e.message : 'erro'); }
  return fim;
}
export const POST = GET;
