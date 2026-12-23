import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import crypto from 'node:crypto';
import { GET as avisar } from '../servidor/avisar.js';
import { redigir, type Pendente } from '../servidor/textos.js';
import { POST as avisos } from '../servidor/avisos.js';

const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
const auth = crypto.randomBytes(16);
const p256dh = ecdh.getPublicKey('base64url');
const celular = (x = {}) => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh, auth: auth.toString('base64url'), tipos: ['cadastro', 'atraso'], ...x });
let papel = 'owner', aparelhos: ReturnType<typeof celular>[] = [], filas: Record<string, unknown[]> = {}, chaves: unknown = null, statusPush = 201, vez = false;
let enviados: { corpo: Buffer; h: Headers }[] = [], rpcs: { app: string; f: string; b: Record<string, unknown> }[] = [];

/** Abre a mensagem como o celular abriria (RFC 8291), para provar que chega legível. */
function abrir(c: Buffer) {
  const sal = c.subarray(0, 16), n = c[20], chaveSrv = c.subarray(21, 21 + n), cifrado = c.subarray(21 + n);
  const hk = (s: Buffer, i: Buffer, info: Buffer, t: number) => Buffer.from(crypto.hkdfSync('sha256', i, s, info, t));
  const ikm = hk(auth, ecdh.computeSecret(chaveSrv), Buffer.concat([Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), chaveSrv]), 32);
  const k = hk(sal, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16), iv = hk(sal, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
  const d = crypto.createDecipheriv('aes-128-gcm', k, iv); d.setAuthTag(cifrado.subarray(-16));
  const t = Buffer.concat([d.update(cifrado.subarray(0, -16)), d.final()]); return JSON.parse(t.subarray(0, t.lastIndexOf(2)).toString());
}
const token = { authorization: `Bearer ${'a'.repeat(40)}` };
const pedir = (corpo: unknown, headers: Record<string, string> = token) => avisos(new Request('https://x/api/avisos', { method: 'POST', headers, body: JSON.stringify(corpo) }));

beforeEach(() => {
  papel = 'owner'; aparelhos = [celular()]; filas = {}; chaves = null; statusPush = 201; vez = false; enviados = []; rpcs = [];
  vi.stubEnv('VEIO_CHAVE_SECRETA', 'sb_secret_v'); vi.stubEnv('BRINCAZ_CHAVE_SECRETA', 'sb_secret_b'); vi.stubEnv('STRIPE_CHAVE_LEITURA', 'rk_live_x');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (url: string, i: RequestInit = {}) => {
    const u = new URL(url);
    if (u.hostname === 'fcm.googleapis.com') { enviados.push({ corpo: Buffer.from(i.body as Uint8Array), h: new Headers(i.headers) }); return new Response(null, { status: statusPush }); }
    if (u.pathname === '/auth/v1/user') return Response.json({});
    if (u.pathname.endsWith('/bootstrap')) return Response.json({ workspaces: [{ slug: 'personal', role: papel }] });
    if (u.hostname === 'api.stripe.com') return Response.json({ has_more: false, data: u.pathname.endsWith('subscriptions') ? [{ id: 's1', status: 'past_due', customer: 'c1', created: 1, items: { data: [{ quantity: 1, price: { product: 'prod_VqF6N26EkUjzW0', unit_amount: 4900 } }] } }] : [] });
    const app = u.hostname.startsWith('zyd') ? 'veio' : 'brincaz', f = u.pathname.split('/').pop()!, b = i.body ? JSON.parse(i.body as string) : {};
    rpcs.push({ app, f, b });
    if (f === 'painel_push_chaves') { if (b.p_novas && !chaves) chaves = b.p_novas; return Response.json(chaves); }
    if (f === 'painel_aparelhos') return Response.json(aparelhos);
    if (f === 'painel_avisos_pegar') return Response.json(filas[app] ?? []);
    if (f === 'painel_atraso_vez') return Response.json(vez);
    if (f === 'painel_atraso_novos') return Response.json(b.p_chaves);
    if (f === 'painel_contas') return Response.json(app === 'veio' ? [{ id: 'e1', nome: 'Loja X', plano: 'mensal', stripe_customer_id: 'c1', stripe_subscription_id: 's1', criado_em: '2026-12-01T00:00:00Z', sua: false }, { id: 'dono', nome: 'Dono', plano: 'teste', criado_em: '2026-12-01T00:00:00Z', sua: true }] : []);
    if (f === 'painel_uso') return Response.json(app === 'veio' ? [{ conta: 'e1', itens: { criados: 2 } }, { conta: 'dono', itens: { criados: 9 } }] : []);
    if (f === 'painel_avaliacoes') return Response.json([]);
    return new Response(null, { status: 204 });
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const feitos = () => rpcs.filter((r) => r.f === 'painel_avisos_feito').flatMap((r) => r.b.p_ids);
const aviso = (x = {}) => ({ id: 1, tipo: 'cadastro', conta: 'e2', detalhe: null, nome: 'Marmoraria São José', sua: false, ...x });

describe('envio', () => {
  it('cadastro chega criptografado e o celular consegue ler', async () => {
    filas.veio = [aviso()]; const r = await avisar(); expect(r.status).toBe(204); expect(await r.text()).toBe('');
    expect(enviados).toHaveLength(1); expect(enviados[0].corpo.includes('Marmoraria')).toBe(false); expect(enviados[0].h.get('authorization')).toMatch(/^vapid t=/);
    expect(abrir(enviados[0].corpo)).toEqual({ titulo: 'Marmoraria São José se cadastrou no VEIO', texto: 'É o 1º cadastro, e 1 já fez orçamento', marca: 'veio-1', app: 'veio' }); expect(feitos()).toEqual([1]);
  });
  it('conta do dono não avisa', async () => { filas.veio = [aviso({ sua: true })]; filas.brincaz = [aviso({ id: 2, conta: 'ea7b8bb0-ba4a-4bce-81b6-722c7c4c2a1f' })]; await avisar(); expect(enviados).toHaveLength(0); expect(feitos().sort()).toEqual([1, 2]); });
  it('respeita o que foi desligado', async () => { filas.veio = [aviso({ tipo: 'avaliacao', detalhe: 'elogio' })]; await avisar(); expect(enviados).toHaveLength(0); expect(feitos()).toEqual([1]); });
  it('pedido de ajuda avisa sempre, até o da conta do dono', async () => { aparelhos = [celular({ tipos: [] })]; filas.veio = [aviso({ tipo: 'suporte', sua: true })]; await avisar(); expect(enviados.map((e) => abrir(e.corpo).titulo)).toEqual(['Marmoraria São José pediu ajuda no VEIO']); expect(feitos()).toEqual([1]); });
  it('se falhar, fica na fila para tentar de novo', async () => { statusPush = 500; filas.veio = [aviso()]; await avisar(); expect(feitos()).toEqual([]); });
  it('celular que desinstalou sai da lista', async () => { statusPush = 410; filas.veio = [aviso()]; await avisar(); expect(rpcs.some((r) => r.f === 'painel_aparelho_remover')).toBe(true); expect(feitos()).toEqual([1]); });
  it('atraso avisa com o valor', async () => { vez = true; await avisar(); expect(enviados.map((e) => abrir(e.corpo).texto.replace(/\s/g, ' '))).toEqual(['R$ 49,00 em aberto']); });
  it('sem ser a vez, não consulta a Stripe', async () => { await avisar(); expect(rpcs.some((r) => r.f === 'painel_contas')).toBe(false); });
});
describe('textos', () => {
  const t = (app: 'veio' | 'brincaz', x: object, pl = { total: 16, usaram: 7 }) => { const m = redigir(app, aviso(x) as Pendente, pl); return `${m.titulo} | ${m.texto}`; };
  it.each([
    ['veio', {}, 'Marmoraria São José se cadastrou no VEIO | É o 16º cadastro, e 7 já fizeram orçamento'],
    ['brincaz', { nome: 'Festa Boa' }, 'Festa Boa se cadastrou no BRINCAZ | É o 16º cadastro, e 7 já fizeram reserva'],
    ['veio', { nome: 'x@y.com' }, 'Novo cadastro no VEIO | x@y.com · é o 16º cadastro, e 7 já fizeram orçamento'],
    ['veio', { nome: 'Minha empresa' }, 'Novo cadastro no VEIO | Ainda sem nome · é o 16º cadastro, e 7 já fizeram orçamento'],
    ['brincaz', { tipo: 'pagamento', detalhe: 'vitalicio' }, 'Marmoraria São José comprou o Vitalício do BRINCAZ | Pagamento confirmado'],
    ['veio', { tipo: 'avaliacao', detalhe: 'sugestao', nome: null }, 'Um cliente mandou uma sugestão no VEIO | Toque para ler em Avaliações'],
  ] as const)('%s %o', (app, x, e) => expect(t(app, x)).toBe(e));
  it('sem a contagem, o aviso sai mesmo assim', () => expect(redigir('veio', aviso() as Pendente, null).texto).toBe('Acabou de criar uma conta'));
});
describe('ajustes', () => {
  it('sem login ou sem ser Proprietário, recusa', async () => { expect((await pedir({ acao: 'salvar' }, {})).status).toBe(401); papel = 'admin'; expect((await pedir({ acao: 'salvar', ...celular() })).status).toBe(403); expect(rpcs).toEqual([]); });
  it('salva só os tipos conhecidos', async () => { const r = await pedir({ acao: 'salvar', ...celular({ tipos: ['cadastro', 'outro'] }) }); expect(await r.json()).toEqual({ ok: true, tipos: ['cadastro'] }); });
  it.each(['http://fcm.googleapis.com/x', 'https://evil.com/x', 'https://fcm.googleapis.com.evil.com/x', 'https://169.254.169.254/x', 5])('recusa endereço estranho %s', async (endpoint) => { expect((await pedir({ acao: 'salvar', ...celular(), endpoint })).status).toBe(400); });
  it('chave privada nunca sai do servidor', async () => { const r = await avisos(new Request('https://x/api/avisos', { headers: token })); const t = await r.text(); expect(Object.keys(JSON.parse(t))).toEqual(['chave']); expect(t).not.toContain((chaves as { privateKey: string }).privateKey); });
});
