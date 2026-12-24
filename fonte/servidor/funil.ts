// Funil e Gastos. GET devolve as quantidades por dia; POST anota ou apaga um gasto. Só o Proprietário.
import { conferirDono, lerToken, responder } from './acesso.js';
import { FalhaDeLeitura, assinaturas, cabSupabase, codigo, contas, data, ler, listaStripe, vendasVitalicias } from './coletar.js';
import { BRINCAZ_URL, VEIO_URL } from './config.js';
import { lerMeta, type LeituraMeta } from './meta.js';
import type { App, ContaBruta, DiaFunil, Funil, Gasto } from './tipos.js';

export const config = { maxDuration: 30 };
const diaBR = (d: string | Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(d));

interface Venda { app: App; cliente: string | null; conta: string | null; em: string }
interface Visita { dia: string; meta: boolean; total: number }

/** Venda = primeira cobrança paga de cada assinatura, ou um Vitalício pago e não devolvido. */
async function vendas(chave: string): Promise<Venda[]> {
  const [subs, pagas, ...vit] = await Promise.all([
    assinaturas(chave), listaStripe(chave, 'invoices', [['status', 'paid']]), vendasVitalicias(chave, 'veio'), vendasVitalicias(chave, 'brincaz'),
  ]);
  const porSub = new Map(subs.map((s) => [s.id, s]));
  const primeira = new Map<string, Venda>();
  for (const f of pagas) {
    const s = porSub.get(codigo(f.subscription)), em = data(f.status_transitions?.paid_at ?? f.created);
    if (!s || !em || !(f.amount_paid > 0)) continue;
    const antes = primeira.get(s.id);
    if (!antes || em < antes.em) primeira.set(s.id, { app: s.app, cliente: s.cliente, conta: null, em });
  }
  const unicas = vit.flat().filter((v) => v.pago > v.reembolsado && v.em).map((v) => ({ app: v.app, cliente: null, conta: v.conta, em: v.em! }));
  return [...primeira.values(), ...unicas];
}

// A tela pergunta a cada 15 segundos. A Stripe é consultada no máximo a cada 20.
let guardadas: { ate: number; lista: Promise<Venda[]> } | null = null;
function vendasRecentes(chave: string) {
  if (!guardadas || guardadas.ate < Date.now()) {
    const lista = vendas(chave);
    guardadas = { ate: Date.now() + 20_000, lista };
    lista.catch(() => { guardadas = null; });
  }
  return guardadas.lista;
}

export function montarFunil(contasTodas: ContaBruta[], visitas: Record<App, Visita[]>, lista: Venda[], gastos: Gasto[], meta: LeituraMeta, agora: Date): Funil {
  const dias = new Map<string, DiaFunil>();
  const no = (app: App, dia: string) => {
    const k = `${app}:${dia}`;
    if (!dias.has(k)) dias.set(k, { app, dia, paginas: 0, daMeta: 0, cadastros: 0, vendas: 0 });
    return dias.get(k)!;
  };
  for (const app of ['veio', 'brincaz'] as const) for (const v of visitas[app]) {
    const d = no(app, v.dia); d.paginas += v.total; if (v.meta) d.daMeta += v.total;
  }
  const minhas = new Set<string>();
  for (const c of contasTodas) {
    if (c.sua) { minhas.add(`${c.app}:${c.id}`); if (c.clienteStripe) minhas.add(`${c.app}:${c.clienteStripe}`); } else no(c.app, diaBR(c.criadoEm)).cadastros++;
  }
  for (const v of lista) if (!minhas.has(`${v.app}:${v.conta}`) && !minhas.has(`${v.app}:${v.cliente}`)) no(v.app, diaBR(v.em)).vendas++;
  const desde = (app: App) => visitas[app].map((v) => v.dia).sort()[0] ?? null;
  return {
    dias: [...dias.values()].sort((a, b) => a.dia.localeCompare(b.dia)),
    contandoDesde: { veio: desde('veio'), brincaz: desde('brincaz') }, ...meta, gastos, geradoEm: agora.toISOString(),
  };
}

async function gravar(chave: string, rpc: string, corpo: unknown) {
  const r = await fetch(`${VEIO_URL}/rest/v1/rpc/${rpc}`, {
    method: 'POST', headers: { ...cabSupabase(chave), 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!r?.ok) throw new FalhaDeLeitura('Não consegui salvar agora. Tente de novo.');
}

/** Confere cada campo do gasto. Devolve null se algo não serve. */
function lerGasto(c: any) {
  const dia = String(c.dia ?? ''), descricao = String(c.descricao ?? '').trim();
  const certo = ['veio', 'brincaz', 'os_dois'].includes(c.app) && ['anuncio', 'dominio', 'ferramenta', 'outro'].includes(c.tipo)
    && Number.isInteger(c.valor) && c.valor > 0 && c.valor <= 100_000_000 && descricao.length <= 80
    && /^20\d\d-\d\d-\d\d$/.test(dia) && !Number.isNaN(Date.parse(dia)) && dia >= '2026-01-01' && dia <= diaBR(new Date());
  return certo ? { p_app: c.app, p_tipo: c.tipo, p_descricao: descricao, p_valor: c.valor, p_dia: dia } : null;
}

async function porta(req: Request, fazer: (k: { veio: string; brincaz: string; stripe: string }) => Promise<Response>): Promise<Response> {
  const token = lerToken(req);
  if (!token) return responder(401, { erro: 'Entre de novo para continuar.' });
  try {
    const recusa = await conferirDono(token);
    if (recusa) return responder(recusa, { erro: recusa === 403 ? 'Só o Proprietário vê esta parte.' : 'Sua sessão expirou. Entre de novo.' });
    const k = { veio: process.env.VEIO_CHAVE_SECRETA?.trim() ?? '', brincaz: process.env.BRINCAZ_CHAVE_SECRETA?.trim() ?? '', stripe: process.env.STRIPE_CHAVE_LEITURA?.trim() ?? '' };
    if (!k.veio || !k.brincaz || !k.stripe.startsWith('rk_live_')) return responder(503, { erro: 'Falta uma chave na Vercel. Abra Meus Apps para ver qual.' });
    return await fazer(k);
  } catch (e) {
    if (e instanceof FalhaDeLeitura) return responder(502, { erro: e.message });
    console.error('funil falhou', e instanceof Error ? e.name : 'erro');
    return responder(502, { erro: 'Não consegui carregar agora. Tente de novo em instantes.' });
  }
}

export const GET = (req: Request) => porta(req, async (k) => {
  const visitas = (app: App) => ler(`O banco do ${app.toUpperCase()}`, `${app === 'veio' ? VEIO_URL : BRINCAZ_URL}/rest/v1/rpc/painel_visitas`, cabSupabase(k[app])) as Promise<Visita[]>;
  const [cv, cb, vv, vb, lista, gastos, meta] = await Promise.all([
    contas('veio', k.veio), contas('brincaz', k.brincaz), visitas('veio'), visitas('brincaz'), vendasRecentes(k.stripe),
    ler('O banco do VEIO', `${VEIO_URL}/rest/v1/rpc/painel_gastos`, cabSupabase(k.veio)) as Promise<Gasto[]>,
    lerMeta(process.env.META_CHAVE_LEITURA?.trim() ?? '', diaBR(new Date())),
  ]);
  return responder(200, montarFunil([...cv, ...cb], { veio: vv, brincaz: vb }, lista, gastos, meta, new Date()));
});

export const POST = (req: Request) => porta(req, async (k) => {
  const c = await req.json().catch(() => null) as any;
  if (c?.acao === 'anotar') {
    const g = lerGasto(c);
    if (!g) return responder(400, { erro: 'Confira o valor e a data do gasto.' });
    await gravar(k.veio, 'painel_gasto_salvar', g);
  } else if (c?.acao === 'apagar' && Number.isSafeInteger(c.id) && c.id > 0) await gravar(k.veio, 'painel_gasto_apagar', { p_id: c.id });
  else return responder(400, { erro: 'Pedido inválido.' });
  return responder(200, { ok: true });
});
