// Lê os dois bancos e a Stripe. Este arquivo só faz GET: nada é cobrado, cancelado ou alterado.
import { BRINCAZ_URL, CONTAS_DO_DONO, LINKS_VITALICIO, PRODUTO_MENSAL, VEIO_URL } from './config.js';
import { montarPainel } from './regras.js';
import type { App, AssinaturaBruta, Avaliacao, ContaBruta, FaturaAberta, Painel, Uso, VendaVitalicia } from './tipos.js';

export interface Chaves { veio: string; brincaz: string; stripe: string }
export class FalhaDeLeitura extends Error {}

const LIMITE_MS = 12_000, MAX_PAGINAS = 200;
type Json = any;

export async function ler(origem: string, url: string, headers: Record<string, string>): Promise<Json> {
  let r: Response;
  try {
    r = await fetch(url, { method: 'GET', headers, signal: AbortSignal.timeout(LIMITE_MS), redirect: 'error' });
  } catch {
    throw new FalhaDeLeitura(`${origem} não respondeu. Tente de novo em instantes.`);
  }
  if (r.status === 401 || r.status === 403) throw new FalhaDeLeitura(`${origem} recusou a chave. Confira a chave e as permissões dela na Vercel.`);
  if (r.status === 404) throw new FalhaDeLeitura(`${origem} ainda não tem a consulta do painel.`);
  if (!r.ok) throw new FalhaDeLeitura(`${origem} respondeu com erro (${r.status}).`);
  return r.json();
}

export const cabSupabase = (chave: string): Record<string, string> =>
  chave.startsWith('sb_') ? { apikey: chave } : { apikey: chave, Authorization: `Bearer ${chave}` };

/** Consulta de leitura criada em cada banco (pasta banco/). Devolve só o que o painel mostra. */
export async function contas(app: App, chave: string): Promise<ContaBruta[]> {
  const v = app === 'veio';
  const linhas = await ler(v ? 'O banco do VEIO' : 'O banco do BRINCAZ', `${v ? VEIO_URL : BRINCAZ_URL}/rest/v1/rpc/painel_contas`, cabSupabase(chave)) as Json[];
  return linhas.map((l) => ({
    id: l.id, app, nome: l.nome, cidade: l.cidade, whatsapp: l.whatsapp, email: l.email, plano: l.plano, planoAte: l.plano_ate,
    testeAte: l.teste_ate, criadoEm: l.criado_em, clienteStripe: l.stripe_customer_id, assinaturaStripe: l.stripe_subscription_id, sua: l.sua || CONTAS_DO_DONO.includes(l.id),
  }));
}

type AvaliacaoBruta = Pick<Avaliacao, 'id' | 'app' | 'tipo' | 'nota' | 'mensagem' | 'status' | 'criadoEm'> & { conta: string };
async function avaliacoes(app: App, chave: string): Promise<AvaliacaoBruta[]> {
  const v = app === 'veio';
  const linhas = await ler(v ? 'O banco do VEIO' : 'O banco do BRINCAZ', `${v ? VEIO_URL : BRINCAZ_URL}/rest/v1/rpc/painel_avaliacoes`, cabSupabase(chave)) as Json[];
  return linhas.map((l) => ({ id: l.id, app, conta: l.conta, tipo: l.tipo, nota: l.nota, mensagem: l.mensagem, status: l.status, criadoEm: l.criado_em }));
}

async function usos(app: App, chave: string): Promise<[string, Uso][]> {
  const v = app === 'veio';
  const linhas = await ler(v ? 'O banco do VEIO' : 'O banco do BRINCAZ', `${v ? VEIO_URL : BRINCAZ_URL}/rest/v1/rpc/painel_uso`, cabSupabase(chave)) as Json[];
  return linhas.map((l) => [`${app}:${l.conta}`, { ultimo: l.ultimo, feitoEm: l.feito_em, itens: l.itens }]);
}

export async function listaStripe(chave: string, caminho: string, params: [string, string][]): Promise<Json[]> {
  const tudo: Json[] = [];
  let depois = '';
  for (let p = 0; p < MAX_PAGINAS; p++) {
    const q = new URLSearchParams([...params, ['limit', '100']]);
    if (depois) q.set('starting_after', depois);
    const r = await ler('A Stripe', `https://api.stripe.com/v1/${caminho}?${q}`, { Authorization: `Bearer ${chave}`, 'Stripe-Version': '2024-06-20' });
    tudo.push(...r.data);
    if (!r.has_more || r.data.length === 0) return tudo;
    depois = r.data[r.data.length - 1].id;
  }
  throw new FalhaDeLeitura('A Stripe tem registros demais para carregar de uma vez.');
}

export const data = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString() : null);
export const codigo = (x: Json): string => (typeof x === 'string' ? x : x?.id ?? '');

export async function assinaturas(chave: string): Promise<AssinaturaBruta[]> {
  const subs = await listaStripe(chave, 'subscriptions', [['status', 'all'], ['expand[]', 'data.customer']]);
  return subs.flatMap((s): AssinaturaBruta[] => {
    const itens = (s.items?.data ?? []) as Json[];
    const doApp = itens.filter((i) => PRODUTO_MENSAL[codigo(i.price?.product)]);
    if (doApp.length === 0) return []; // outra venda da mesma conta Stripe (ex.: site da agência)
    return [{
      id: s.id, app: PRODUTO_MENSAL[codigo(doApp[0].price.product)], cliente: codigo(s.customer), contato: s.customer?.email ?? null,
      status: s.status, valor: doApp.reduce((t, i) => t + (i.price.unit_amount ?? 0) * (i.quantity ?? 1), 0),
      periodoFim: data(s.cancel_at ?? s.current_period_end ?? doApp[0].current_period_end),
      vaiCancelar: Boolean(s.cancel_at_period_end || s.cancel_at),
      encerradaEm: data(s.ended_at ?? s.canceled_at), criadaEm: data(s.created)!,
    }];
  });
}

async function faturasAbertas(chave: string): Promise<FaturaAberta[]> {
  const f = await listaStripe(chave, 'invoices', [['status', 'open']]);
  return f.filter((x) => x.subscription).map((x) => ({
    assinatura: codigo(x.subscription), valor: x.amount_remaining ?? 0, desde: data(x.due_date ?? x.created)!,
  }));
}

export async function vendasVitalicias(chave: string, app: App): Promise<VendaVitalicia[]> {
  const partes = await Promise.all(LINKS_VITALICIO[app].map((link) => listaStripe(chave, 'checkout/sessions', [
    ['payment_link', link], ['status', 'complete'], ['expand[]', 'data.payment_intent.latest_charge'],
  ])));
  return partes.flat().filter((x) => x.payment_status === 'paid').map((x) => ({
    app, conta: x.client_reference_id ?? null, contato: x.customer_details?.email ?? null, em: data(x.created),
    pago: x.amount_total ?? 0, reembolsado: x.payment_intent?.latest_charge?.amount_refunded ?? 0,
  }));
}

export async function coletar(chaves: Chaves, agora = new Date()): Promise<Painel> {
  const [veio, brincaz, subs, faturas, vVeio, vBrincaz, aVeio, aBrincaz, uVeio, uBrincaz] = await Promise.all([
    contas('veio', chaves.veio), contas('brincaz', chaves.brincaz),
    assinaturas(chaves.stripe), faturasAbertas(chaves.stripe), vendasVitalicias(chaves.stripe, 'veio'), vendasVitalicias(chaves.stripe, 'brincaz'),
    avaliacoes('veio', chaves.veio), avaliacoes('brincaz', chaves.brincaz),
    usos('veio', chaves.veio), usos('brincaz', chaves.brincaz),
  ]);
  const contasTodas = [...veio, ...brincaz];
  const porConta = new Map(contasTodas.map((c) => [`${c.app}:${c.id}`, c]));
  const painel = montarPainel(contasTodas, subs, faturas, [...vVeio, ...vBrincaz], agora);
  const uso = new Map([...uVeio, ...uBrincaz]);
  for (const c of painel.clientes) c.uso = uso.get(`${c.app}:${c.id}`) ?? null;
  painel.avaliacoes = [...aVeio, ...aBrincaz].map(({ conta, ...a }) => {
    const c = porConta.get(`${a.app}:${conta}`);
    return { ...a, nome: c?.nome ?? 'Conta não encontrada', whatsapp: c?.whatsapp ?? null, email: c?.email ?? null, sua: c?.sua ?? false };
  }).sort((x, y) => y.criadoEm.localeCompare(x.criadoEm));
  return painel;
}
