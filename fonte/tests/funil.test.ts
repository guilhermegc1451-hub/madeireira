import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
let papel = 'owner'; const metaPedidos: URL[] = []; let metaResposta: (u: URL) => unknown = () => ({ data: [] }); const gravou: { rpc: string; corpo: any }[] = [];
const s = (d: string) => Math.floor(Date.parse(d) / 1000);
const conta = (id: string, criado_em: string, extra = {}) => ({ id, nome: id, cidade: null, whatsapp: null, email: null, plano: 'gratis', plano_ate: null, teste_ate: null, criado_em, stripe_customer_id: null, stripe_subscription_id: null, sua: false, ...extra });
const sub = (id: string, prod: string, cus: string) => ({ id, status: 'active', customer: { id: cus }, created: 1, items: { data: [{ price: { product: prod, unit_amount: 5990 } }] } });
const rota = (u: URL, init?: RequestInit): unknown => {
  const veio = u.hostname.startsWith('zyd'), p = u.pathname.split('/').pop()!;
  if (u.pathname === '/auth/v1/user') return {};
  if (p === 'bootstrap') return { workspaces: [{ slug: 'personal', role: papel }] };
  // 02:30Z do dia 24 ainda é dia 23 em São Paulo
  if (p === 'painel_contas') return veio ? [conta('a', '2026-12-24T02:30:00Z'), conta('b', '2026-12-24T15:00:00Z'), conta('dono', '2026-12-24T15:00:00Z', { sua: true, stripe_customer_id: 'cus_dono' })] : [];
  if (p === 'painel_visitas') return veio ? [{ dia: '2026-12-24', meta: false, total: 7 }, { dia: '2026-12-24', meta: true, total: 5 }] : [];
  if (p === 'painel_gastos') return [{ id: 1, app: 'veio', tipo: 'anuncio', descricao: '', valor: 3000, dia: '2026-12-24' }];
  if (p.startsWith('painel_gasto_')) { gravou.push({ rpc: p, corpo: JSON.parse(String(init!.body)) }); return new Response(null, { status: 204 }); }
  if (p === 'subscriptions') return { data: [sub('s1', 'prod_VqF6N26EkUjzW0', 'c1'), sub('s2', 'prod_VqF6N26EkUjzW0', 'cus_dono'), sub('s3', 'prod_outro', 'c3')], has_more: false };
  if (p === 'invoices') { expect(u.searchParams.get('status')).toBe('paid'); return { data: [
    { id: 'i2', subscription: 's1', amount_paid: 5990, created: 1, status_transitions: { paid_at: s('2027-01-24T12:00:00Z') } }, { id: 'i1', subscription: 's1', amount_paid: 5990, created: 1, status_transitions: { paid_at: s('2026-12-24T12:00:00Z') } },
    { id: 'i0', subscription: 's1', amount_paid: 0, created: s('2026-12-20T12:00:00Z') }, { id: 'i3', subscription: 's2', amount_paid: 5990, created: s('2026-12-24T12:00:00Z') }, { id: 'i4', subscription: 's3', amount_paid: 1, created: s('2026-12-24T12:00:00Z') }, { id: 'i5', subscription: null, amount_paid: 9, created: 1 }], has_more: false }; }
  if (p === 'sessions') return { data: u.searchParams.get('payment_link') === 'plink_1UoYcpI8U0H9b25BI0a288MB' ? [{ payment_status: 'paid', client_reference_id: 'a', amount_total: 39700, created: s('2026-12-23T12:00:00Z') }, { payment_status: 'paid', client_reference_id: 'b', amount_total: 100, created: 1, payment_intent: { latest_charge: { amount_refunded: 100 } } }] : [], has_more: false };
  if (p === 'insights') { metaPedidos.push(u); expect((init!.headers as any).Authorization).toBe('Bearer EAAchave'); return metaResposta(u); }
  throw new Error(`rota inesperada ${u}`);
};
const req = (corpo?: unknown, auth = true) => new Request('https://q/api/funil', { method: corpo ? 'POST' : 'GET', headers: auth ? { authorization: `Bearer ${'a'.repeat(40)}` } : {}, body: corpo ? JSON.stringify(corpo) : undefined });
beforeEach(() => { papel = 'owner'; gravou.length = 0; metaPedidos.length = 0; vi.resetModules();
  vi.stubEnv('VEIO_CHAVE_SECRETA', 'sb_secret_v'); vi.stubEnv('BRINCAZ_CHAVE_SECRETA', 'sb_secret_b'); vi.stubEnv('STRIPE_CHAVE_LEITURA', 'rk_live_x');
  vi.stubGlobal('fetch', async (u: string, i?: RequestInit) => { const r = rota(new URL(u), i); return r instanceof Response ? r : Response.json(r); }); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const m = () => import('../servidor/funil.js');
describe('funil', () => {
  it('soma por dia de São Paulo, sem contas do dono, cobrança zerada, devolução ou outras vendas', async () => {
    const r = await (await m()).GET(req()); expect(r.status).toBe(200); const f = await r.json();
    expect(f.dias).toEqual([{ app: 'veio', dia: '2026-12-23', paginas: 0, daMeta: 0, cadastros: 1, vendas: 1 }, { app: 'veio', dia: '2026-12-24', paginas: 12, daMeta: 5, cadastros: 1, vendas: 1 }]);
    expect(f.contandoDesde).toEqual({ veio: '2026-12-24', brincaz: null }); expect(f.anuncios).toBeNull(); expect(f.metaErro).toBeNull(); expect(metaPedidos).toHaveLength(0); expect(JSON.stringify(f)).not.toMatch(/sb_secret|rk_live|cus_/);
  });
  it('só o Proprietário lê e grava', async () => { const { GET, POST } = await m(); expect((await GET(req(undefined, false))).status).toBe(401); papel = 'admin'; expect((await GET(req())).status).toBe(403); expect((await POST(req({ acao: 'apagar', id: 1 }))).status).toBe(403); expect(gravou).toHaveLength(0); });
  it('anota e apaga gasto, e recusa o que não serve', async () => {
    const { POST } = await m(), g = { acao: 'anotar', app: 'veio', tipo: 'anuncio', descricao: ' teste ', valor: 3000, dia: '2026-01-02' };
    expect((await POST(req(g))).status).toBe(200); expect(gravou[0]).toEqual({ rpc: 'painel_gasto_salvar', corpo: { p_app: 'veio', p_tipo: 'anuncio', p_descricao: 'teste', p_valor: 3000, p_dia: '2026-01-02' } });
    expect((await POST(req({ acao: 'apagar', id: 3 }))).status).toBe(200);
    for (const x of [{ valor: 0 }, { valor: 1.5 }, { dia: '2026-02-99' }, { dia: '2099-01-01' }, { app: 'x' }, { tipo: 'x' }]) expect((await POST(req({ ...g, ...x }))).status).toBe(400);
    expect(gravou).toHaveLength(2);
  });
});

const linha = (campaign_id: string, campaign_name: string, date_start: string, spend: string, inline_link_clicks?: string) => ({ campaign_id, campaign_name, date_start, date_stop: date_start, spend, inline_link_clicks, account_currency: 'BRL' });
describe('meta', () => {
  beforeEach(() => vi.stubEnv('META_CHAVE_LEITURA', ' EAAchave\n'));
  it('soma por app e por dia, passa de página, separa o que não tem nome e guarda por 5 minutos', async () => {
    metaResposta = (u) => u.searchParams.has('after')
      ? { data: [linha('2', 'BRINCAZ - cadastro', '2026-12-24', '7')], paging: { cursors: { after: 'z' } } }
      : { data: [linha('1', '[VEIO] Cadastro', '2026-12-24', '10.10', '12'), linha('3', 'Véio app 2', '2026-12-24', '0.20', '1'), linha('4', 'JAZZBIT leads', '2026-12-23', '5.5', '3')], paging: { cursors: { after: 'pg2' }, next: 'https://graph.facebook.com/x?access_token=SEGREDO' } };
    const { GET } = await m(); const f = await (await GET(req())).json();
    expect(f.anuncios).toEqual([{ app: 'veio', dia: '2026-12-24', cliques: 13, gasto: 1030 }, { app: 'brincaz', dia: '2026-12-24', cliques: 0, gasto: 700 }]);
    expect(f.semApp).toEqual([{ nome: 'JAZZBIT leads', gasto: 550, cliques: 3 }]); expect(JSON.stringify(f)).not.toMatch(/EAAchave|SEGREDO/);
    expect(metaPedidos[0].pathname).toBe('/v25.0/act_1157906286644481/insights'); expect(metaPedidos[0].href).not.toContain('EAAchave');
    await GET(req()); expect(metaPedidos).toHaveLength(2);
  });
  it('chave vencida: o funil abre mesmo assim, com aviso claro', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}); metaResposta = () => new Response(JSON.stringify({ error: { code: 190, message: 'interno' } }), { status: 400 });
    const r = await (await m()).GET(req()); expect(r.status).toBe(200); const f = await r.json();
    expect(f.anuncios).toBeNull(); expect(f.metaErro).toContain('não vale mais'); expect(JSON.stringify(f)).not.toContain('interno'); expect(f.dias).toHaveLength(2);
  });
  it('nome com os dois apps, ou parecido, não é adivinhado', async () => {
    const { appDaCampanha: a } = await import('../servidor/meta.js');
    expect(['Veio e Brincaz', 'Conteudo Veiou', 'Teste'].map(a)).toEqual([null, null, null]); expect(['veioapp', 'camp_VEIO_01', 'Brincaz01'].map(a)).toEqual(['veio', 'veio', 'brincaz']);
  });
  it('conta em outra moeda não vira real', async () => { const { separar } = await import('../servidor/meta.js'); expect(separar([{ account_currency: 'USD', spend: '1' }])).toMatchObject({ anuncios: null, metaErro: expect.stringContaining('reais') }); });
});
