import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../servidor/porta.js';

type Rota = (u: URL, init?: RequestInit) => unknown;
const chamadas: { url: string; metodo: string }[] = [];
let papel = 'owner', usuarioOk = true, stripeStatus = 200;
const dias = (n: number) => Math.floor(Date.now() / 1000) + n * 86400;
const assinatura = (id: string, product: string, status: string) => ({ id, status, customer: { id: `cus_${id}`, email: 'p@p.com' }, created: dias(-40), current_period_end: dias(10), items: { data: [{ quantity: 1, price: { product, unit_amount: 4900 } }] } });

const rota: Rota = (u) => {
  if (u.pathname === '/auth/v1/user') return usuarioOk ? { email: 'Dono@x.com' } : new Response('{}', { status: 401 });
  if (u.pathname.endsWith('/bootstrap')) return { workspaces: [{ slug: 'madeireira', role: 'owner' }, { slug: 'personal', role: papel }] };
  if (u.pathname.endsWith('/painel_avaliacoes')) return u.hostname.startsWith('zyd') ? [{ id: 'a1', conta: 'e2', tipo: 'elogio', nota: 5, mensagem: 'Gostei', status: 'nova', criado_em: '2026-12-20T00:00:00Z' }] : [];
  if (u.pathname.endsWith('/painel_uso')) return u.hostname.startsWith('zyd') ? [{ conta: 'e2', ultimo: '2026-12-22T21:31:14Z', feito_em: null, itens: { criados: 0, materiais: 1 } }] : [];
  if (u.pathname.endsWith('/painel_contas')) return ['e1', 'e2'].map((id) => ({ id, nome: id, cidade: null, whatsapp: null, email: 'cli@x.com', plano: id === 'e2' && u.hostname.startsWith('zyd') ? 'mensal' : 'gratis', plano_ate: null, teste_ate: null, criado_em: '2026-12-01T00:00:00Z', stripe_customer_id: null, stripe_subscription_id: id === 'e2' ? 's2' : null, sua: id === 'e1' }));
  if (u.hostname === 'api.stripe.com' && stripeStatus !== 200) return new Response('segredo interno', { status: stripeStatus });
  if (u.pathname === '/v1/subscriptions') return u.searchParams.has('starting_after')
    ? { data: [assinatura('s2', 'prod_VqF6N26EkUjzW0', 'past_due')], has_more: false }
    : { data: [assinatura('s1', 'prod_outro', 'active')], has_more: true };
  if (u.pathname === '/v1/invoices') return { data: [{ id: 'in1', subscription: 's2', amount_remaining: 4900, created: dias(-3) }], has_more: false };
  if (u.pathname === '/v1/checkout/sessions') return { data: u.searchParams.get('payment_link') === 'plink_1UpoRrI8U0H9b25B1kKJLgVb' ? [{ id: 'cs1', payment_status: 'paid', client_reference_id: null, amount_total: 49700 }] : [], has_more: false };
  throw new Error(`rota inesperada ${u}`);
};
const pedir = (auth?: string) => GET(new Request('https://painel/api/painel', { headers: auth ? { authorization: auth } : {} }));
const token = `Bearer ${'a'.repeat(40)}`;

beforeEach(() => {
  papel = 'owner'; usuarioOk = true; stripeStatus = 200; chamadas.length = 0;
  vi.stubEnv('VEIO_CHAVE_SECRETA', 'sb_secret_v'); vi.stubEnv('BRINCAZ_CHAVE_SECRETA', 'sb_secret_b'); vi.stubEnv('STRIPE_CHAVE_LEITURA', 'rk_live_x');
  vi.stubGlobal('fetch', async (u: string, init?: RequestInit) => { chamadas.push({ url: u, metodo: init?.method ?? 'GET' }); const r = rota(new URL(u), init); return r instanceof Response ? r : Response.json(r); });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('porta do painel', () => {
  it('sem login: recusa sem consultar nada', async () => { expect((await pedir()).status).toBe(401); expect(chamadas).toHaveLength(0); });
  it('sessão inválida: recusa sem ler dados', async () => { usuarioOk = false; expect((await pedir(token)).status).toBe(401); expect(chamadas).toHaveLength(1); });
  it('quem não é Proprietário da Empresa não entra', async () => { papel = 'admin'; expect((await pedir(token)).status).toBe(403); expect(chamadas).toHaveLength(2); });
  it('recusa a chave completa da Stripe', async () => { vi.stubEnv('STRIPE_CHAVE_LEITURA', 'sk_live_x'); expect((await pedir(token)).status).toBe(503); expect(chamadas.some((c) => c.url.includes('stripe.com'))).toBe(false); });
  it('avisa qual chave falta', async () => { vi.stubEnv('BRINCAZ_CHAVE_SECRETA', ''); expect((await (await pedir(token)).json()).erro).toContain('BRINCAZ_CHAVE_SECRETA'); });
  it('Stripe fora: erro claro, sem número errado e sem vazar detalhe', async () => { stripeStatus = 403; const r = await pedir(token); expect(r.status).toBe(502); const t = await r.text(); expect(t).toContain('Stripe'); expect(t).not.toContain('segredo'); });
  it('junta tudo, passa de página, ignora outras vendas e só lê', async () => {
    const r = await pedir(token); expect(r.status).toBe(200); expect(r.headers.get('cache-control')).toContain('no-store');
    const p = await r.json(); expect(p.clientes).toHaveLength(4);
    expect(p.clientes.find((c: { id: string; app: string }) => c.id === 'e2' && c.app === 'veio')).toMatchObject({ situacao: 'atrasado', devendo: 4900, email: 'cli@x.com', sua: false, uso: { ultimo: '2026-12-22T21:31:14Z', feitoEm: null, itens: { criados: 0, materiais: 1 } } });
    expect(p.clientes.filter((c: { sua: boolean }) => c.sua)).toHaveLength(2); expect(p.vitalicios).toEqual({ veio: 0, brincaz: 49700 }); expect(p.avisos).toHaveLength(1);
    expect(p.avaliacoes).toEqual([{ id: 'a1', app: 'veio', tipo: 'elogio', nota: 5, mensagem: 'Gostei', status: 'nova', criadoEm: '2026-12-20T00:00:00Z', nome: 'e2', whatsapp: null, email: 'cli@x.com', sua: false }]);
    expect(chamadas.filter((c) => c.metodo !== 'GET').map((c) => new URL(c.url).pathname)).toEqual(['/rest/v1/rpc/bootstrap']);
    expect(JSON.stringify(p)).not.toMatch(/sb_secret|rk_live|cus_/);
  });
});
